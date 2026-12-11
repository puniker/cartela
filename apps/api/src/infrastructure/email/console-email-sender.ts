import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";

import type { EmailMessage, EmailSender, Logger } from "../../application/ports";

/**
 * Envío de emails para desarrollo (sin `RESEND_API_KEY`): escribe el email en el log
 * (incluido el enlace) y, si hay `EMAIL_OUTBOX_DIR`, un JSON por email para los E2E.
 */
export class ConsoleEmailSender implements EmailSender {
  constructor(
    private readonly logger: Logger,
    private readonly outboxDir: string | null,
  ) {}

  async send(message: EmailMessage): Promise<void> {
    this.logger.info({ email: { to: message.to, subject: message.subject } }, `Email (consola):\n${message.text}`);
    if (!this.outboxDir) return;

    await mkdir(this.outboxDir, { recursive: true });
    const sentAt = new Date().toISOString();
    const file = path.join(this.outboxDir, `${sentAt.replaceAll(":", "-")}-${randomUUID()}.json`);
    await writeFile(file, `${JSON.stringify({ ...message, sent_at: sentAt }, null, 2)}\n`);
  }
}

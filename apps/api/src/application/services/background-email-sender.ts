import type { EmailMessage, EmailSender, Logger } from "../ports";

/**
 * Envío de emails en segundo plano: `send` arranca la entrega y resuelve en el acto, así la
 * respuesta no espera a la red; si falla, el error queda en el log. Los casos de uso lo
 * llaman siempre DESPUÉS del commit. `drain()` espera los envíos en curso (cierre ordenado
 * y tests: no quedan envíos huérfanos).
 */
export class BackgroundEmailSender implements EmailSender {
  private readonly pending = new Set<Promise<void>>();

  constructor(
    private readonly inner: EmailSender,
    private readonly logger: Logger,
  ) {}

  send(message: EmailMessage): Promise<void> {
    let delivery: Promise<void>;
    try {
      delivery = this.inner.send(message);
    } catch (error) {
      delivery = Promise.reject(error);
    }

    const task = delivery
      .catch((error: unknown) => {
        this.logger.error({ err: error, subject: message.subject }, "No se pudo enviar el email");
      })
      .finally(() => {
        this.pending.delete(task);
      });
    this.pending.add(task);
    return Promise.resolve();
  }

  async drain(): Promise<void> {
    while (this.pending.size > 0) await Promise.all([...this.pending]);
  }
}

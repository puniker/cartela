import type {
  AiMenuImage,
  AiMenuReader,
  Clock,
  EmailMessage,
  EmailSender,
  IdGenerator,
  OAuthIdentity,
  OAuthProvider,
  PublicMenuCache,
} from "../../src/application/ports";
import { OAuthExchangeError } from "../../src/application/ports";
import { Argon2PasswordHasher } from "../../src/infrastructure/crypto/argon2-password-hasher";

export const START_TIME = new Date("2026-12-11T10:00:00.000Z");

/** Reloj controlable. */
export class TestClock implements Clock {
  private current: Date;

  constructor(start: Date = START_TIME) {
    this.current = new Date(start);
  }

  now(): Date {
    return new Date(this.current);
  }

  advance(ms: number): void {
    this.current = new Date(this.current.getTime() + ms);
  }

  set(instant: Date | string): void {
    this.current = new Date(instant);
  }
}

/** UUIDs deterministas y crecientes: `00000000-0000-4000-8000-000000000001`, … */
export class SequentialIds implements IdGenerator {
  private counter = 0;

  uuid(): string {
    this.counter += 1;
    return `00000000-0000-4000-8000-${this.counter.toString(16).padStart(12, "0")}`;
  }
}

/** argon2id real con parámetros mínimos (tests rápidos). */
export function fastPasswordHasher(): Argon2PasswordHasher {
  return new Argon2PasswordHasher({ memoryCost: 1024, timeCost: 1, parallelism: 1 });
}

export class MemoryEmailSender implements EmailSender {
  readonly sent: EmailMessage[] = [];

  async send(message: EmailMessage): Promise<void> {
    this.sent.push(message);
  }

  /** Último email enviado a esa dirección. */
  last(to: string): EmailMessage | undefined {
    return this.sent.filter((message) => message.to === to).at(-1);
  }

  /** Token del enlace `…/auth/confirm?type=<type>&token=…` del último email a esa dirección. */
  tokenFor(to: string, type: "signup" | "recovery"): string {
    const message = this.last(to);
    if (!message) throw new Error(`No hay emails para ${to}`);
    const link = /https?:\/\/\S+\/auth\/confirm\?\S+/.exec(message.text)?.[0];
    if (!link) throw new Error("El email no tiene enlace de confirmación");
    const url = new URL(link);
    if (url.searchParams.get("type") !== type) throw new Error(`El enlace no es de tipo ${type}`);
    const token = url.searchParams.get("token");
    if (!token) throw new Error("El enlace no tiene token");
    return token;
  }
}

/**
 * Proveedor OAuth falso: `code` → identidad. Comprueba que el canje llega con el
 * `code_verifier` y el `nonce` guardados en el `start` (los lee de la URL de autorización).
 */
export class FakeOAuthProvider implements OAuthProvider {
  isConfigured = true;
  private readonly identities = new Map<string, OAuthIdentity>();
  readonly started: { state: string; codeVerifier: string; nonce: string; redirectUri: string }[] = [];
  readonly exchanged: { code: string; codeVerifier: string; nonce: string; redirectUri: string }[] = [];

  willReturn(code: string, identity: OAuthIdentity): void {
    this.identities.set(code, identity);
  }

  authorizationUrl(params: { state: string; codeVerifier: string; nonce: string; redirectUri: string }): string {
    this.started.push(params);
    const url = new URL("https://accounts.example.test/auth");
    url.searchParams.set("state", params.state);
    url.searchParams.set("redirect_uri", params.redirectUri);
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier: string;
    nonce: string;
    redirectUri: string;
  }): Promise<OAuthIdentity> {
    this.exchanged.push(params);
    const start = this.started.find((entry) => entry.codeVerifier === params.codeVerifier);
    if (!start || start.nonce !== params.nonce) throw new OAuthExchangeError("PKCE o nonce no coinciden");
    const identity = this.identities.get(params.code);
    if (!identity) throw new OAuthExchangeError("Código desconocido");
    return identity;
  }
}

/** Lector de cartas falso: devuelve lo configurado (o falla) y apunta las fotos recibidas. */
export class FakeAiMenuReader implements AiMenuReader {
  readonly calls: AiMenuImage[][] = [];
  response: unknown = {
    language: "es",
    categories: [{ name: "Raciones", dishes: [{ name: "Croquetas", price_cents: 950, allergens: ["gluten", "milk"] }] }],
  };
  error: Error | null = null;

  async readMenu(images: readonly AiMenuImage[]): Promise<unknown> {
    this.calls.push([...images]);
    if (this.error) throw this.error;
    return this.response;
  }
}

/** Revalidaciones pedidas a la web; `failNext(n)` simula que el webhook falla `n` veces. */
export class MemoryPublicMenuCache implements PublicMenuCache {
  readonly calls: string[][] = [];
  private failures = 0;

  failNext(times: number): void {
    this.failures = times;
  }

  async revalidate(businessIds: readonly string[]): Promise<void> {
    this.calls.push([...businessIds]);
    if (this.failures > 0) {
      this.failures -= 1;
      throw new Error("webhook caído");
    }
  }
}

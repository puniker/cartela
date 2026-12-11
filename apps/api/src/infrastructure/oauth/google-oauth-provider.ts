import { createHash, createPublicKey, verify as verifySignature, type JsonWebKey, type KeyObject } from "node:crypto";

import type { Clock, OAuthIdentity, OAuthProvider } from "../../application/ports";
import { OAuthExchangeError } from "../../application/ports";

const AUTHORIZATION_ENDPOINT = "https://accounts.google.com/o/oauth2/v2/auth";
const TOKEN_ENDPOINT = "https://oauth2.googleapis.com/token";
const JWKS_ENDPOINT = "https://www.googleapis.com/oauth2/v3/certs";
const ISSUERS = new Set(["accounts.google.com", "https://accounts.google.com"]);

const TIMEOUT_MS = 10_000;
/** Tolerancia de reloj para `exp`/`iat`. */
const CLOCK_SKEW_SECONDS = 60;
/** Caché de las claves públicas de Google si la respuesta no trae `max-age`. */
const DEFAULT_JWKS_TTL_MS = 60 * 60 * 1000;
/** Como mucho una recarga de JWKS por minuto ante un `kid` desconocido. */
const MIN_JWKS_REFRESH_MS = 60 * 1000;

type Jwk = JsonWebKey & { kid?: string; alg?: string; use?: string };

type IdTokenClaims = {
  iss?: unknown;
  aud?: unknown;
  azp?: unknown;
  exp?: unknown;
  iat?: unknown;
  nonce?: unknown;
  sub?: unknown;
  email?: unknown;
  email_verified?: unknown;
};

function base64url(buffer: Buffer): string {
  return buffer.toString("base64url");
}

function decodeSegment<T>(segment: string): T {
  return JSON.parse(Buffer.from(segment, "base64url").toString("utf8")) as T;
}

function maxAgeMs(cacheControl: string | null): number {
  const match = cacheControl?.match(/max-age=(\d+)/);
  return match?.[1] ? Number(match[1]) * 1000 : DEFAULT_JWKS_TTL_MS;
}

export type GoogleOAuthConfig = { clientId: string; clientSecret: string };

/**
 * Google OpenID Connect: authorization code + PKCE (S256) + nonce. El id_token se verifica
 * aquí (firma RS256 con las JWKS de Google, `iss`, `aud`, `exp`, `iat` y `nonce`) sin
 * dependencias externas: solo `node:crypto`.
 */
export class GoogleOAuthProvider implements OAuthProvider {
  readonly isConfigured = true;
  private keys = new Map<string, KeyObject>();
  private keysExpireAt = 0;
  private lastKeysFetch = 0;

  constructor(
    private readonly config: GoogleOAuthConfig,
    private readonly clock: Clock,
    private readonly fetchImpl: typeof fetch = fetch,
  ) {}

  authorizationUrl(params: { state: string; codeVerifier: string; nonce: string; redirectUri: string }): string {
    const url = new URL(AUTHORIZATION_ENDPOINT);
    url.searchParams.set("client_id", this.config.clientId);
    url.searchParams.set("redirect_uri", params.redirectUri);
    url.searchParams.set("response_type", "code");
    url.searchParams.set("scope", "openid email");
    url.searchParams.set("state", params.state);
    url.searchParams.set("nonce", params.nonce);
    url.searchParams.set("code_challenge", base64url(createHash("sha256").update(params.codeVerifier).digest()));
    url.searchParams.set("code_challenge_method", "S256");
    url.searchParams.set("prompt", "select_account");
    return url.toString();
  }

  async exchangeCode(params: {
    code: string;
    codeVerifier: string;
    nonce: string;
    redirectUri: string;
  }): Promise<OAuthIdentity> {
    let response: Response;
    try {
      response = await this.fetchImpl(TOKEN_ENDPOINT, {
        method: "POST",
        headers: { "content-type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "authorization_code",
          code: params.code,
          code_verifier: params.codeVerifier,
          redirect_uri: params.redirectUri,
          client_id: this.config.clientId,
          client_secret: this.config.clientSecret,
        }),
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
    } catch (error) {
      throw new OAuthExchangeError("No se pudo contactar con Google para canjear el código", { cause: error });
    }

    if (!response.ok) throw new OAuthExchangeError(`Google rechazó el código (${response.status})`);
    const body = (await response.json().catch(() => null)) as { id_token?: unknown } | null;
    if (typeof body?.id_token !== "string") throw new OAuthExchangeError("La respuesta de Google no trae id_token");

    return this.verifyIdToken(body.id_token, params.nonce);
  }

  private async verifyIdToken(idToken: string, expectedNonce: string): Promise<OAuthIdentity> {
    const parts = idToken.split(".");
    if (parts.length !== 3) throw new OAuthExchangeError("id_token mal formado");
    const [headerSegment, payloadSegment, signatureSegment] = parts as [string, string, string];

    let header: { alg?: unknown; kid?: unknown };
    let claims: IdTokenClaims;
    try {
      header = decodeSegment(headerSegment);
      claims = decodeSegment(payloadSegment);
    } catch (error) {
      throw new OAuthExchangeError("id_token ilegible", { cause: error });
    }

    if (header.alg !== "RS256" || typeof header.kid !== "string") {
      throw new OAuthExchangeError("Algoritmo o kid del id_token no admitidos");
    }
    const key = await this.publicKey(header.kid);
    const valid = verifySignature(
      "RSA-SHA256",
      Buffer.from(`${headerSegment}.${payloadSegment}`),
      key,
      Buffer.from(signatureSegment, "base64url"),
    );
    if (!valid) throw new OAuthExchangeError("Firma del id_token no válida");

    const nowSeconds = Math.floor(this.clock.now().getTime() / 1000);
    const audience = Array.isArray(claims.aud) ? claims.aud : [claims.aud];
    if (typeof claims.iss !== "string" || !ISSUERS.has(claims.iss)) throw new OAuthExchangeError("iss no válido");
    if (!audience.includes(this.config.clientId)) throw new OAuthExchangeError("aud no válido");
    if (audience.length > 1 && claims.azp !== this.config.clientId) throw new OAuthExchangeError("azp no válido");
    if (typeof claims.exp !== "number" || claims.exp + CLOCK_SKEW_SECONDS < nowSeconds) {
      throw new OAuthExchangeError("id_token caducado");
    }
    if (typeof claims.iat !== "number" || claims.iat - CLOCK_SKEW_SECONDS > nowSeconds) {
      throw new OAuthExchangeError("iat no válido");
    }
    if (claims.nonce !== expectedNonce) throw new OAuthExchangeError("nonce no válido");
    if (typeof claims.sub !== "string" || claims.sub === "") throw new OAuthExchangeError("sub no válido");
    if (typeof claims.email !== "string") throw new OAuthExchangeError("El id_token no trae email");

    return {
      subject: claims.sub,
      email: claims.email,
      emailVerified: claims.email_verified === true || claims.email_verified === "true",
    };
  }

  private async publicKey(kid: string): Promise<KeyObject> {
    const now = Date.now();
    const cached = this.keys.get(kid);
    if (cached && now < this.keysExpireAt) return cached;

    if (now - this.lastKeysFetch >= MIN_JWKS_REFRESH_MS || now >= this.keysExpireAt) {
      await this.refreshKeys(now);
    }
    const key = this.keys.get(kid);
    if (!key) throw new OAuthExchangeError("kid del id_token desconocido");
    return key;
  }

  private async refreshKeys(now: number): Promise<void> {
    this.lastKeysFetch = now;
    let response: Response;
    try {
      response = await this.fetchImpl(JWKS_ENDPOINT, { signal: AbortSignal.timeout(TIMEOUT_MS) });
    } catch (error) {
      throw new OAuthExchangeError("No se pudieron obtener las claves de Google", { cause: error });
    }
    if (!response.ok) throw new OAuthExchangeError(`Las claves de Google respondieron ${response.status}`);

    const body = (await response.json().catch(() => null)) as { keys?: Jwk[] } | null;
    const keys = new Map<string, KeyObject>();
    for (const jwk of body?.keys ?? []) {
      if (typeof jwk.kid !== "string" || jwk.kty !== "RSA") continue;
      try {
        keys.set(jwk.kid, createPublicKey({ key: jwk, format: "jwk" }));
      } catch {
        // Clave que no se puede importar: se ignora.
      }
    }
    this.keys = keys;
    this.keysExpireAt = now + maxAgeMs(response.headers.get("cache-control"));
  }
}

/** Sin `GOOGLE_CLIENT_ID`/`GOOGLE_CLIENT_SECRET`: el botón de Google aparece como no disponible. */
export class DisabledOAuthProvider implements OAuthProvider {
  readonly isConfigured = false;

  authorizationUrl(): string {
    throw new OAuthExchangeError("Google OAuth no está configurado");
  }

  exchangeCode(): Promise<OAuthIdentity> {
    return Promise.reject(new OAuthExchangeError("Google OAuth no está configurado"));
  }
}

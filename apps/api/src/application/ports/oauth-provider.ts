/** Identidad verificada devuelta por el proveedor (claims del id_token ya validado). */
export type OAuthIdentity = {
  subject: string;
  email: string;
  emailVerified: boolean;
};

/** Fallo del proveedor o del id_token: el caso de uso lo traduce a `oauth_failed`. */
export class OAuthExchangeError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = "OAuthExchangeError";
  }
}

/** Authorization code + PKCE (S256) + nonce (plan §6.2). */
export interface OAuthProvider {
  readonly isConfigured: boolean;
  authorizationUrl(params: { state: string; codeVerifier: string; nonce: string; redirectUri: string }): string;
  /**
   * Canjea el código y verifica el id_token (firma, `iss`, `aud`, `exp`, `nonce`).
   * Lanza `OAuthExchangeError` si algo falla.
   */
  exchangeCode(params: { code: string; codeVerifier: string; nonce: string; redirectUri: string }): Promise<OAuthIdentity>;
}

import { createHash, generateKeyPairSync, sign } from "node:crypto";

import { describe, expect, it } from "vitest";

import { OAuthExchangeError } from "../../src/application/ports";
import { GoogleOAuthProvider } from "../../src/infrastructure/oauth/google-oauth-provider";
import { TestClock } from "../helpers/fakes";

const CLIENT_ID = "cliente.apps.googleusercontent.com";
const { publicKey, privateKey } = generateKeyPairSync("rsa", { modulusLength: 2048 });
const JWK = { ...publicKey.export({ format: "jwk" }), kid: "kid-1", alg: "RS256", use: "sig" };

function b64(value: object): string {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

function idToken(claims: Record<string, unknown>, header: Record<string, unknown> = { alg: "RS256", kid: "kid-1" }): string {
  const unsigned = `${b64(header)}.${b64(claims)}`;
  return `${unsigned}.${sign("RSA-SHA256", Buffer.from(unsigned), privateKey).toString("base64url")}`;
}

const clock = new TestClock();
const now = Math.floor(clock.now().getTime() / 1000);
const validClaims = {
  iss: "https://accounts.google.com",
  aud: CLIENT_ID,
  exp: now + 3600,
  iat: now,
  nonce: "nonce-1",
  sub: "1234567890",
  email: "persona@gmail.com",
  email_verified: true,
};

function provider(token: string, requests: { url: string; body?: string }[] = []) {
  const fetchImpl = (async (input: string | URL, init?: RequestInit) => {
    const url = String(input);
    requests.push({ url, body: init?.body?.toString() });
    if (url.includes("/token")) return Response.json({ id_token: token });
    if (url.includes("/certs")) return Response.json({ keys: [JWK] }, { headers: { "cache-control": "public, max-age=600" } });
    return new Response(null, { status: 404 });
  }) as typeof fetch;
  return new GoogleOAuthProvider({ clientId: CLIENT_ID, clientSecret: "secreto" }, clock, fetchImpl);
}

const exchange = { code: "code-1", codeVerifier: "verifier-1", nonce: "nonce-1", redirectUri: "https://web.test/auth/callback" };

describe("GoogleOAuthProvider", () => {
  it("URL de autorización con PKCE S256, nonce, state y scope openid email", () => {
    const url = new URL(
      provider("").authorizationUrl({ state: "s", codeVerifier: "verifier-1", nonce: "n", redirectUri: exchange.redirectUri }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(url.searchParams.get("code_challenge")).toBe(createHash("sha256").update("verifier-1").digest("base64url"));
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("scope")).toBe("openid email");
    expect(url.searchParams.get("state")).toBe("s");
    expect(url.searchParams.get("nonce")).toBe("n");
    expect(url.searchParams.get("redirect_uri")).toBe(exchange.redirectUri);
  });

  it("canjea el código con el code_verifier y devuelve la identidad del id_token verificado", async () => {
    const requests: { url: string; body?: string }[] = [];
    const identity = await provider(idToken(validClaims), requests).exchangeCode(exchange);
    expect(identity).toEqual({ subject: "1234567890", email: "persona@gmail.com", emailVerified: true });
    const body = new URLSearchParams(requests[0]?.body);
    expect(body.get("code_verifier")).toBe("verifier-1");
    expect(body.get("grant_type")).toBe("authorization_code");
  });

  it.each([
    ["nonce distinto", idToken({ ...validClaims, nonce: "otro" })],
    ["aud de otro cliente", idToken({ ...validClaims, aud: "otro-cliente" })],
    ["iss no es Google", idToken({ ...validClaims, iss: "https://malo.test" })],
    ["caducado", idToken({ ...validClaims, exp: now - 120 })],
    ["emitido en el futuro", idToken({ ...validClaims, iat: now + 600 })],
    ["sin sub", idToken({ ...validClaims, sub: "" })],
    ["alg none", `${b64({ alg: "none", kid: "kid-1" })}.${b64(validClaims)}.`],
    ["kid desconocido", idToken(validClaims, { alg: "RS256", kid: "kid-2" })],
    ["firma manipulada", idToken(validClaims).replace(/\.[^.]+\./, `.${b64({ ...validClaims, sub: "otro" })}.`)],
    ["mal formado", "no-es-un-jwt"],
  ])("rechaza un id_token con %s", async (_name, token) => {
    await expect(provider(token).exchangeCode(exchange)).rejects.toBeInstanceOf(OAuthExchangeError);
  });

  it("email_verified false se devuelve tal cual (la regla la aplica el caso de uso)", async () => {
    const identity = await provider(idToken({ ...validClaims, email_verified: false })).exchangeCode(exchange);
    expect(identity.emailVerified).toBe(false);
  });

  it("Google responde error al canjear → OAuthExchangeError", async () => {
    const failing = new GoogleOAuthProvider({ clientId: CLIENT_ID, clientSecret: "x" }, clock, (async () =>
      new Response("{}", { status: 400 })) as typeof fetch);
    await expect(failing.exchangeCode(exchange)).rejects.toBeInstanceOf(OAuthExchangeError);
  });
});

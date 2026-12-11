/** Reloj (determinista en tests). */
export interface Clock {
  now(): Date;
}

/** Generador de identificadores (UUID v4 en minúsculas; determinista en tests). */
export interface IdGenerator {
  uuid(): string;
}

/**
 * Tokens opacos de un solo uso (sesión, verificación, reset, state de OAuth, tickets de
 * subida): aleatorios en base64url. En BD solo se guarda su hash.
 */
export interface TokenGenerator {
  /** Token aleatorio en base64url (`bytes` de entropía; 32 por defecto). */
  generate(bytes?: number): string;
  /** SHA-256 en hexadecimal. */
  hash(token: string): string;
}

/** Logger mínimo (no se le pasan contraseñas ni tokens). */
export interface Logger {
  info(object: object, message?: string): void;
  warn(object: object, message?: string): void;
  error(object: object, message?: string): void;
}

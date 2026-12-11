import { randomBytes } from "node:crypto";

import { hash, verify } from "@node-rs/argon2";

import type { PasswordHasher } from "../../application/ports";

export type Argon2Options = { memoryCost: number; timeCost: number; parallelism: number };

/** Parámetros recomendados por OWASP para argon2id (19 MiB, 2 iteraciones, 1 hilo). */
export const DEFAULT_ARGON2_OPTIONS: Argon2Options = { memoryCost: 19_456, timeCost: 2, parallelism: 1 };

/** `Algorithm.Argon2id` (enum `const` de @node-rs/argon2, no usable con `isolatedModules`). */
const ARGON2ID = 2;

export class Argon2PasswordHasher implements PasswordHasher {
  private dummy: Promise<string> | null = null;

  constructor(private readonly options: Argon2Options = DEFAULT_ARGON2_OPTIONS) {}

  hash(password: string): Promise<string> {
    return hash(password, { algorithm: ARGON2ID, ...this.options });
  }

  async verify(hashed: string, password: string): Promise<boolean> {
    try {
      return await verify(hashed, password);
    } catch {
      return false;
    }
  }

  dummyHash(): Promise<string> {
    this.dummy ??= this.hash(randomBytes(32).toString("base64url"));
    return this.dummy;
  }
}

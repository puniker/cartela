import { createHash, randomBytes } from "node:crypto";

import type { TokenGenerator } from "../../application/ports";

export class RandomTokenGenerator implements TokenGenerator {
  generate(bytes = 32): string {
    return randomBytes(bytes).toString("base64url");
  }

  hash(token: string): string {
    return createHash("sha256").update(token).digest("hex");
  }
}

import { mkdtempSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";

import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { LocalDiskFileStorage } from "../../src/infrastructure/storage/local-disk-file-storage";

describe("LocalDiskFileStorage", () => {
  let root: string;
  let storage: LocalDiskFileStorage;

  beforeEach(() => {
    root = mkdtempSync(path.join(tmpdir(), "cartela-storage-"));
    storage = new LocalDiskFileStorage(root);
  });

  afterEach(() => {
    rmSync(root, { recursive: true, force: true });
  });

  it("escribe (creando carpetas), comprueba, lee y borra", async () => {
    await storage.put("logos/a/logo.png", Buffer.from("hola"));
    expect(await storage.exists("logos/a/logo.png")).toBe(true);
    const file = await storage.read("logos/a/logo.png");
    expect(file?.size).toBe(4);
    const chunks: Buffer[] = [];
    for await (const chunk of file?.stream ?? []) chunks.push(chunk as Buffer);
    expect(Buffer.concat(chunks).toString()).toBe("hola");
    // Sin temporales a medias.
    expect(readdirSync(path.join(root, "logos/a"))).toEqual(["logo.png"]);

    await storage.delete("logos/a/logo.png");
    expect(await storage.exists("logos/a/logo.png")).toBe(false);
    await expect(storage.delete("logos/a/logo.png")).resolves.toBeUndefined();
    expect(await storage.read("logos/a/logo.png")).toBeNull();
  });

  it("una carpeta no cuenta como fichero", async () => {
    await storage.put("logos/a/logo.png", Buffer.from("x"));
    expect(await storage.exists("logos/a")).toBe(false);
    expect(await storage.read("logos/a")).toBeNull();
  });

  it("rechaza claves que salen de la raíz", async () => {
    await expect(storage.put("../fuera.png", Buffer.from("x"))).rejects.toThrow();
    await expect(storage.exists("logos/../../fuera.png")).rejects.toThrow();
    await expect(storage.read("/etc/passwd")).rejects.toThrow();
    await expect(storage.delete("..")).rejects.toThrow();
  });
});

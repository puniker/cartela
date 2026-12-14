import { constants as fsConstants, createReadStream } from "node:fs";
import { copyFile, mkdir, rename, rm, stat, writeFile } from "node:fs/promises";
import { randomUUID } from "node:crypto";
import path from "node:path";

import type { FileStorage, StoredFile } from "../../application/ports";

function isMissing(error: unknown): boolean {
  const code = (error as NodeJS.ErrnoException | undefined)?.code;
  return code === "ENOENT" || code === "ENOTDIR";
}

/**
 * Ficheros en disco bajo `STORAGE_DIR` (plan §7). Escritura atómica: fichero temporal en
 * la misma carpeta + `rename`. Toda clave se resuelve DENTRO de la raíz (defensa frente a
 * `..` aunque la capa HTTP ya valida las claves).
 */
export class LocalDiskFileStorage implements FileStorage {
  private readonly root: string;

  constructor(root: string) {
    this.root = path.resolve(root);
  }

  private resolve(key: string): string {
    const full = path.resolve(this.root, key);
    if (!full.startsWith(this.root + path.sep)) throw new Error("La clave queda fuera del almacenamiento");
    return full;
  }

  async put(key: string, data: Buffer): Promise<void> {
    const full = this.resolve(key);
    await mkdir(path.dirname(full), { recursive: true });
    const temporary = `${full}.${randomUUID()}.tmp`;
    try {
      await writeFile(temporary, data, { flag: "wx" });
      await rename(temporary, full);
    } catch (error) {
      await rm(temporary, { force: true });
      throw error;
    }
  }

  async copy(sourceKey: string, targetKey: string): Promise<boolean> {
    const source = this.resolve(sourceKey);
    const target = this.resolve(targetKey);
    if (!(await this.exists(sourceKey))) return false;
    await mkdir(path.dirname(target), { recursive: true });
    const temporary = `${target}.${randomUUID()}.tmp`;
    try {
      await copyFile(source, temporary, fsConstants.COPYFILE_EXCL);
      await rename(temporary, target);
      return true;
    } catch (error) {
      await rm(temporary, { force: true });
      if (isMissing(error)) return false;
      throw error;
    }
  }

  async exists(key: string): Promise<boolean> {
    try {
      return (await stat(this.resolve(key))).isFile();
    } catch (error) {
      if (isMissing(error)) return false;
      throw error;
    }
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolve(key), { force: true });
  }

  async read(key: string): Promise<StoredFile | null> {
    const full = this.resolve(key);
    try {
      const info = await stat(full);
      if (!info.isFile()) return null;
      return { stream: createReadStream(full), size: info.size };
    } catch (error) {
      if (isMissing(error)) return null;
      throw error;
    }
  }
}

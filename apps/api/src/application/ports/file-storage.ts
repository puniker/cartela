import type { Readable } from "node:stream";

export type StoredFile = { stream: Readable; size: number };

/**
 * Almacenamiento de ficheros por clave relativa (`logos/…`, `dish-images/…`). Hoy disco
 * local; mañana S3 implementando el mismo puerto (plan §7).
 */
export interface FileStorage {
  /** Escritura atómica: o queda el fichero completo o no queda nada. */
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  exists(key: string): Promise<boolean>;
  /** No falla si no existe. */
  delete(key: string): Promise<void>;
  /** `null` si no existe. */
  read(key: string): Promise<StoredFile | null>;
  /** Copia atómica a otra clave. `false` si el origen no existe. */
  copy(sourceKey: string, targetKey: string): Promise<boolean>;
}

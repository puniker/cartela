import type { AppContext } from "../context";

/**
 * Borra ficheros DESPUÉS de confirmar la transacción. Un fallo no deshace la operación
 * ya hecha: se registra y el fichero queda huérfano (deuda: barrido periódico).
 */
export async function deleteFilesQuietly(ctx: AppContext, keys: readonly (string | null)[]): Promise<void> {
  for (const key of keys) {
    if (!key) continue;
    try {
      await ctx.files.delete(key);
    } catch (error) {
      ctx.logger.warn({ err: error, key }, "No se pudo borrar un fichero");
    }
  }
}

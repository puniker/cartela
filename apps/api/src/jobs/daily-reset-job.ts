import type { Logger } from "../application/ports";
import type { UseCases } from "../application/use-cases";

/** Cada minuto: el reinicio se aplica, como tarde, un minuto después de las 06:00. */
export const DAILY_RESET_INTERVAL_MS = 60_000;

/** Intentos (uno por ejecución) para avisar a la web antes de desistir con un error en el log. */
export const MAX_REVALIDATION_ATTEMPTS = 10;

export type DailyResetJob = {
  /** Una ejecución: aplica los reinicios pendientes y avisa a la web (con reintentos). */
  tick(): Promise<void>;
  /** Ejecuta ya una vez y después cada `intervalMs`, sin retener el proceso (`unref`). */
  start(): void;
  /** Para el temporizador y espera a que termine la ejecución en curso. */
  stop(): Promise<void>;
};

/**
 * Tarea programada del reinicio diario de agotados, dentro del proceso de la API (sin
 * dependencias). Adaptador de entrada como las rutas HTTP: solo llama a casos de uso. Las
 * ejecuciones no se solapan. Los negocios cuya carta no se ha podido revalidar en la web se
 * reintentan en las siguientes ejecuciones, hasta `maxRevalidationAttempts`.
 */
export function createDailyResetJob(options: {
  useCases: Pick<UseCases, "availability">;
  logger: Logger;
  intervalMs?: number;
  maxRevalidationAttempts?: number;
}): DailyResetJob {
  const { availability } = options.useCases;
  const intervalMs = options.intervalMs ?? DAILY_RESET_INTERVAL_MS;
  const maxAttempts = options.maxRevalidationAttempts ?? MAX_REVALIDATION_ATTEMPTS;
  /** Negocio → intentos fallidos de revalidación. */
  const pending = new Map<string, number>();
  let timer: NodeJS.Timeout | null = null;
  let running: Promise<void> | null = null;

  async function run(): Promise<void> {
    try {
      const { changedBusinessIds } = await availability.runDailyReset();
      for (const businessId of changedBusinessIds) pending.set(businessId, 0);
    } catch (error) {
      options.logger.error({ err: error }, "Fallo en la tarea de reinicio diario de agotados");
    }

    if (pending.size === 0) return;
    const ids = [...pending.keys()];
    if (await availability.revalidatePublicMenus(ids)) {
      pending.clear();
      return;
    }
    for (const id of ids) {
      const attempts = (pending.get(id) ?? 0) + 1;
      if (attempts >= maxAttempts) {
        pending.delete(id);
        options.logger.error(
          { businessId: id, attempts },
          "Se desiste de revalidar la carta pública: se verá al caducar la caché de la web",
        );
      } else {
        pending.set(id, attempts);
      }
    }
  }

  function tick(): Promise<void> {
    running ??= run().finally(() => {
      running = null;
    });
    return running;
  }

  return {
    tick,
    start() {
      if (timer) return;
      void tick();
      timer = setInterval(() => void tick(), intervalMs);
      timer.unref();
    },
    async stop() {
      if (timer) clearInterval(timer);
      timer = null;
      await running;
    },
  };
}

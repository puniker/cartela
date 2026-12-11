import type { AppContext } from "../context";
import * as catalog from "./catalog/catalog";
import * as businesses from "./businesses";
import * as auth from "./auth";
import * as menu from "./menu";
import { getPublicMenu } from "./public-menu/get-public-menu";
import * as qr from "./qr";
import { checkHealth } from "./system/health";
import { completeUpload, requestUpload } from "./uploads/uploads";

type Bind<F> = F extends (ctx: AppContext, ...args: infer A) => infer R ? (...args: A) => R : never;
type BindAll<T> = { [K in keyof T]: Bind<T[K]> };

function bindAll<T extends Record<string, (ctx: AppContext, ...args: never[]) => unknown>>(
  ctx: AppContext,
  functions: T,
): BindAll<T> {
  const bound: Record<string, unknown> = {};
  for (const [name, fn] of Object.entries(functions)) {
    bound[name] = (...args: never[]) => fn(ctx, ...args);
  }
  return bound as BindAll<T>;
}

/** Casos de uso con sus dependencias ya inyectadas (los usa la capa HTTP). */
export function createUseCases(ctx: AppContext) {
  return {
    auth: bindAll(ctx, auth),
    businesses: bindAll(ctx, businesses),
    menu: bindAll(ctx, menu),
    qr: bindAll(ctx, qr),
    uploads: bindAll(ctx, { requestUpload, completeUpload }),
    publicMenu: bindAll(ctx, { getPublicMenu }),
    catalog: bindAll(ctx, catalog),
    system: bindAll(ctx, { checkHealth }),
  };
}

export type UseCases = ReturnType<typeof createUseCases>;

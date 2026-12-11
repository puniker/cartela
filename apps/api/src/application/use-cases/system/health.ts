import type { AppContext } from "../../context";

/** `GET /health`: comprueba que la BD responde. */
export async function checkHealth(ctx: AppContext): Promise<void> {
  await ctx.uow.run((repos) => repos.health.ping());
}

import { existsSync, readdirSync } from "node:fs";
import path from "node:path";

import type { Page } from "@playwright/test";

import { WEB_ROOT } from "./env";

/*
 * axe-core (WCAG 2.0 A/AA y 2.1 AA) sin instalar `@axe-core/playwright`. axe-core 4.x está en el
 * store de pnpm como dependencia transitiva (no es dependencia directa de apps/web), así que se
 * localiza en tiempo de ejecución buscando `node_modules/.pnpm/axe-core@4.*`.
 */

let cachedScript: string | undefined;

export function axeScriptPath(): string {
  if (cachedScript) return cachedScript;
  const pnpmDir = path.resolve(WEB_ROOT, "..", "..", "node_modules", ".pnpm");
  const entries = existsSync(pnpmDir)
    ? readdirSync(pnpmDir)
        .filter((name) => /^axe-core@4\./.test(name))
        .sort()
        .reverse()
    : [];
  for (const entry of entries) {
    const candidate = path.join(pnpmDir, entry, "node_modules", "axe-core", "axe.min.js");
    if (existsSync(candidate)) {
      cachedScript = candidate;
      return candidate;
    }
  }
  throw new Error(`No encuentro axe-core 4.x bajo ${pnpmDir} (¿pnpm install?).`);
}

export type AxeFinding = {
  id: string;
  impact: "minor" | "moderate" | "serious" | "critical" | null;
  help: string;
  /** Primeros selectores afectados. */
  targets: string[];
};

type AxeRawViolation = { id: string; impact?: string | null; help: string; nodes: Array<{ target: unknown[] }> };

/** Ejecuta axe sobre la página y devuelve las violaciones (todas, con su impacto). */
export async function runAxe(page: Page): Promise<AxeFinding[]> {
  await page.addScriptTag({ path: axeScriptPath() });
  return page.evaluate(async () => {
    const axe = (window as unknown as { axe: { run: (ctx: Document, opts: unknown) => Promise<{ violations: AxeRawViolation[] }> } }).axe;
    const result = await axe.run(document, {
      runOnly: { type: "tag", values: ["wcag2a", "wcag2aa", "wcag21aa"] },
    });
    return result.violations.map((v) => ({
      id: v.id,
      impact: (v.impact ?? null) as AxeFinding["impact"],
      help: v.help,
      targets: v.nodes.slice(0, 3).map((n) => n.target.map(String).join(" ")),
    }));
  });
}

/** Violaciones que cuentan como fallo (`serious` y `critical`). */
export function blockingFindings(findings: AxeFinding[]): AxeFinding[] {
  return findings.filter((f) => f.impact === "serious" || f.impact === "critical");
}

export function formatFindings(findings: AxeFinding[]): string {
  return findings
    .map((f) => `[${f.id}] impacto=${f.impact} · ${f.help} · selectores: ${f.targets.join(" | ")}`)
    .join("\n");
}

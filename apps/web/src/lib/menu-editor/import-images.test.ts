import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";

import { IMPORT_CLIENT_TOTAL_BYTES, IMPORT_IMAGE_MAX_SIDE } from "@cartela/shared/menu-import";
import { describe, expect, it, vi } from "vitest";

import { JPEG_QUALITIES, addPhotos, fitWithin, isAcceptedPhoto, reducePhotos } from "./import-images";

function file(name: string): File {
  return new File([new Uint8Array(10)], name, { type: "image/png" });
}

describe("fitWithin (lado mayor 1600 px)", () => {
  it("reduce manteniendo la proporción y nunca amplía", () => {
    expect(IMPORT_IMAGE_MAX_SIDE).toBe(1600);
    expect(fitWithin(4000, 3000)).toEqual({ width: 1600, height: 1200 });
    expect(fitWithin(3000, 4000)).toEqual({ width: 1200, height: 1600 });
    expect(fitWithin(800, 600)).toEqual({ width: 800, height: 600 });
    expect(fitWithin(1600, 1600)).toEqual({ width: 1600, height: 1600 });
  });
});

describe("addPhotos (máximo 6)", () => {
  it("se quedan las primeras y avisa del exceso", () => {
    const first = addPhotos([1, 2, 3, 4], [5, 6, 7, 8]);
    expect(first).toEqual({ photos: [1, 2, 3, 4, 5, 6], overflow: true });
    expect(addPhotos([], [1, 2])).toEqual({ photos: [1, 2], overflow: false });
    expect(addPhotos([1, 2, 3, 4, 5, 6], [7]).overflow).toBe(true);
  });

  it("solo PNG, JPEG y WebP", () => {
    expect(isAcceptedPhoto({ type: "image/webp" })).toBe(true);
    expect(isAcceptedPhoto({ type: "image/svg+xml" })).toBe(false);
    expect(isAcceptedPhoto({ type: "application/pdf" })).toBe(false);
  });
});

describe("reducePhotos", () => {
  it("devuelve JPEG con la mejor calidad si el total cabe y avisa del progreso", async () => {
    const onProgress = vi.fn();
    const prepare = vi.fn(async () => async () => new Blob([new Uint8Array(1000)]));
    const result = await reducePhotos([file("a.png"), file("b.png")], prepare, { onProgress });
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quality).toBe(JPEG_QUALITIES[0]);
    expect(result.files.map((f) => [f.name, f.type])).toEqual([
      ["foto-1.jpg", "image/jpeg"],
      ["foto-2.jpg", "image/jpeg"],
    ]);
    expect(onProgress.mock.calls).toEqual([
      [1, 2],
      [2, 2],
    ]);
  });

  it("baja la calidad hasta que el total (~4 MB) quepa", async () => {
    const perPhoto = (quality: number) => Math.round(quality * 2_000_000);
    const prepare = async () => async (quality: number) => new Blob([new Uint8Array(perPhoto(quality))]);
    const result = await reducePhotos([file("a.png"), file("b.png"), file("c.png")], prepare);
    expect(result.ok).toBe(true);
    if (!result.ok) return;
    expect(result.quality).toBeLessThan(JPEG_QUALITIES[0]);
    expect(result.totalBytes).toBeLessThanOrEqual(IMPORT_CLIENT_TOTAL_BYTES);
  });

  it("si ni con la menor calidad cabe → too_big", async () => {
    const prepare = async () => async () => new Blob([new Uint8Array(3_000_000)]);
    expect(await reducePhotos([file("a.png"), file("b.png")], prepare)).toEqual({ ok: false, reason: "too_big" });
  });
});

describe("ningún componente del diálogo llama a la API", () => {
  const dir = path.resolve(__dirname, "../../components/menu-editor");
  const files = readdirSync(dir).filter((name) => /^(import-.*|menu-editor)\.tsx$/.test(name));

  it("hay ficheros que comprobar", () => {
    expect(files).toEqual(expect.arrayContaining(["import-dialog.tsx", "import-review-step.tsx", "import-upload-step.tsx"]));
  });

  it.each(files)("%s no hace fetch ni conoce la clave de la IA", (name) => {
    const source = readFileSync(path.join(dir, name), "utf8");
    expect(source).not.toMatch(/\bfetch\s*\(/);
    // Los nombres se montan por partes para que este fichero tampoco los contenga.
    const aiVariables = ["AI", "API", "KEY"].join("_");
    const aiBase = ["AI", "BASE", "URL"].join("_");
    expect(source).not.toContain(aiVariables);
    expect(source).not.toContain(aiBase);
    expect(source).not.toMatch(/apiFetch|X-Internal-Key/);
  });

  it("el envío de las fotos y la importación van por server action", () => {
    const source = readFileSync(path.join(dir, "import-dialog.tsx"), "utf8");
    expect(source).toContain('from "@/app/panel/carta/import-actions"');
    // La importación (escritura) solo se llama desde la confirmación explícita.
    expect(source.match(/importMenuAction\(/g)).toHaveLength(1);
    const confirmBody = source.slice(source.indexOf("async function confirmReplace"));
    expect(confirmBody).toContain("importMenuAction(");
    const beforeConfirm = source.slice(0, source.indexOf("async function confirmReplace"));
    expect(beforeConfirm).not.toContain("importMenuAction(");
  });
});

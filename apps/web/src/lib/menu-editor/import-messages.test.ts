import { describe, expect, it } from "vitest";

import { ERROR_MESSAGES } from "@/lib/errors";

import {
  IMPORT_PRIVACY_TEXT,
  importButtonLabel,
  importErrorMessage,
  importingLine,
  replaceWarning,
  resultToast,
  suggestedLabel,
} from "./import-messages";

describe("replaceWarning (aviso de borrado)", () => {
  it("con recuentos: texto exacto del diseño", () => {
    expect(replaceWarning({ categories: 4, dishes: 23 })).toBe(
      "Se borrará toda tu carta actual (4 categorías y 23 platos) y se sustituirá por la importada. No se puede deshacer.",
    );
  });

  it("singular y carta vacía: el aviso se muestra igual", () => {
    expect(replaceWarning({ categories: 1, dishes: 1 })).toContain("(1 categoría y 1 plato)");
    expect(replaceWarning({ categories: 0, dishes: 0 })).toBe(
      "Se borrará toda tu carta actual (0 categorías y 0 platos) y se sustituirá por la importada. No se puede deshacer.",
    );
  });

  it("sin recuentos se omite el paréntesis pero se avisa", () => {
    expect(replaceWarning(null)).toBe(
      "Se borrará toda tu carta actual y se sustituirá por la importada. No se puede deshacer.",
    );
  });
});

describe("textos del diálogo", () => {
  it("privacidad: las fotos van a un servicio de IA y no se guardan", () => {
    expect(IMPORT_PRIVACY_TEXT).toContain("proveedor de inteligencia artificial");
    expect(IMPORT_PRIVACY_TEXT).toContain("No las guardamos");
  });

  it("botón, línea de importación y alérgeno sugerido", () => {
    expect(importButtonLabel(1)).toBe("Importar 1 plato");
    expect(importButtonLabel(14)).toBe("Importar 14 platos");
    expect(importingLine({ categories: 3, dishes: 14 })).toBe("Se importarán 3 categorías y 14 platos.");
    expect(suggestedLabel("Gluten")).toBe("Gluten, sugerido por la IA");
  });

  it("toast de resultado con los conteos de la API (sin «fusionadas»)", () => {
    const withDeleted = resultToast({ categories_created: 3, dishes_created: 14, categories_deleted: 4, dishes_deleted: 23 });
    expect(withDeleted.title).toBe("Carta importada: 3 categorías y 14 platos.");
    expect(withDeleted.description).toBe(
      "Hemos sustituido tu carta anterior (4 categorías y 23 platos borrados). Revisa los alérgenos y las descripciones.",
    );
    expect(withDeleted.description).not.toMatch(/fusion/i);
    const none = resultToast({ categories_created: 1, dishes_created: 1, categories_deleted: 0, dishes_deleted: 0 });
    expect(none.description).toBe("Revisa los alérgenos y las descripciones.");
  });
});

describe("errores en castellano", () => {
  it("los códigos nuevos tienen traducción", () => {
    for (const code of ["ai_unavailable", "import_nothing_found", "import_too_many_images", "import_too_large"] as const) {
      expect(ERROR_MESSAGES[code]).toMatch(/[a-záéíóú]/i);
      expect(importErrorMessage(code)).toBe(ERROR_MESSAGES[code]);
    }
    expect(ERROR_MESSAGES.ai_unavailable).toBe(
      "No hemos podido leer la carta ahora mismo. Inténtalo de nuevo en unos minutos.",
    );
  });

  it("imagen y permiso con el texto propio del diálogo", () => {
    expect(importErrorMessage("invalid_image_type")).toBe("Alguna foto no es válida. Usa imágenes PNG, JPG o WebP.");
    expect(importErrorMessage("image_too_large")).toBe("Alguna foto pesa demasiado. Quita alguna e inténtalo de nuevo.");
    expect(importErrorMessage("not_owner")).toBe("No tienes permiso para importar la carta.");
    expect(importErrorMessage("network_error")).toMatch(/conexión/);
  });
});

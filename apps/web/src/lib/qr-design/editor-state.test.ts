import { ERROR_CODES, type ErrorCode } from "@cartela/shared/errors";
import { assessQrLegibility, contrastRatio, DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
// eslint-disable-next-line @typescript-eslint/no-restricted-imports -- test en Node: el esquema real es el contrato; no entra en el bundle.
import { qrDesignSchema } from "@cartela/shared/schemas";
import { describe, expect, it } from "vitest";

import { ERROR_MESSAGES, GENERIC_ERROR } from "@/lib/errors";

import { QR_ICON_PRESET_LABELS } from "./icons";
import {
  buildQrDesignPayload,
  clampQrTitle,
  describeQrDesign,
  formatContrast,
  formatPercent,
  hasUnsavedChanges,
  iconSizeToPercent,
  isDefaultQrDesign,
  isSameQrDesign,
  legibilityAnnouncement,
  legibilityBadgeLabel,
  legibilityContrastLabel,
  parseQrDesignPayload,
  QR_BACKGROUND_SWATCHES,
  QR_DESIGN_KEYS,
  QR_SAVE_BLOCK_MESSAGES,
  QR_SAVE_STATUS_LABELS,
  QR_TITLE_DEFAULT_TEXT,
  qrIssueDescription,
  qrModuleSwatches,
  qrSaveBlockReason,
  qrSaveStatus,
  qrTitleLength,
  percentToIconSize,
  withTitlePosition,
} from "./editor-state";

const BASE: QrDesign = DEFAULT_QR_DESIGN;
const COMPLEX: QrDesign = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#1A2B3C",
  background: "#FBF7EE",
  module_style: "dots",
  eye_frame_style: "circle",
  eye_dot_style: "rounded",
  title_text: "Nuestra carta",
  title_position: "top",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.25,
};

/** Un valor distinto del de BASE para cada una de las 11 claves. */
const ALTERNATIVE: Record<keyof QrDesign, unknown> = {
  version: 2,
  foreground: "#123456",
  background: "#EEEEEE",
  module_style: "rounded",
  eye_frame_style: "rounded",
  eye_dot_style: "circle",
  title_text: "Hola",
  title_position: "bottom",
  icon: "logo",
  icon_preset: "pizza",
  icon_size: 0.18,
};

const LOW_FG = "#777777";
const LOW_BG = "#888888";

function withoutKey(design: QrDesign, key: string): Record<string, unknown> {
  const copy: Record<string, unknown> = { ...design };
  delete copy[key];
  return copy;
}

describe("claves del diseño", () => {
  it("son 11 y coinciden con las del diseño por defecto", () => {
    expect(QR_DESIGN_KEYS).toHaveLength(11);
    expect([...QR_DESIGN_KEYS].sort()).toEqual(Object.keys(DEFAULT_QR_DESIGN).sort());
  });
});

describe("buildQrDesignPayload", () => {
  it("devuelve exactamente las 11 claves aunque el diseño traiga otras", () => {
    const payload = buildQrDesignPayload({ ...DEFAULT_QR_DESIGN, extra: 1 } as unknown as QrDesign);
    expect(Object.keys(payload).sort()).toEqual([...QR_DESIGN_KEYS].sort());
  });

  it("pasa los colores a mayúsculas", () => {
    const payload = buildQrDesignPayload({ ...BASE, foreground: "#1a2b3c", background: "#fbf7ee" });
    expect(payload.foreground).toBe("#1A2B3C");
    expect(payload.background).toBe("#FBF7EE");
  });

  it("recorta el título", () => {
    expect(buildQrDesignPayload({ ...BASE, title_position: "top", title_text: "  Hola  " }).title_text).toBe("Hola");
  });

  it.each([
    ["por defecto", BASE],
    ["diseño complejo", COMPLEX],
    ["logo con título abajo", { ...BASE, icon: "logo" as const, title_position: "bottom" as const, title_text: "Carta" }],
    ["rounded con preset", { ...BASE, module_style: "rounded" as const, icon: "preset" as const, icon_size: 0.3 }],
  ])("el payload de %s pasa qrDesignSchema", (_name, design) => {
    expect(qrDesignSchema.safeParse(buildQrDesignPayload(design)).success).toBe(true);
  });
});

describe("parseQrDesignPayload", () => {
  it.each([
    ["JSON roto", "{"],
    ["null", "null"],
    ["array", "[]"],
    ["número como texto", "42"],
  ])("%s → null", (_name, raw) => {
    expect(parseQrDesignPayload(raw)).toBeNull();
  });

  it("un número (no texto) → null", () => {
    expect(parseQrDesignPayload(42)).toBeNull();
  });

  it.each(QR_DESIGN_KEYS.map((key) => [key]))("sin la clave %s → null", (key) => {
    expect(parseQrDesignPayload(JSON.stringify(withoutKey(COMPLEX, key)))).toBeNull();
  });

  it("version como texto → null", () => {
    expect(parseQrDesignPayload(JSON.stringify({ ...COMPLEX, version: "1" }))).toBeNull();
  });

  it("icon_size como texto → null", () => {
    expect(parseQrDesignPayload(JSON.stringify({ ...COMPLEX, icon_size: "0.25" }))).toBeNull();
  });

  it("title_text como número → null", () => {
    expect(parseQrDesignPayload(JSON.stringify({ ...COMPLEX, title_text: 7 }))).toBeNull();
  });

  it("con una clave extra la descarta (no la rechaza) y el resultado pasa qrDesignSchema", () => {
    const parsed = parseQrDesignPayload(JSON.stringify({ ...COMPLEX, hack: 1 }));
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed!).sort()).toEqual([...QR_DESIGN_KEYS].sort());
    expect(parsed).not.toHaveProperty("hack");
    expect(qrDesignSchema.safeParse(parsed).success).toBe(true);
  });

  it("acepta también el objeto ya parseado", () => {
    expect(parseQrDesignPayload(COMPLEX)).toEqual(COMPLEX);
  });

  it("un __proto__ en el JSON no contamina el prototipo", () => {
    const json = '{"__proto__":{"polluted":true},' + JSON.stringify(COMPLEX).slice(1);
    const parsed = parseQrDesignPayload(json);
    expect(parsed).not.toBeNull();
    expect(Object.keys(parsed!).sort()).toEqual([...QR_DESIGN_KEYS].sort());
    expect(({} as Record<string, unknown>).polluted).toBeUndefined();
    expect(Object.prototype).not.toHaveProperty("polluted");
  });
});

describe("cambios y diseño por defecto", () => {
  it("colores en minúsculas o mayúsculas no son un cambio", () => {
    expect(hasUnsavedChanges({ ...COMPLEX, foreground: "#1a2b3c" }, COMPLEX)).toBe(false);
    expect(isSameQrDesign({ ...COMPLEX, background: "#fbf7ee" }, COMPLEX)).toBe(true);
  });

  it("espacios al borde del título no son un cambio", () => {
    const saved = { ...COMPLEX, title_text: "Hola" };
    expect(hasUnsavedChanges({ ...saved, title_text: "  Hola " }, saved)).toBe(false);
  });

  it.each(QR_DESIGN_KEYS.map((key) => [key]))("cambiar %s sí es un cambio", (key) => {
    const changed = { ...COMPLEX, [key]: ALTERNATIVE[key] } as QrDesign;
    expect(hasUnsavedChanges(changed, COMPLEX)).toBe(true);
    expect(isSameQrDesign(changed, COMPLEX)).toBe(false);
  });

  it("isDefaultQrDesign solo es verdadero para el diseño por defecto", () => {
    expect(isDefaultQrDesign(DEFAULT_QR_DESIGN)).toBe(true);
    expect(isDefaultQrDesign(COMPLEX)).toBe(false);
  });
});

describe("qrSaveBlockReason", () => {
  const legibility = (design: QrDesign) => assessQrLegibility(design, { hasLogo: false });

  it("la contraste de #777777 sobre #888888 bloquea por contraste bajo", () => {
    const design = { ...BASE, foreground: LOW_FG, background: LOW_BG };
    expect(contrastRatio(LOW_FG, LOW_BG)).toBeLessThan(2);
    expect(qrSaveBlockReason({ design, saved: BASE, legibility: legibility(design) })).toBe("low_contrast");
  });

  it("un contraste entre 2 y 4 no bloquea", () => {
    const design = { ...BASE, foreground: "#999999", background: "#FFFFFF" };
    const ratio = contrastRatio("#999999", "#FFFFFF");
    expect(ratio).toBeGreaterThan(2);
    expect(ratio).toBeLessThan(4);
    expect(qrSaveBlockReason({ design, saved: BASE, legibility: legibility(design) })).toBeNull();
  });

  it("título visible vacío → title_missing", () => {
    const design = { ...BASE, title_position: "top" as const, title_text: "   " };
    expect(qrSaveBlockReason({ design, saved: BASE, legibility: legibility(design) })).toBe("title_missing");
  });

  it("igual que lo guardado → no_changes", () => {
    expect(qrSaveBlockReason({ design: COMPLEX, saved: COMPLEX, legibility: legibility(COMPLEX) })).toBe("no_changes");
  });

  it("un cambio válido → null", () => {
    const design = { ...COMPLEX, foreground: "#000000" };
    expect(qrSaveBlockReason({ design, saved: COMPLEX, legibility: legibility(design) })).toBeNull();
  });

  it("orden: guardando > contraste bajo > título vacío > sin cambios", () => {
    const lowContrast = { ...BASE, foreground: LOW_FG, background: LOW_BG, title_position: "top" as const, title_text: "" };
    const lc = legibility(lowContrast);
    expect(qrSaveBlockReason({ design: lowContrast, saved: lowContrast, legibility: lc, saving: true })).toBe("saving");
    expect(qrSaveBlockReason({ design: lowContrast, saved: lowContrast, legibility: lc })).toBe("low_contrast");

    const titleMissing = { ...BASE, title_position: "top" as const, title_text: "" };
    expect(qrSaveBlockReason({ design: titleMissing, saved: titleMissing, legibility: legibility(titleMissing) })).toBe("title_missing");
  });

  it("los textos de los motivos están en castellano", () => {
    expect(Object.keys(QR_SAVE_BLOCK_MESSAGES).sort()).toEqual(["low_contrast", "no_changes", "title_missing"]);
    expect(QR_SAVE_BLOCK_MESSAGES.low_contrast).toMatch(/contraste/);
    expect(QR_SAVE_BLOCK_MESSAGES.title_missing).toMatch(/título/);
    expect(QR_SAVE_BLOCK_MESSAGES.no_changes).toMatch(/cambios/);
  });
});

describe("título en code points", () => {
  it("40 emojis cuentan 40", () => {
    expect(qrTitleLength("🍺".repeat(40))).toBe(40);
  });

  it("40 emojis no se recortan", () => {
    expect(clampQrTitle("🍺".repeat(40))).toBe("🍺".repeat(40));
  });

  it("41 emojis se recortan a 40 (80 unidades UTF-16)", () => {
    const clamped = clampQrTitle("🍺".repeat(41));
    expect(clamped).toBe("🍺".repeat(40));
    expect(Array.from(clamped)).toHaveLength(40);
    expect(clamped.length).toBe(80);
  });

  it("conserva los espacios iniciales al recortar", () => {
    const clamped = clampQrTitle("  " + "a".repeat(45));
    expect(clamped).toBe("  " + "a".repeat(40));
  });

  it("qrTitleLength ignora los espacios de los bordes", () => {
    expect(qrTitleLength("  hola  ")).toBe(4);
  });

  it("40 emojis pasan qrDesignSchema con el título arriba", () => {
    const design = { ...BASE, title_position: "top" as const, title_text: "🍺".repeat(40) };
    expect(qrDesignSchema.safeParse(buildQrDesignPayload(design)).success).toBe(true);
  });

  it("41 emojis no pasan qrDesignSchema y el error es invalid_qr_title", () => {
    const design = { ...BASE, title_position: "top" as const, title_text: "🍺".repeat(41) };
    const result = qrDesignSchema.safeParse(buildQrDesignPayload(design));
    expect(result.success).toBe(false);
    if (result.success) throw new Error("debería fallar");
    expect(result.error.issues.some((issue) => issue.path[0] === "title_text" && issue.message === "invalid_qr_title")).toBe(true);
  });
});

describe("withTitlePosition", () => {
  it("de sin título a arriba con el texto vacío rellena la sugerencia", () => {
    const next = withTitlePosition({ ...BASE, title_text: "" }, "top");
    expect(next.title_position).toBe("top");
    expect(next.title_text).toBe(QR_TITLE_DEFAULT_TEXT);
  });

  it("con texto lo conserva", () => {
    expect(withTitlePosition({ ...BASE, title_text: "Hola" }, "bottom").title_text).toBe("Hola");
  });

  it("pasar a sin título no toca el texto", () => {
    const next = withTitlePosition({ ...BASE, title_position: "top", title_text: "Hola" }, "none");
    expect(next.title_position).toBe("none");
    expect(next.title_text).toBe("Hola");
  });
});

describe("tamaño del icono", () => {
  it.each(Array.from({ length: 19 }, (_, i) => i + 12))("ida y vuelta exacta para %i %%", (percent) => {
    expect(iconSizeToPercent(percentToIconSize(percent))).toBe(percent);
  });

  it.each(Array.from({ length: 19 }, (_, i) => i + 12))("ida y vuelta exacta para el valor %i/100", (percent) => {
    expect(percentToIconSize(iconSizeToPercent(percent / 100))).toBe(percent / 100);
  });

  it("los límites y el redondeo", () => {
    expect(percentToIconSize(5)).toBe(0.12);
    expect(percentToIconSize(99)).toBe(0.3);
    expect(percentToIconSize(22.4)).toBe(0.22);
  });
});

describe("formato de números", () => {
  it("el contraste se trunca a un decimal con coma", () => {
    expect(formatContrast(1.96)).toBe("1,9");
    expect(formatContrast(3.96)).toBe("3,9");
    expect(formatContrast(21)).toBe("21");
  });

  it("el porcentaje lleva espacio duro antes del signo", () => {
    expect(formatPercent(22)).toContain(" %");
    expect(formatPercent(22)).toBe("22 %");
  });
});

describe("estado de guardado", () => {
  it("guardando gana a todo", () => {
    expect(qrSaveStatus({ saving: true, dirty: true, updatedAt: null })).toBe("saving");
  });

  it("con cambios sin guardar → dirty", () => {
    expect(qrSaveStatus({ saving: false, dirty: true, updatedAt: "2026-01-01T00:00:00Z" })).toBe("dirty");
  });

  it("guardado y sin cambios → saved; nunca guardado → default", () => {
    expect(qrSaveStatus({ saving: false, dirty: false, updatedAt: "2026-01-01T00:00:00Z" })).toBe("saved");
    expect(qrSaveStatus({ saving: false, dirty: false, updatedAt: null })).toBe("default");
  });

  it("las etiquetas están en castellano", () => {
    expect(QR_SAVE_STATUS_LABELS).toEqual({
      saving: "Guardando…",
      dirty: "Cambios sin guardar",
      saved: "Diseño guardado",
      default: "Diseño por defecto",
    });
  });
});

describe("legibilidad: badge, anuncio y contraste", () => {
  it("diseño correcto: se lee bien", () => {
    const legibility = assessQrLegibility(BASE, { hasLogo: false });
    expect(legibility.level).toBe("ok");
    expect(legibilityBadgeLabel(legibility)).toBe("Se lee bien");
    expect(legibilityAnnouncement(legibility)).toBe("El QR se lee bien.");
    expect(legibilityContrastLabel(legibility)).toBe("Contraste 21:1");
  });

  it("contraste bajo: no se puede guardar, con el mínimo en la etiqueta", () => {
    const legibility = assessQrLegibility({ ...BASE, foreground: LOW_FG, background: LOW_BG }, { hasLogo: false });
    expect(legibility.level).toBe("error");
    expect(legibilityBadgeLabel(legibility)).toBe("No se puede guardar");
    expect(legibilityAnnouncement(legibility)).toBe("No se puede guardar: contraste demasiado bajo.");
    expect(legibilityContrastLabel(legibility)).toMatch(/^Contraste \d+(,\d)?:1 \(mínimo 2:1\)$/);
  });

  it("un aviso (QR invertido)", () => {
    const legibility = assessQrLegibility({ ...BASE, foreground: "#FFFFFF", background: "#000000" }, { hasLogo: false });
    expect(legibility.issues.map((i) => i.code)).toEqual(["inverted"]);
    expect(legibilityBadgeLabel(legibility)).toBe("1 aviso");
    expect(legibilityAnnouncement(legibility)).toBe("Aviso: QR invertido.");
  });

  it("dos avisos (QR invertido + logo que falta)", () => {
    const design = { ...BASE, foreground: "#FFFFFF", background: "#000000", icon: "logo" as const, icon_size: 0.22 };
    const legibility = assessQrLegibility(design, { hasLogo: false });
    expect(legibility.issues.map((i) => i.code)).toEqual(["inverted", "logo_missing"]);
    expect(legibilityBadgeLabel(legibility)).toBe("2 avisos");
    expect(legibilityAnnouncement(legibility)).toBe("Aviso: QR invertido, el local no tiene logo.");
  });

  it("dos avisos (QR invertido + icono grande)", () => {
    const design = { ...BASE, foreground: "#FFFFFF", background: "#000000", icon: "preset" as const, icon_size: 0.3 };
    const legibility = assessQrLegibility(design, { hasLogo: true });
    expect(legibilityBadgeLabel(legibility)).toBe("2 avisos");
    expect(legibilityAnnouncement(legibility)).toBe("Aviso: QR invertido, icono demasiado grande.");
  });
});

describe("qrIssueDescription", () => {
  const ctx = { contrast: 1.96, iconSize: 0.3, isAdmin: true };
  const codes = ["low_contrast", "contrast_below_recommended", "inverted", "icon_too_large", "logo_missing"] as const;

  it.each(codes)("%s tiene un texto en castellano", (code) => {
    const text = qrIssueDescription(code, ctx);
    expect(text.trim().length).toBeGreaterThan(20);
    expect(text).not.toMatch(/dueño/i);
  });

  it("el contraste aparece truncado a un decimal", () => {
    expect(qrIssueDescription("low_contrast", ctx)).toContain("1,9:1");
  });

  it("el tamaño del icono aparece en porcentaje", () => {
    expect(qrIssueDescription("icon_too_large", ctx)).toContain("30");
  });

  it("logo_missing distingue administrador y personal", () => {
    const admin = qrIssueDescription("logo_missing", { ...ctx, isAdmin: true });
    const staff = qrIssueDescription("logo_missing", { ...ctx, isAdmin: false });
    expect(admin).not.toBe(staff);
    expect(staff).toMatch(/administrador/);
  });
});

describe("describeQrDesign", () => {
  it("el diseño por defecto dice sin título y con el símbolo de Cartela", () => {
    const text = describeQrDesign(BASE, { hasLogo: false });
    expect(text).toContain("sin título");
    expect(text).toContain("con el símbolo de Cartela");
  });

  it("sin icono lo dice", () => {
    expect(describeQrDesign({ ...BASE, icon: "none" }, { hasLogo: false })).toContain("sin icono");
  });

  it("icono logo con logo del local", () => {
    const text = describeQrDesign({ ...BASE, icon: "logo", icon_size: 0.22 }, { hasLogo: true });
    expect(text).toContain("con el logo del local al 22 %");
  });

  it("icono logo sin logo del local", () => {
    const text = describeQrDesign({ ...BASE, icon: "logo" }, { hasLogo: false });
    expect(text).toContain("sin icono (el local no tiene logo)");
  });

  it("icono predefinido nombra el icono y el tamaño", () => {
    const text = describeQrDesign({ ...BASE, icon: "preset", icon_preset: "copa", icon_size: 0.22 }, { hasLogo: false });
    expect(text).toContain(`con icono de ${QR_ICON_PRESET_LABELS.copa.toLowerCase()} al 22 %`);
  });

  it("el símbolo de Cartela se nombra como marca", () => {
    const text = describeQrDesign({ ...BASE, icon: "preset", icon_preset: "cartela", icon_size: 0.22 }, { hasLogo: false });
    expect(text).toContain("con el símbolo de Cartela al 22 %");
  });

  it("título visible describe el texto y su posición", () => {
    const text = describeQrDesign({ ...BASE, title_position: "top", title_text: "Hola" }, { hasLogo: false });
    expect(text).toContain("título «Hola» arriba");
  });
});

describe("qrModuleSwatches", () => {
  it("el primero es el negro #000000", () => {
    expect(qrModuleSwatches(null)[0]).toEqual({ hex: "#000000", name: "Negro" });
  });

  it("con un color de la carta nuevo lo añade como «Color de tu carta»", () => {
    const swatches = qrModuleSwatches("#123456");
    expect(swatches).toContainEqual({ hex: "#123456", name: "Color de tu carta" });
  });

  it("un color inválido o nulo no añade nada", () => {
    expect(qrModuleSwatches("red").some((s) => s.name === "Color de tu carta")).toBe(false);
    expect(qrModuleSwatches(null).some((s) => s.name === "Color de tu carta")).toBe(false);
  });

  it("un color de la carta igual al negro no se duplica", () => {
    expect(qrModuleSwatches("#000000").filter((s) => s.hex === "#000000")).toHaveLength(1);
  });

  it("no hay hex repetidos y todos están en mayúsculas", () => {
    const hexes = qrModuleSwatches("#1f4e79").map((s) => s.hex);
    expect(new Set(hexes).size).toBe(hexes.length);
    for (const hex of hexes) expect(hex).toBe(hex.toUpperCase());
  });

  it("las muestras de fondo incluyen el blanco", () => {
    expect(QR_BACKGROUND_SWATCHES[0]).toEqual({ hex: "#FFFFFF", name: "Blanco" });
  });
});

describe("mensajes de error del QR", () => {
  const CODES: ErrorCode[] = ["invalid_qr_design", "invalid_qr_title", "qr_low_contrast"];

  it("los tres códigos existen en el contrato", () => {
    for (const code of CODES) expect(ERROR_CODES).toContain(code);
  });

  it("cada código tiene un mensaje propio, distinto del genérico, y sin «dueño»", () => {
    const messages = CODES.map((code) => ERROR_MESSAGES[code]);
    expect(new Set(messages).size).toBe(3);
    for (const message of messages) {
      expect(message).not.toBe(GENERIC_ERROR);
      expect(message).not.toBe(ERROR_MESSAGES.validation_failed);
      expect(message).not.toMatch(/dueño/i);
    }
  });
});

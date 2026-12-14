import type { Page } from "@playwright/test";

/*
 * Objetivos táctiles (CLAUDE.md regla 11): ≥ 44 × 44 px en móvil. Se revisan los controles
 * visibles: botones, enlaces con aspecto de botón (con fondo o borde, o dentro de una `nav`),
 * campos de texto, selects, switches, checkboxes, radios y pestañas.
 * - Enlaces dentro de párrafos de texto: no se miden (son texto, no botones).
 * - Checkbox, radio y switch: el área clicable es la unión del control y su `<label>` asociado.
 * Devuelve una línea por objetivo que NO cumple (etiqueta y tamaño medido).
 */
export async function undersizedTouchTargets(page: Page, min = 44): Promise<{ undersized: string[]; checked: number }> {
  return page.evaluate((minSize) => {
    const CANDIDATES = [
      "button",
      '[role="button"]',
      '[role="switch"]',
      '[role="checkbox"]',
      '[role="radio"]',
      '[role="tab"]',
      "a[href]",
      "input:not([type=hidden])",
      "select",
      "textarea",
    ].join(",");

    // Controles no interactivos para el teclado y lectores (p. ej. el input oculto de un Switch de Radix).
    const isExcluded = (el: Element) => el.getAttribute("aria-hidden") === "true" && el.getAttribute("tabindex") === "-1";

    const isVisible = (el: Element) => {
      const style = getComputedStyle(el);
      if (style.display === "none" || style.visibility === "hidden") return false;
      const r = el.getBoundingClientRect();
      return r.width > 1 && r.height > 1;
    };

    const hasButtonLook = (el: HTMLElement) => {
      if (el.tagName !== "A") return true;
      if (el.closest("nav")) return true;
      if (el.getAttribute("data-slot") === "button") return true;
      const style = getComputedStyle(el);
      const bg = style.backgroundColor;
      const hasBg = bg !== "rgba(0, 0, 0, 0)" && bg !== "transparent";
      const hasBorder = parseFloat(style.borderTopWidth) > 0 && style.borderTopStyle !== "none";
      return hasBg || hasBorder;
    };

    const labelOf = (el: HTMLElement) => {
      const aria = el.getAttribute("aria-label");
      if (aria) return aria;
      const labelled = el.getAttribute("aria-labelledby");
      if (labelled) {
        const text = labelled
          .split(/\s+/)
          .map((id) => document.getElementById(id)?.textContent ?? "")
          .join(" ")
          .trim();
        if (text) return text;
      }
      const text = (el.textContent ?? "").replace(/\s+/g, " ").trim();
      if (text) return text.slice(0, 50);
      const labels = (el as HTMLInputElement).labels;
      if (labels && labels.length) return Array.from(labels).map((l) => l.textContent ?? "").join(" ").trim().slice(0, 50);
      return el.outerHTML.slice(0, 60);
    };

    const undersized: string[] = [];
    let checked = 0;
    const seen = new Set<Element>();

    for (const el of Array.from(document.querySelectorAll<HTMLElement>(CANDIDATES))) {
      if (seen.has(el) || isExcluded(el) || !isVisible(el)) continue;
      seen.add(el);
      // Enlaces dentro de párrafos de texto: no son objetivos de botón.
      if (el.tagName === "A" && el.closest("p")) continue;
      if (!hasButtonLook(el)) continue;

      let rect = el.getBoundingClientRect();
      const type = (el as HTMLInputElement).type;
      const isToggle =
        (el.tagName === "INPUT" && (type === "checkbox" || type === "radio")) ||
        el.getAttribute("role") === "switch" ||
        el.getAttribute("role") === "checkbox" ||
        el.getAttribute("role") === "radio";
      if (isToggle) {
        const labels = (el as HTMLInputElement).labels ? Array.from((el as HTMLInputElement).labels!) : [];
        const boxes = [rect, ...labels.map((l) => l.getBoundingClientRect())].filter((b) => b.width > 0 && b.height > 0);
        const left = Math.min(...boxes.map((b) => b.left));
        const top = Math.min(...boxes.map((b) => b.top));
        const right = Math.max(...boxes.map((b) => b.right));
        const bottom = Math.max(...boxes.map((b) => b.bottom));
        rect = new DOMRect(left, top, right - left, bottom - top);
      }

      // Pantalla de bienvenida de Next/overlays no cuentan; el sr-only ya se descarta (≤ 1 px).
      checked++;
      if (rect.width < minSize - 0.5 || rect.height < minSize - 0.5) {
        undersized.push(`${labelOf(el)} (${Math.round(rect.width)}×${Math.round(rect.height)} px, ${el.tagName.toLowerCase()})`);
      }
    }
    return { undersized, checked };
  }, min);
}

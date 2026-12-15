import type { ImportProposal } from "@cartela/shared/schemas";
import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it, vi } from "vitest";

import { Dialog } from "@/components/ui/dialog";
import { createKeyGenerator, reviewFromProposal } from "@/lib/menu-editor/import-review";
import type { AllergenOption, EditorCategory } from "@/lib/menu-editor/types";

vi.mock("server-only", () => ({}));
vi.mock("@/app/panel/carta/actions", () => ({
  deleteCategoryAction: vi.fn(),
  reorderCategoriesAction: vi.fn(),
  reorderDishesAction: vi.fn(),
  setCategoryVisibilityAction: vi.fn(),
  createCategoryAction: vi.fn(),
  updateCategoryAction: vi.fn(),
  setDishAvailabilityAction: vi.fn(),
}));
vi.mock("@/app/panel/carta/import-actions", () => ({
  importMenuAction: vi.fn(),
  proposeMenuImportAction: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useRouter: () => ({ refresh: vi.fn(), push: vi.fn() }),
  usePathname: () => "/panel/carta",
  useSearchParams: () => new URLSearchParams(),
}));

import { ImportReviewStep } from "./import-review-step";
import { ImportUploadStep, type PhotoItem } from "./import-upload-step";
import { MenuEditor } from "./menu-editor";

const ALLERGENS: AllergenOption[] = [
  { code: "gluten", label: "Gluten", texts: {} },
  { code: "milk", label: "Lácteos", texts: {} },
  { code: "eggs", label: "Huevos", texts: {} },
];

const CATEGORY: EditorCategory = {
  id: "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b",
  position: 0,
  isVisible: true,
  translations: { es: { name: "Raciones" } },
  dishes: [],
};

function editor(props: { canImport?: boolean; categories?: EditorCategory[] }) {
  return renderToStaticMarkup(
    createElement(MenuEditor, {
      businessId: "b1",
      languages: ["es"],
      categories: props.categories ?? [CATEGORY],
      allergens: ALLERGENS,
      untranslatedCount: 0,
      ...(props.canImport === undefined ? {} : { canImport: props.canImport }),
    }),
  );
}

describe("botón «Importar desde foto» en la Carta", () => {
  it("el admin lo ve (cabecera de escritorio y botón de icono en móvil, ≥ 44 px)", () => {
    const html = editor({ canImport: true });
    expect(html).toContain("Importar desde foto");
    expect(html).toContain('aria-label="Importar desde foto"');
    expect(html).toMatch(/aria-label="Importar desde foto"[^>]*>|class="[^"]*size-11[^"]*"[^>]*aria-label="Importar desde foto"/);
  });

  it("el staff no lo ve, ni deshabilitado", () => {
    expect(editor({ canImport: false })).not.toContain("Importar desde foto");
    expect(editor({})).not.toContain("Importar desde foto");
  });

  it("con la carta vacía el admin lo ve también en el estado vacío; el staff no", () => {
    const admin = editor({ canImport: true, categories: [] });
    expect(admin.match(/Importar desde foto/g)!.length).toBeGreaterThanOrEqual(3);
    expect(editor({ canImport: false, categories: [] })).not.toContain("Importar desde foto");
  });
});

describe("paso 1 · subir fotos", () => {
  function upload(photos: PhotoItem[], extra: Partial<Parameters<typeof ImportUploadStep>[0]> = {}) {
    return renderToStaticMarkup(
      createElement(
        Dialog,
        { open: true },
        createElement(ImportUploadStep, { photos, onAdd: vi.fn(), onRemove: vi.fn(), onRead: vi.fn(), ...extra }),
      ),
    );
  }

  const photo = (n: number): PhotoItem => ({ id: `f${n}`, file: new File([], `f${n}.jpg`), url: `blob:${n}` });

  it("muestra el aviso de privacidad antes de subir y «Leer carta» desactivado sin fotos", () => {
    const html = upload([]);
    expect(html).toContain("Tus fotos se envían a un servicio de IA");
    expect(html).toContain("No las guardamos");
    expect(html).toContain('accept="image/png,image/jpeg,image/webp"');
    expect(html).toContain("multiple");
    expect(html).toMatch(/ disabled=""[^>]*>Leer carta<\/button>/);
    expect(html).not.toContain("Fotos elegidas");
  });

  it("contador, miniaturas con alt y botón de quitar accesible", () => {
    const html = upload([photo(1), photo(2)]);
    expect(html).toContain("Fotos elegidas: 2 de 6");
    expect(html).toContain('alt="Foto 1 de la carta"');
    expect(html).toContain('aria-label="Quitar la foto 2"');
    expect(html).toContain(">Leer carta</button>");
    expect(html).not.toMatch(/ disabled=""[^>]*>Leer carta<\/button>/);
  });

  it("con 6 fotos no admite más", () => {
    const html = upload([1, 2, 3, 4, 5, 6].map(photo));
    expect(html).toContain("Has llegado al máximo de 6 fotos.");
    expect(html).toMatch(/<input[^>]*disabled/);
  });

  it("errores y avisos en castellano; tras un fallo del proveedor el botón es «Reintentar»", () => {
    const html = upload([photo(1)], { error: "No hemos podido leer la carta ahora mismo.", retry: true });
    expect(html).toContain("No hemos podido leer la carta ahora mismo.");
    expect(html).toContain(">Reintentar<");
  });
});

describe("paso 3 · revisión", () => {
  const PROPOSAL: ImportProposal = {
    language: "en",
    truncated: true,
    categories: [
      {
        name: "Starters",
        dishes: [
          { name: "Croquettes", description: null, price_cents: 950, allergens: ["gluten"] },
          { name: "Water", description: null, price_cents: null, allergens: [] },
        ],
      },
    ],
  };

  function review(overrides: { enabledLanguages?: ("es" | "en")[]; errors?: boolean } = {}) {
    const state = reviewFromProposal(PROPOSAL, createKeyGenerator());
    return renderToStaticMarkup(
      createElement(
        Dialog,
        { open: true },
        createElement(ImportReviewStep, {
          review: state,
          initialExpanded: state.categories.map((c) => c.key),
          errors: null,
          importError: null,
          allergens: ALLERGENS,
          enabledLanguages: overrides.enabledLanguages ?? ["es"],
          saving: false,
          onChange: vi.fn(),
          onRemoveCategory: vi.fn(),
          onRemoveDish: vi.fn(),
          onAddCategory: vi.fn(),
          onAddDish: vi.fn(),
          onRestart: vi.fn(),
          onCancel: vi.fn(),
          onImport: vi.fn(),
        }),
      ),
    );
  }

  it("idioma detectado preseleccionado entre los 8, aviso de alérgenos y de recorte", () => {
    const html = review();
    expect(html).toContain("Idioma de la carta");
    expect(html).toMatch(/<option value="en" selected="">Inglés<\/option>/);
    for (const name of ["Castellano", "Euskera", "Catalán", "Gallego", "Francés", "Alemán", "Italiano"]) {
      expect(html).toContain(`>${name}</option>`);
    }
    expect(html).toContain("Revisa los alérgenos antes de importar");
    expect(html).toContain("más de 40 categorías o 400 platos");
  });

  it("la categoría se edita en su cabecera (input inline, sin campo aparte) y los platos llevan cabecera numerada", () => {
    const html = review();
    expect(html).toContain('aria-label="Nombre de la categoría"');
    expect(html).not.toMatch(/<label[^>]*>Nombre de la categoría/);
    expect(html).toContain("aria-expanded=");
    expect(html).toContain("Plato 1");
    expect(html).not.toMatch(/<button[^>]*aria-expanded[^>]*>(?:(?!<\/button>).)*<input/s);
  });

  it("idioma no castellano: avisa de la copia en castellano y de que se activará si no estaba", () => {
    expect(review({ enabledLanguages: ["es"] })).toContain("Activaremos Inglés en tu carta.");
    const active = review({ enabledLanguages: ["es", "en"] });
    expect(active).toContain("copiaremos también en castellano");
    expect(active).not.toContain("Activaremos");
  });

  it("precio en euros con coma, alérgeno sugerido con distintivo y botón «Importar 2 platos»", () => {
    const html = review();
    expect(html).toContain('value="9,50"');
    expect(html).toContain("(sugerido por la IA: Gluten)");
    expect(html).toContain("Sin alérgenos marcados");
    expect(html).toMatch(/<button[^>]*aria-label="Gluten"[^>]*aria-pressed="true"/);
    expect(html).toMatch(/<button[^>]*aria-label="Huevos"[^>]*aria-pressed="false"/);
    expect(html).toContain("Sin precio: saldrá sin precio en la carta.");
    expect(html).toContain("Importar 2 platos");
    expect(html).toContain("Añadir plato");
    expect(html).toContain("Añadir categoría");
  });
});

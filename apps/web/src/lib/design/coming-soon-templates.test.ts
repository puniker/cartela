import { describe, expect, it } from "vitest";

import { COMING_SOON_THUMBNAILS, comingSoonThumbnail } from "./coming-soon-templates";

const HEX = /^#[0-9A-F]{6}([0-9A-F]{2})?$/;

describe("comingSoonThumbnail", () => {
  it("las cuatro plantillas «Próximamente» del catálogo tienen miniatura", () => {
    for (const id of ["pizarra", "terraza", "vermut", "mercado"]) expect(comingSoonThumbnail(id)).not.toBeNull();
  });

  it("id desconocido (o heredado de Object) → genérica", () => {
    expect(comingSoonThumbnail("otra")).toBeNull();
    expect(comingSoonThumbnail("toString")).toBeNull();
  });

  it("colores #RRGGBB(AA) en mayúsculas y foto solo en el esquema con foto", () => {
    for (const thumb of Object.values(COMING_SOON_THUMBNAILS)) {
      for (const color of [thumb.background, thumb.ink, thumb.soft]) expect(color).toMatch(HEX);
      if (thumb.layout === "photo") expect(thumb.photo).toMatch(HEX);
      else expect(thumb.photo).toBeUndefined();
    }
  });
});

import { describe, expect, it } from "vitest";

import { MAX_IMAGE_BYTES, imageContentTypeForKey, isKeyInFolder, publicFileUrl } from "./images";

const BUSINESS = "6f1c2a7e-3b4d-4e5f-8a9b-0c1d2e3f4a5b";
const DISH = "0a1b2c3d-4e5f-4a6b-8c7d-9e0f1a2b3c4d";

describe("límites", () => {
  it("logo 2 MB y foto de plato 5 MB", () => {
    expect(MAX_IMAGE_BYTES.logo).toBe(2_097_152);
    expect(MAX_IMAGE_BYTES.dish_image).toBe(5_242_880);
  });
});

describe("publicFileUrl", () => {
  it("une base y clave codificando cada segmento", () => {
    expect(publicFileUrl("https://api.example.com", `logos/${BUSINESS}/logo-1.webp`)).toBe(
      `https://api.example.com/files/logos/${BUSINESS}/logo-1.webp`,
    );
    expect(publicFileUrl("https://api.example.com/", "dish-images/a b/ñ#?.jpg")).toBe(
      "https://api.example.com/files/dish-images/a%20b/%C3%B1%23%3F.jpg",
    );
  });

  it("sin clave devuelve null", () => {
    expect(publicFileUrl("https://api.example.com", null)).toBeNull();
    expect(publicFileUrl("https://api.example.com", undefined)).toBeNull();
    expect(publicFileUrl("https://api.example.com", "")).toBeNull();
  });
});

describe("isKeyInFolder", () => {
  it("acepta claves dentro de la carpeta", () => {
    expect(isKeyInFolder(`logos/${BUSINESS}/logo-1.webp`, "logos", BUSINESS)).toBe(true);
    expect(isKeyInFolder(`dish-images/${BUSINESS}/${DISH}/foto-1.jpg`, "dish-images", BUSINESS, DISH)).toBe(true);
  });

  it("rechaza otra carpeta, la carpeta misma o rutas tramposas", () => {
    expect(isKeyInFolder(`logos/otro/logo.webp`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}/`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}/../otro/x.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}/./x.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}//x.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`/logos/${BUSINESS}/x.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}/a\\b.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}/a\u0000.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`logos/${BUSINESS}x/a.png`, "logos", BUSINESS)).toBe(false);
    expect(isKeyInFolder(`dish-images/${BUSINESS}/${DISH}/x.jpg`, "dish-images", BUSINESS, "otro")).toBe(false);
  });

  it("sin carpetas o con carpetas vacías no acepta nada", () => {
    expect(isKeyInFolder("logos/x.png")).toBe(false);
    expect(isKeyInFolder("logos/x.png", "")).toBe(false);
    expect(isKeyInFolder("logos/a/x.png", "logos/a")).toBe(false);
  });
});

describe("imageContentTypeForKey", () => {
  it("por extensión (sin distinguir mayúsculas)", () => {
    expect(imageContentTypeForKey("logos/a/x.png")).toBe("image/png");
    expect(imageContentTypeForKey("logos/a/x.JPG")).toBe("image/jpeg");
    expect(imageContentTypeForKey("logos/a/x.jpeg")).toBe("image/jpeg");
    expect(imageContentTypeForKey("logos/a/x.webp")).toBe("image/webp");
  });

  it("null para SVG, otras extensiones o sin extensión", () => {
    expect(imageContentTypeForKey("logos/a/x.svg")).toBeNull();
    expect(imageContentTypeForKey("logos/a/x.gif")).toBeNull();
    expect(imageContentTypeForKey("logos/a.png/x")).toBeNull();
    expect(imageContentTypeForKey("logos/a/x.constructor")).toBeNull();
  });
});

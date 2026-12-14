import { DEFAULT_QR_DESIGN, type QrDesign } from "@cartela/shared/qr";
import { describe, expect, it, afterEach, vi } from "vitest";

import { buildQrGeometry } from "./geometry";
import { QR_ICON_PATHS } from "./icons";
import { isSafeLogoHref, renderQrSvg, svgDataUri } from "./render-svg";

const URL_CARTA = "https://carta.example.test/c/bar-pepe";
const PNG_HREF = "data:image/png;base64,iVBORw0KGgo=";
const COMPLEX: QrDesign = {
  ...DEFAULT_QR_DESIGN,
  foreground: "#1A2B3C",
  background: "#FBF7EE",
  module_style: "dots",
  eye_frame_style: "circle",
  eye_dot_style: "circle",
  title_text: "Nuestra carta",
  title_position: "top",
  icon: "preset",
  icon_preset: "copa",
  icon_size: 0.25,
};

function design(overrides: Partial<QrDesign>): QrDesign {
  return { ...DEFAULT_QR_DESIGN, ...overrides };
}

function count(haystack: string, needle: string): number {
  return haystack.split(needle).length - 1;
}

afterEach(() => {
  vi.restoreAllMocks();
});

describe("renderQrSvg determinismo", () => {
  it("dos llamadas con la misma entrada devuelven exactamente el mismo SVG", () => {
    const a = renderQrSvg({ url: URL_CARTA, design: COMPLEX, logo: null });
    const b = renderQrSvg({ url: URL_CARTA, design: COMPLEX, logo: null });
    expect(a.svg).toBe(b.svg);
    expect(a).toEqual(b);
  });

  it("buildQrGeometry sin memo da el mismo objeto en dos llamadas", () => {
    const a = buildQrGeometry(URL_CARTA, COMPLEX, { hasLogo: false });
    const b = buildQrGeometry(URL_CARTA, COMPLEX, { hasLogo: false });
    expect(a).toEqual(b);
  });
});

describe("renderQrSvg sin ids ni referencias internas", () => {
  const cases: [string, QrDesign, { href: string } | null][] = [
    ["por defecto", DEFAULT_QR_DESIGN, null],
    [
      "rounded + rounded + rounded + preset",
      design({ module_style: "rounded", eye_frame_style: "rounded", eye_dot_style: "rounded", icon: "preset", icon_preset: "pizza" }),
      null,
    ],
    ["dots + circle + circle + título arriba", COMPLEX, null],
    ["logo con data URI PNG", design({ icon: "logo" }), { href: PNG_HREF }],
  ];

  it.each(cases)("el SVG (%s) no tiene id= ni url(#", (_name, d, logo) => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: d, logo });
    expect(svg).not.toContain(" id=");
    expect(svg).not.toContain("url(#");
  });
});

describe("renderQrSvg escapado de texto", () => {
  const PAYLOAD = `<script>alert("x")</script> & 'y'`;

  it("el título se escapa: no aparece <script y sí las entidades", () => {
    const { svg } = renderQrSvg({
      url: URL_CARTA,
      design: design({ title_text: PAYLOAD, title_position: "top" }),
      logo: null,
    });
    expect(svg).not.toContain("<script");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&quot;");
    expect(svg).toContain("&#39;");
    expect(count(svg, "<svg")).toBe(1);
    expect(count(svg, "</svg>")).toBe(1);
  });

  it("el label (<title>) también se escapa", () => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: DEFAULT_QR_DESIGN, logo: null, label: PAYLOAD });
    expect(svg).not.toContain("<script");
    expect(svg).toContain("&lt;script&gt;");
    expect(svg).toContain("&amp;");
    expect(svg).toContain("&quot;");
    expect(svg).toContain("&#39;");
    expect(count(svg, "<svg")).toBe(1);
    expect(count(svg, "</svg>")).toBe(1);
  });
});

describe("isSafeLogoHref", () => {
  it.each([
    "data:image/png;base64,iVBORw0KGgo=",
    "data:image/jpeg;base64,/9j/4AAQSkZJRg==",
    "data:image/webp;base64,UklGRiQAAABXRUJQ",
    "https://api.example.test/files/logos/x/logo.png",
  ])("acepta %s", (href) => {
    expect(isSafeLogoHref(href)).toBe(true);
  });

  it.each([
    "javascript:alert(1)",
    "data:image/svg+xml;base64,PHN2Zz4=",
    "data:text/html;base64,PGgxPg==",
    'https://x.test/a"onload="x',
    "HTTPS://x.test/a b.png",
    "",
  ])("rechaza %j", (href) => {
    expect(isSafeLogoHref(href)).toBe(false);
  });

  it("un logo inseguro no se dibuja: el SVG es idéntico al de icon logo sin logo", () => {
    const unsafe = renderQrSvg({ url: URL_CARTA, design: design({ icon: "logo" }), logo: { href: "javascript:alert(1)" } });
    const none = renderQrSvg({ url: URL_CARTA, design: design({ icon: "logo" }), logo: null });
    expect(unsafe.svg).toBe(none.svg);
    expect(unsafe.svg).not.toContain("<image");
    expect(unsafe.svg).not.toContain("javascript:");
    expect(unsafe.svg).not.toContain("svg+xml");
  });
});

describe("icono logo", () => {
  it("icon logo con logo null no dibuja <image> y la ECC es H", () => {
    const result = renderQrSvg({ url: URL_CARTA, design: design({ icon: "logo" }), logo: null });
    expect(result.svg).not.toContain("<image");
    expect(result.ecc).toBe("H");
  });

  it("icon logo con un logo seguro dibuja <image href=data:image/png;base64,", () => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: design({ icon: "logo" }), logo: { href: PNG_HREF } });
    expect(svg).toContain('<image href="data:image/png;base64,');
  });
});

describe("icono predefinido", () => {
  it("cartela se pinta relleno del color de los módulos, sin trazo, con los paths de la marca", () => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: design({ foreground: "#1A2B3C", icon: "preset", icon_preset: "cartela" }), logo: null });
    const group = svg.match(/<g transform="[^"]+" ([^>]*)>(.*?)<\/g>/);
    expect(group).not.toBeNull();
    expect(group![1]).toBe('fill="#1A2B3C"');
    expect(svg).not.toContain("stroke=");
    expect(count(group![2]!, "<path ")).toBe(QR_ICON_PATHS.cartela.length);
  });

  it("un icono de Lucide (copa) se pinta con trazo y sin relleno", () => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: design({ foreground: "#1A2B3C", icon: "preset", icon_preset: "copa" }), logo: null });
    const group = svg.match(/<g transform="[^"]+" ([^>]*)>/);
    expect(group![1]).toBe('fill="none" stroke="#1A2B3C" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"');
  });
});

describe("colores", () => {
  it("normaliza #1a2b3c y #FBF7EE a mayúsculas en fill", () => {
    const { svg } = renderQrSvg({
      url: URL_CARTA,
      design: design({ foreground: "#1a2b3c", background: "#FBF7EE" }),
      logo: null,
    });
    expect(svg).toContain('fill="#1A2B3C"');
    expect(svg).toContain('fill="#FBF7EE"');
  });

  it("un color que no es hex cae al por defecto y no inyecta atributos", () => {
    const hostile = design({ foreground: 'red" onload="x', background: 'blue" onload="x' });
    const { svg } = renderQrSvg({ url: URL_CARTA, design: hostile, logo: null });
    expect(svg).not.toContain("onload");
    expect(svg).toContain('fill="#000000"');
    expect(svg).toContain('fill="#FFFFFF"');
  });
});

describe("título", () => {
  const TEXT = "Carta del local";

  it("title_position none → sin <text y alto igual al ancho", () => {
    const { width, height } = renderQrSvg({ url: URL_CARTA, design: DEFAULT_QR_DESIGN, logo: null });
    expect(height).toBe(width);
  });

  it("title_position none con título relleno → sin <text y alto igual al ancho", () => {
    const result = renderQrSvg({ url: URL_CARTA, design: design({ title_text: TEXT, title_position: "none" }), logo: null });
    expect(result.svg).not.toContain("<text");
    expect(result.height).toBe(result.width);
  });

  it("top y bottom con el mismo texto → alto mayor que ancho e igual entre ellas", () => {
    const top = renderQrSvg({ url: URL_CARTA, design: design({ title_text: TEXT, title_position: "top" }), logo: null });
    const bottom = renderQrSvg({ url: URL_CARTA, design: design({ title_text: TEXT, title_position: "bottom" }), logo: null });
    expect(top.height).toBeGreaterThan(top.width);
    expect(bottom.height).toBeGreaterThan(bottom.width);
    expect(top.height).toBe(bottom.height);
    expect(top.width).toBe(bottom.width);
  });

  it("con top aparece <text y su línea base es menor que con bottom", () => {
    const top = renderQrSvg({ url: URL_CARTA, design: design({ title_text: TEXT, title_position: "top" }), logo: null });
    const bottom = renderQrSvg({ url: URL_CARTA, design: design({ title_text: TEXT, title_position: "bottom" }), logo: null });
    expect(top.svg).toContain("<text");
    const baseline = (svg: string) => Number(/<text x="[^"]+" y="([^"]+)"/.exec(svg)![1]);
    expect(baseline(top.svg)).toBeLessThan(baseline(bottom.svg));
  });
});

describe("ECC", () => {
  it("icon none → Q", () => {
    expect(renderQrSvg({ url: URL_CARTA, design: design({ icon: "none" }), logo: null }).ecc).toBe("Q");
  });

  it("diseño por defecto (símbolo de Cartela) → H", () => {
    expect(renderQrSvg({ url: URL_CARTA, design: DEFAULT_QR_DESIGN, logo: null }).ecc).toBe("H");
  });

  it("icon preset → H", () => {
    expect(renderQrSvg({ url: URL_CARTA, design: design({ icon: "preset" }), logo: null }).ecc).toBe("H");
  });

  it("icon logo → H", () => {
    expect(renderQrSvg({ url: URL_CARTA, design: design({ icon: "logo" }), logo: { href: PNG_HREF } }).ecc).toBe("H");
  });
});

describe("svgDataUri", () => {
  it("empieza por data:image/svg+xml;charset=utf-8, y decodifica al SVG original", () => {
    const { svg } = renderQrSvg({ url: URL_CARTA, design: COMPLEX, logo: null });
    const uri = svgDataUri(svg);
    const prefix = "data:image/svg+xml;charset=utf-8,";
    expect(uri.startsWith(prefix)).toBe(true);
    expect(decodeURIComponent(uri.slice(prefix.length))).toBe(svg);
  });
});

describe("renderQrSvg sin caracteres prohibidos en XML 1.0", () => {
  const BAD = "Bar\u0001 Pepe\u0008\uFFFF\uD800";

  it("título y label salen sin ellos (el .svg se puede parsear)", () => {
    const { svg } = renderQrSvg({
      url: URL_CARTA,
      design: design({ title_text: BAD, title_position: "bottom" }),
      logo: null,
      label: BAD,
    });
    expect(svg).not.toMatch(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\uFFFE\uFFFF\uD800-\uDFFF]/);
    expect(svg).toContain(">Bar Pepe</text>");
    expect(svg).toContain("<title>Bar Pepe</title>");
  });
});

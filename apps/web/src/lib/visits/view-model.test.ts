import type { VisitPeriod, VisitStats } from "@cartela/shared/schemas";
import { describe, expect, it } from "vitest";

import { MINUS, NBSP } from "./format";
import {
  bandIndex,
  bestDay,
  bestDaySentence,
  buildDailyChart,
  buildHeatmap,
  buildHomeVisits,
  buildKpis,
  buildLanguages,
  buildMonthNav,
  buildSources,
  chartScale,
  createdAgoText,
  currentMonthNotice,
  dayTooltip,
  niceStep,
  percentChange,
} from "./view-model";

function daily(month: string, values: number[]): VisitPeriod["daily"] {
  return values.map((visits, i) => ({ date: `${month}-${String(i + 1).padStart(2, "0")}`, visits }));
}

function period(month: string, values: number[], extra: Partial<VisitPeriod> = {}): VisitPeriod {
  const d = daily(month, values);
  return {
    from: d[0]?.date ?? `${month}-01`,
    to: d.at(-1)?.date ?? `${month}-01`,
    total: values.reduce((a, b) => a + b, 0),
    daily: d,
    languages: [],
    unknown_language_visits: 0,
    sources: { qr: 0, link: 0 },
    by_weekday_hour: [],
    ...extra,
  };
}

// Diciembre 2026 hasta el día 11 (como el diseño GzYsO): 1.356 visitas frente a 1.149.
const DEC = [80, 86, 95, 128, 190, 214, 155, 172, 70, 78, 88];
const NOV_SAME = [100, 95, 98, 102, 110, 120, 104, 106, 100, 104, 110];
const NOV_FULL = [...NOV_SAME, 90, 95, 100, 150, 170, 160, 80, 85, 90, 120, 150, 180, 170, 70, 75, 85, 160, 180, 140];

function stats(overrides: Partial<VisitStats> = {}): VisitStats {
  return {
    month: "2026-12",
    timezone: "Europe/Madrid",
    is_current_month: true,
    days_in_month: 31,
    generated_at: "2026-12-11T16:40:00.000Z",
    business_created_at: "2026-09-15T10:00:00.000Z",
    first_visit_at: "2026-09-16T10:00:00.000Z",
    current: period("2026-12", DEC, {
      languages: [
        { code: "es", visits: 48 },
        { code: "en", visits: 22 },
        { code: "fr", visits: 11 },
        { code: "de", visits: 6 },
        { code: "it", visits: 5 },
        { code: "eu", visits: 4 },
        { code: "ja", visits: 3 },
        { code: "nl", visits: 1 },
      ],
      sources: { qr: 1112, link: 244 },
    }),
    comparison: period("2026-11", NOV_SAME, {
      languages: [
        { code: "es", visits: 54 },
        { code: "en", visits: 46 },
      ],
    }),
    previous_month_daily: daily("2026-11", NOV_FULL),
    ...overrides,
  };
}

describe("percentChange", () => {
  it("redondea y da la tendencia", () => {
    expect(percentChange(1356, 1149)).toEqual({ value: 18, text: `+18${NBSP}%`, trend: "up" });
    expect(percentChange(86, 100)).toEqual({ value: -14, text: `${MINUS}14${NBSP}%`, trend: "down" });
    expect(percentChange(5, 5)?.trend).toBe("flat");
  });

  it("sin base (0 en el periodo anterior) no hay variación", () => {
    expect(percentChange(10, 0)).toBeNull();
  });
});

describe("buildKpis", () => {
  it("mes en curso: como en el diseño GzYsO", () => {
    const kpis = buildKpis(stats());
    expect(kpis.visits.value).toBe("1.356");
    expect(kpis.visits.change?.text).toBe(`+18${NBSP}%`);
    expect(kpis.visits.detail).toBe("vs. 1–11 nov (1.149)");
    expect(kpis.average.value).toBe("123");
    expect(kpis.average.change?.text).toBe(`+18${NBSP}%`);
    expect(kpis.average.detail).toBe("vs. 104 en noviembre");
    expect(kpis.average.mobileDetail).toBe("Mejor día: dom 6");
    // 52 % con el móvil en otro idioma (100 − 48), +6 puntos sobre el 46 % de noviembre.
    expect(kpis.otherLanguage.value).toBe(`52${NBSP}%`);
    expect(kpis.otherLanguage.change?.text).toBe(`+6${NBSP}pts`);
    expect(kpis.qr.value).toBe(`82${NBSP}%`);
    expect(kpis.qr.detail).toBe(`El 18${NBSP}% entra por enlace`);
    expect(kpis.qr.mobileDetail).toBe(`18${NBSP}% por enlace`);
  });

  it("mes pasado: se compara con el mes anterior entero", () => {
    const kpis = buildKpis(
      stats({ month: "2026-11", is_current_month: false, current: period("2026-11", NOV_FULL), comparison: period("2026-10", [3900]) }),
    );
    expect(kpis.visits.detail).toBe("vs. octubre");
    expect(kpis.visits.mobileDetail).toMatch(/vs\. octubre$/);
  });

  it("mes pasado con el anterior sin visitas: sin insignias y «Sin visitas en agosto» en los dos KPIs", () => {
    const kpis = buildKpis(
      stats({
        month: "2026-09",
        is_current_month: false,
        days_in_month: 30,
        current: period("2026-09", [10, 20, 30]),
        comparison: period("2026-08", Array.from({ length: 31 }, () => 0)),
        previous_month_daily: daily("2026-08", Array.from({ length: 31 }, () => 0)),
      }),
    );
    expect(kpis.visits.change).toBeNull();
    expect(kpis.average.change).toBeNull();
    expect(kpis.visits.detail).toBe("Sin visitas en agosto");
    expect(kpis.average.detail).toBe("Sin visitas en agosto");
    expect(kpis.visits.mobileDetail).toBe("Sin visitas en agosto");
    expect(kpis.average.detail).not.toContain("vs.");
  });

  it("mes en curso con los mismos días del anterior sin visitas: «Sin visitas del 1–11 nov»", () => {
    const kpis = buildKpis(stats({ comparison: period("2026-11", Array.from({ length: 11 }, () => 0)) }));
    expect(kpis.visits.change).toBeNull();
    expect(kpis.average.change).toBeNull();
    expect(kpis.visits.detail).toBe("Sin visitas del 1–11 nov");
    expect(kpis.average.detail).toBe("Sin visitas del 1–11 nov");
    expect(kpis.visits.mobileDetail).toBe("Sin visitas en noviembre");
  });

  it("sin visitas ni idiomas: guiones y sin variaciones", () => {
    const kpis = buildKpis(stats({ current: period("2026-12", [0, 0]), comparison: period("2026-11", [0, 0]) }));
    expect(kpis.visits.change).toBeNull();
    expect(kpis.otherLanguage.value).toBe("—");
    expect(kpis.otherLanguage.change).toBeNull();
    expect(kpis.qr.value).toBe("—");
  });
});

describe("mejor día", () => {
  it("el primero con más visitas y su frase", () => {
    const best = bestDay(daily("2026-12", [1, 5, 5, 2]))!;
    expect(best.date).toBe("2026-12-02");
    expect(bestDaySentence(best)).toBe("El miércoles 2 fue el mejor día: 5 visitas.");
    expect(bestDaySentence({ ...best, visits: 1 })).toMatch(/1 visita\.$/);
    expect(bestDay(daily("2026-12", [0, 0]))).toBeNull();
  });

  it("tooltip «Sáb 28 · 192»", () => {
    expect(dayTooltip("2026-11-28", 192)).toBe("Sáb 28 · 192");
  });
});

describe("escala del gráfico", () => {
  it("pasos 1-2-5", () => {
    expect(niceStep(107)).toBe(100);
    expect(niceStep(3)).toBe(2);
    expect(niceStep(0.5)).toBe(1);
  });

  it("guías por debajo del máximo con margen", () => {
    expect(chartScale(214).ticks).toEqual([100, 200]);
    expect(chartScale(150).ticks).toEqual([100]);
    expect(chartScale(7).ticks).toEqual([5]);
    expect(chartScale(0)).toEqual({ scaleMax: 1, ticks: [] });
  });
});

describe("buildDailyChart", () => {
  const chart = buildDailyChart(stats());

  it("un día por día del mes: pasados, hoy en curso y futuros vacíos", () => {
    expect(chart.bars).toHaveLength(31);
    expect(chart.bars[0]).toMatchObject({ day: 1, visits: 80, state: "past", previous: 100 });
    expect(chart.bars[10]).toMatchObject({ day: 11, visits: 88, state: "today" });
    expect(chart.bars[11]).toMatchObject({ day: 12, visits: null, state: "future", height: 0 });
    expect(chart.bars[30]?.previous).toBeNull(); // noviembre tiene 30 días
    expect(chart.bars.find((b) => b.isBest)?.day).toBe(6);
  });

  it("nombres accesibles con el mes anterior", () => {
    expect(chart.bars[5]?.label).toBe("Domingo 6 de diciembre: 214 visitas. Mismo día de noviembre: 120.");
    expect(chart.bars[10]?.label).toContain("(hoy, en curso)");
    expect(chart.bars[20]?.label).toContain("aún no ha llegado");
  });

  it("eje: hoy y el mejor día destacados; en móvil sin etiquetas pegadas a hoy", () => {
    const today = chart.axis.find((a) => a.emphasis === "today");
    expect(today).toMatchObject({ day: 11, text: "11 hoy", mobile: true, desktop: true });
    expect(chart.axis.find((a) => a.emphasis === "best")).toMatchObject({ day: 6, desktop: true });
    expect(chart.axis.find((a) => a.day === 5)).toBeUndefined(); // lo sustituye el mejor día
    expect(chart.axis.find((a) => a.day === 10)).toMatchObject({ desktop: true, mobile: false });
    expect(chart.axis.find((a) => a.day === 31)).toMatchObject({ desktop: true, mobile: true });
    expect(chart.axis.find((a) => a.day === 30)).toBeUndefined();
  });

  it("mes pasado: sin hoy ni días futuros", () => {
    const past = buildDailyChart(
      stats({ month: "2026-11", is_current_month: false, days_in_month: 30, current: period("2026-11", NOV_FULL) }),
    );
    expect(past.bars.every((b) => b.state === "past")).toBe(true);
    expect(past.axis.some((a) => a.emphasis === "today")).toBe(false);
  });
});

describe("buildLanguages", () => {
  it("idiomas de la app por su nombre, «Otros» al final y consejo para el italiano", () => {
    const view = buildLanguages(stats().current, ["es", "en", "fr", "de", "eu"]);
    expect(view.rows.map((r) => r.name)).toEqual(["Castellano", "English", "Français", "Deutsch", "Italiano", "Euskara", "Otros"]);
    expect(view.rows[0]).toMatchObject({ percentText: `48${NBSP}%`, bar: 100, notActive: false });
    expect(view.rows.find((r) => r.key === "it")).toMatchObject({ notActive: true, percentText: `5${NBSP}%` });
    expect(view.rows.at(-1)).toMatchObject({ key: "other", visits: 4, detail: "japonés, neerlandés" });
    expect(view.tip).toMatchObject({
      code: "it",
      title: "1 de cada 20 visitas llega con el móvil en italiano",
      text: "Ahora la ven en castellano. Si activas el italiano y traduces los platos, la leerán en su idioma.",
      mobileText: `El italiano no está activo y lo usa el 5${NBSP}% de las visitas.`,
    });
  });

  it("el consejo para el personal es informativo, sin invitar a activar el idioma", () => {
    const tip = buildLanguages(stats().current, ["es", "en", "fr", "de", "eu"]).tip!;
    expect(tip.staffText).toBe(
      "Ahora la ven en castellano porque el italiano no está activo en la carta. Coméntaselo a quien gestiona la carta.",
    );
    expect(tip.staffMobileText).toContain("Coméntaselo a quien gestiona la carta.");
    for (const text of [tip.staffText, tip.staffMobileText]) expect(text).not.toMatch(/activas|Activar/);
  });

  it("sin consejo por debajo del 3 % y oculta los idiomas sin visitas", () => {
    const view = buildLanguages(
      { languages: [{ code: "es", visits: 98 }, { code: "it", visits: 2 }] },
      ["es"],
    );
    expect(view.rows.map((r) => r.key)).toEqual(["es", "it"]);
    expect(view.tip).toBeNull();
  });

  it("«Otros» con más de dos idiomas acaba en puntos suspensivos", () => {
    const view = buildLanguages(
      { languages: [{ code: "ja", visits: 3 }, { code: "nl", visits: 2 }, { code: "pt", visits: 1 }] },
      ["es"],
    );
    expect(view.rows).toHaveLength(1);
    expect(view.rows[0]?.detail).toBe("japonés, neerlandés…");
  });

  it("sin idioma conocido no hay filas", () => {
    expect(buildLanguages({ languages: [] }, ["es"]).rows).toEqual([]);
  });
});

describe("buildSources", () => {
  it("QR y enlace con cifras y porcentaje que suman 100", () => {
    expect(buildSources({ sources: { qr: 1112, link: 244 } })).toMatchObject({
      qrPercentText: `82${NBSP}%`,
      qrText: `1.112 · 82${NBSP}%`,
      linkText: `244 · 18${NBSP}%`,
    });
    expect(buildSources({ sources: { qr: 0, link: 0 } })).toBeNull();
  });
});

describe("buildHeatmap", () => {
  it("franjas: la noche incluye la madrugada", () => {
    expect([7, 8, 11, 12, 15, 16, 19, 20, 23, 0].map(bandIndex)).toEqual([3, 0, 0, 1, 1, 2, 2, 3, 3, 3]);
  });

  it("media por día de la semana y niveles; frase con los picos de la misma franja", () => {
    // 1–14 de diciembre de 2026: dos sábados (5 y 12) y dos domingos (6 y 13).
    const map = buildHeatmap({
      daily: daily("2026-12", Array.from({ length: 14 }, () => 1)),
      by_weekday_hour: [
        { weekday: 6, hour: 13, visits: 68 },
        { weekday: 7, hour: 14, visits: 66 },
        { weekday: 1, hour: 9, visits: 10 },
        { weekday: 3, hour: 2, visits: 4 },
      ],
    });
    const saturday = map.rows[5]!;
    expect(saturday.cells[1]).toMatchObject({ average: 34, level: 4, label: "Sábado, mediodía: 34 visitas de media" });
    expect(map.rows[0]!.cells[0]).toMatchObject({ average: 5, level: 1 });
    expect(map.rows[2]!.cells[3]?.average).toBe(2); // madrugada del miércoles → noche
    expect(map.rows[0]!.cells[3]).toMatchObject({ average: 0, level: 0 });
    expect(map.summary).toBe("Más visitas: sábado y domingo a mediodía.");
  });

  it("si los picos son de franjas distintas, solo el mayor; sin visitas, sin frase", () => {
    const map = buildHeatmap({
      daily: daily("2026-12", Array.from({ length: 7 }, () => 1)),
      by_weekday_hour: [
        { weekday: 5, hour: 21, visits: 20 },
        { weekday: 6, hour: 13, visits: 19 },
      ],
    });
    expect(map.summary).toBe("Más visitas: viernes por la noche.");
    expect(buildHeatmap({ daily: daily("2026-12", [0]), by_weekday_hour: [] }).summary).toBeNull();
  });

  it("días de la semana que no están en el periodo: sin datos", () => {
    const map = buildHeatmap({ daily: daily("2026-12", [1]), by_weekday_hour: [] }); // 1-12-2026 = martes
    expect(map.rows[1]!.cells[0]?.average).toBe(0);
    expect(map.rows[0]!.cells[0]).toMatchObject({ average: null, level: 0, label: "Lunes, mañana: sin datos" });
  });
});

describe("textos de la página", () => {
  it("aviso del mes en curso", () => {
    expect(currentMonthNotice(stats())).toBe(
      "Mes en curso: datos del 1 al 11 de diciembre, hasta hoy a las 17:40. Lo comparamos con los mismos días de noviembre para que sea justo.",
    );
    expect(currentMonthNotice(stats({ is_current_month: false }))).toBeNull();
  });

  it("carta creada hace N días", () => {
    expect(createdAgoText("2026-12-09T10:00:00.000Z", "2026-12-11T16:40:00.000Z")).toBe("Carta creada hace 2 días");
    expect(createdAgoText("2026-12-10T22:00:00.000Z", "2026-12-11T16:40:00.000Z")).toBe("Carta creada ayer");
    expect(createdAgoText("2026-12-11T08:00:00.000Z", "2026-12-11T16:40:00.000Z")).toBe("Carta creada hoy");
  });

  it("selector de mes: del alta al mes en curso", () => {
    const nav = buildMonthNav(stats());
    expect(nav.months.map((m) => m.key)).toEqual(["2026-12", "2026-11", "2026-10", "2026-09"]);
    expect(nav).toMatchObject({ label: "Diciembre 2026", previous: "2026-11", next: null });
    const first = buildMonthNav({ ...stats(), month: "2026-09" });
    expect(first).toMatchObject({ previous: null, next: "2026-10" });
  });
});

describe("buildHomeVisits", () => {
  it("tarjeta de Inicio (dipJ4 y CsGdd)", () => {
    const home = buildHomeVisits(stats());
    expect(home).toMatchObject({
      total: "1.356",
      period: "Diciembre, hasta hoy",
      comparison: "vs. 1–11 de noviembre",
      comparisonShort: "vs. noviembre",
      currentName: "Diciembre",
      previousName: "Noviembre",
      otherLanguage: `52${NBSP}% la abre con el móvil en otro idioma`,
    });
    expect(home.change?.text).toBe(`+18${NBSP}%`);
    expect(home.current).toHaveLength(11);
    expect(home.previous).toHaveLength(11);
  });
});

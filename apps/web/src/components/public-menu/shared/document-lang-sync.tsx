"use client";

import type { AppLanguage } from "@cartela/shared/languages";
import { useEffect } from "react";

import { SITE_LANG } from "@/lib/public-menu/document-lang";

/**
 * Mantiene `<html lang>` en el idioma de la carta en las navegaciones de cliente y lo devuelve al
 * del sitio al salir (ver `lib/public-menu/document-lang.ts`). No pinta nada.
 */
export function DocumentLangSync({ lang }: { lang: AppLanguage }) {
  useEffect(() => {
    const html = document.documentElement;
    html.lang = lang;
    return () => {
      html.lang = SITE_LANG;
    };
  }, [lang]);
  return null;
}

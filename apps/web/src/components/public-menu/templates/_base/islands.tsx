"use client";

import dynamic from "next/dynamic";

/*
 * Única puerta de los componentes de servidor de la plantilla hacia sus islas (README.md, «Islas
 * y CSS»): cada isla con `dynamic()` e import LITERAL (sin `ssr: false`). Aquí no hay imports
 * estáticos de módulos locales ni de CSS: si los hubiera, entrarían en la carta de TODAS las
 * plantillas.
 */

export const BaseStyles = dynamic(() => import("./base-styles").then((m) => m.BaseStyles));

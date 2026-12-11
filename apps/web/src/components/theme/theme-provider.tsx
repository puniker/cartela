"use client";

import { ThemeProvider as NextThemesProvider } from "next-themes";
import type { ComponentProps } from "react";

/*
 * next-themes inyecta un <script> inline que pone la clase `dark` antes de pintar (sin flash).
 * En servidor se emite como JavaScript normal. Si React vuelve a renderizar el árbol en el
 * cliente (p. ej. al recuperarse de un error o en un not-found), el script nunca se ejecuta y
 * React 19 avisa en consola; marcándolo como bloque de datos en el cliente se evita el aviso.
 * En la hidratación no hay desajuste: next-themes ya pone `suppressHydrationWarning` en él.
 */
const scriptProps = { type: typeof window === "undefined" ? "text/javascript" : "text/plain" };

/** Proveedor de tema (next-themes). Va una sola vez en el root layout. */
export function ThemeProvider({ children, ...props }: ComponentProps<typeof NextThemesProvider>) {
  return (
    <NextThemesProvider scriptProps={scriptProps} {...props}>
      {children}
    </NextThemesProvider>
  );
}

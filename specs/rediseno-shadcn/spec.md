# Rediseño visual con shadcn/ui (claro y oscuro)

Estado: implementado, pendiente de QA. Responsable técnico: lead.

## Objetivo

Toda la UI (landing, legales, auth, onboarding, panel, invitación y carta pública `/c/[slug]`) pasa al estilo de shadcn/ui (https://ui.shadcn.com) con tema neutro y modo claro y oscuro. La funcionalidad es la misma que ahora: no cambia la base de datos, ni la lógica de Supabase, ni las server actions.

## Requisitos no negociables

- Contraste WCAG AA en los dos temas: texto 4.5:1, texto grande y componentes de UI 3:1.
- Zonas táctiles de al menos 44 px en móvil (por debajo de `md`). En escritorio se permite la densidad de shadcn (h-9).
- Foco visible: `focus-visible:ring-[3px] ring-ring` OPACO (no `/50` como en shadcn), para llegar a 3:1 o más (WCAG 1.4.11) en los dos temas.
- UI en castellano: también los `sr-only`, los `aria-label` y los textos de los componentes de shadcn ("Close" pasa a "Cerrar", "Toggle Sidebar" a "Mostrar u ocultar menú", etc.).
- Sin flash de tema al cargar (script de next-themes y `suppressHydrationWarning` en `<html>`).
- La carta pública carga en menos de 2 s en 4G: es un server component, solo lleva el JS cliente que ya tenía más un ThemeToggle ligero y no usa Radix.
- No hay cambios en `supabase/`, ni en las migraciones, ni en `src/lib/supabase/*`, ni en las server actions (solo se tocan sus imports si hace falta).

## Contratos (los fija la fase Base y las zonas no los cambian)

### Tema y tokens
- Hay un único fichero de tokens, `src/app/globals.css`. Tiene `:root` y `.dark` con las variables de shadcn (paleta neutral, OKLCH): `background`, `foreground`, `card`, `popover`, `primary`, `secondary`, `muted`, `accent`, `destructive`, `border`, `input`, `ring`, `chart-*` y `sidebar-*`. Además añade `success`, `success-foreground`, `warning` y `warning-foreground`. Su `@theme inline` expone `bg-success`, `text-warning-foreground`, etc.
- `@custom-variant dark (&:is(.dark *));`. Se usa `tw-animate-css`.
- La paleta por defecto de Tailwind sigue deshabilitada (`--color-*: initial`). Solo existen los tokens de shadcn, `white`, `black` y `transparent`. Si un color no existe, la clase no compila: así no se cuelan colores sueltos.
- Durante la migración se mantiene en `globals.css` un bloque `/* LEGACY */` con alias de los tokens antiguos (`ink`, `brand`, `line`, `canvas`...) apuntando a los nuevos. Se borra en la fase de limpieza. Las zonas NO usan ningún alias legacy en código nuevo.
- La escala tipográfica es la de Tailwind por defecto (la de shadcn). La fuente de la UI es Geist (`next/font/google`, `--font-geist-sans`) y la monoespaciada es Geist Mono. Lora sigue con `preload: false` y solo se usa en la variante "clásica" de la carta.
- `next-themes` con `attribute="class"`, `defaultTheme="system"`, `enableSystem` y `disableTransitionOnChange`. El ThemeProvider va en el root layout. `viewport.themeColor` cambia según `prefers-color-scheme`.

### Componentes
- `src/components/ui/*` contiene SOLO componentes de shadcn, generados con el CLI (`components.json`: style new-york, baseColor neutral, cssVariables, iconLibrary lucide, alias `@/components/ui` y `@/lib/utils`). Están ajustados así: altura táctil en móvil (`h-11 md:h-9` en button, input, select-trigger y native-select; `size-11 md:size-9` en los iconos) y textos en castellano.
- `cn` está en `@/lib/utils`. `src/components/ui/cn.ts` desaparece.
- Componentes compuestos del proyecto (no de shadcn):
  - `src/components/forms/fields.tsx`: `TextField`, `TextAreaField`, `SelectField` (nativo, con estilo de shadcn) y `CheckboxField`, con la misma API que antes, construidos sobre Label, Input, Textarea y Checkbox de shadcn.
  - `src/components/forms/submit-button.tsx`: usa `useFormStatus` y el Button de shadcn.
  - `src/components/common/confirm-dialog.tsx`: misma API que antes, sobre AlertDialog.
  - `src/components/common/copy-button.tsx`: sobre Button, con toast de sonner.
  - `src/components/common/status-alert.tsx`: la antigua `Alert` con `tone` (`error`, `success`, `info`, `warning`), sobre el Alert de shadcn. Mantiene `role="alert"` en los errores y `role="status"` en el resto.
- Icono de spinner: `Loader2Icon` de lucide con `animate-spin`, o el componente `spinner` de shadcn.
- Theme toggles en `src/components/theme/`:
  - `theme-provider.tsx`.
  - `theme-toggle.tsx`: un DropdownMenu con "Claro", "Oscuro" y "Sistema". Para la landing y el panel.
  - `theme-toggle-button.tsx`: un botón sin Radix que va rotando sistema, claro y oscuro, con `aria-label` en castellano. Para la carta pública, auth, invitación y onboarding. Las páginas legales comparten cabecera con la landing y usan `theme-toggle.tsx`.
- Toasts: `<Toaster />` de sonner una sola vez en el root layout. Se llama a `toast()` de `sonner`.
- Iconos de UI: `lucide-react`. Los de alérgenos (`src/components/allergens`) no se tocan.
- Formularios: se mantienen los server actions con `FormData` y `useActionState`. NO se introduce react-hook-form (sería añadir JS y cambiar lógica). Para maquetar se usan los primitivos de `field` y `label` de shadcn.

## Reparto de zonas (propiedad exclusiva de ficheros)

| Zona | Ficheros |
|---|---|
| Base | `package.json`, `components.json`, `src/app/globals.css`, `src/app/tokens.css` (se elimina), `src/app/layout.tsx`, `src/lib/utils.ts`, `src/components/ui/**`, `src/components/forms/**`, `src/components/common/**` y `src/components/theme/**`, más la migración mecánica de imports en todo `src/` |
| A Auth | `src/app/(auth)/**`, `src/app/auth/**`, `src/app/invitacion/**`, `src/components/team/accept-invitation-form.tsx`, `e2e/acceso.spec.ts` y `e2e/registro.spec.ts` |
| B Panel | `src/app/panel/idiomas/**`, `src/lib/languages/**`, `src/app/panel/layout.tsx`, `src/app/panel/page.tsx`, `src/app/panel/_components/**`, `src/app/panel/ajustes/**`, `src/app/panel/actions.ts` (solo imports), `src/components/settings/**` (salvo template-preview y template-picker) y `src/components/business/**` |
| C Editor | `src/app/panel/carta/**` y `src/components/menu-editor/**` |
| D QR y equipo | `src/app/panel/qr/**`, `src/app/panel/equipo/**`, `src/components/qr/**` y `src/components/team/**` (salvo accept-invitation-form) |
| E Marketing | `src/app/page.tsx`, `src/app/(legal)/**`, `src/app/onboarding/**`, `src/components/marketing/**` y `e2e/landing.spec.ts` |
| F Carta pública | `src/components/flags/**`, `src/lib/i18n/**`, `src/proxy.ts` (solo idioma), `src/app/c/**`, `src/components/public-menu/**`, `src/components/allergens/**`, `src/lib/menu-colors.ts` (+ test), `src/lib/public-menu/**`, `design/reference/menu-colors.ts`, `src/components/settings/template-preview.tsx`, `src/components/settings/template-picker.tsx` y `e2e/carta-publica.spec.ts` |

Reglas de convivencia en paralelo:
- Nadie toca ficheros de otra zona ni de Base. Si hace falta un cambio fuera de tu zona, lo apuntas en el informe.
- No se añaden dependencias. Si falta un componente de shadcn, se puede añadir con `pnpm dlx shadcn@latest add <x>` solo si el fichero no existe (nunca `--overwrite`), y se informa.
- Las zonas no ejecutan `pnpm build` ni `pnpm test:e2e` (los lanza QA al final). Sí ejecutan `pnpm typecheck`, `pnpm lint` y `pnpm test`.
- Para ver la página se usa el servidor de desarrollo del usuario en http://localhost:3000, que nunca se para ni se reinicia.

## Carta pública: 3 variantes de shadcn

- `clasica`: cards con borde, títulos de categoría en Lora y un acento cálido mínimo.
- `moderna`: cards con fondo `muted` o `card` y `rounded-xl`, con el chip de categoría activo en el color del negocio.
- `minimal`: lista sin cards, con separadores de borde CSS (sin el `Separator` de Radix, para no añadir JS) y tipografía Geist.
- Color del negocio: `deriveMenuColors` devuelve también valores para el tema oscuro. Se aplica como variables CSS (`--menu-primary`, `--menu-on-primary`, `--menu-primary-text`...) con su versión `.dark`. Si el color no llega a AA sobre el fondo del tema, se ajusta su luminosidad o, si aun así no llega, se usa `foreground`. Los tests unitarios cubren los dos temas.
- Por defecto sigue el tema del sistema. El ThemeToggle ligero va en la cabecera de la carta.

## Criterios de aceptación

1. `pnpm build`, `pnpm lint`, `pnpm typecheck`, `pnpm test` y `pnpm test:e2e` en verde.
2. Todas las pantallas se ven correctamente en claro y en oscuro, en 390 px y en 1280 px.
3. Al recargar con el tema oscuro guardado no hay flash de tema claro.
4. El ThemeToggle aparece en la landing, en el panel y en la carta pública.
5. No queda ningún resto del sistema antiguo: ni alias legacy, ni `tokens.css`, ni `cn.ts`, ni colores hex sueltos en `src/` (salvo el algoritmo de color de la carta y sus muestras, los SVG de alérgenos y banderas, el QR imprimible, el email HTML, `themeColor` y los iconos de la app `icon.svg`/`favicon`), ni componentes huérfanos.
6. Contraste AA verificado en los dos temas (tokens y color del negocio).
7. La funcionalidad no cambia: los e2e y los flujos manuales de alta, carta, QR y equipo siguen funcionando.
8. `CLAUDE.md` y `design/` están actualizados.

---

# Funcionalidad añadida: idiomas activos de la carta

Lo que ya existía antes de este cambio:
- La columna `businesses.enabled_languages`, con CHECK de `es` y de `default_language ∈ enabled`.
- El UPDATE solo para el dueño.
- La redirección 307 de un idioma inactivo al idioma por defecto (`decideMenuLanguage`).
- La sección "Idiomas de la carta" en Ajustes.

## Cambios
- **BD (backend):** el default pasa a `{es,en}`, con backfill de los negocios existentes. `get_public_menu` filtra las `translations` y deja solo los idiomas activos. Desactivar un idioma no borra sus traducciones. Hay un test SQL nuevo, `supabase/tests/idiomas_activos.test.sql`. La migración queda VERSIONADA PERO SIN APLICAR al remoto hasta que el usuario lo confirme.
- **Panel `/panel/idiomas` (zona B):**
  - Solo para el dueño, igual que Ajustes y Equipo. El personal no ve el enlace y, si entra por la URL, se le redirige a `/panel`.
  - Muestra los 8 idiomas con su bandera, su nombre en su propio idioma y un Switch de shadcn. El castellano aparece siempre activo, deshabilitado y marcado como "Idioma principal".
  - Debajo, el selector del idioma por defecto (`default_language`), que ya existía.
  - Cobertura de cada idioma activo: "X de Y platos" y "X de Y categorías" con la traducción completa. Para calcularla se usa `src/lib/languages/coverage.ts`, una función pura con su test: una traducción está completa cuando tiene el nombre, y la descripción si la hay en castellano.
  - Se guarda con la server action que ya existe (`src/lib/settings/actions.ts`, que llama a `revalidateMenu`) y un toast de sonner.
  - La sección de idiomas sale de Ajustes, que queda con un enlace a la página nueva.
- **Editor (zona C):** las pestañas de idioma muestran solo los idiomas activos (comprobar que ya lo hacen).
- **Carta pública (zona F):**
  - Arriba va una fila de banderas de los idiomas activos. Son enlaces `<a hreflang>` cuyo nombre accesible contiene el texto visible (código visible más nombre en `sr-only`, por WCAG 2.5.3), `aria-current` en el idioma actual y 44 px como mínimo. Sustituye al `<details>`. Si solo hay un idioma, la fila no aparece.
  - Banderas en SVG inline, en un server component (`src/components/flags/`, que es de la zona F): `es` España, `en` Reino Unido, `fr` Francia, `de` Alemania, `it` Italia, `eu` Ikurriña, `ca` Senyera y `gl` Galicia, simplificadas y ligeras. El panel (zona B) las importa y no las modifica.
- **Fallback de idioma:** si el idioma de la cookie o del navegador no está activo, se usa `default_language`, que por defecto es `es` y siempre está activo. Si `default_language` no está activo, se usa `es`. Se mantiene `default_language` porque es funcionalidad existente; hay tests unitarios en `resolve-language.test.ts`/`routing.test.ts`.

---

# Decisiones tomadas durante la implementación

- **Formularios sin react-hook-form.** Se mantienen server actions + `FormData` + `useActionState`; los campos son `components/forms/*` sobre los primitivos de shadcn.
- **La invitación de equipo va en un Dialog** de shadcn, así que necesita JS.
- **El selector de local del sidebar necesita JS** (DropdownMenu de Radix).
- **Las páginas de edición de plato y de categoría se mantienen como rutas** (no pasan a Sheet ni Dialog).
- **"Copiar enlace" de una invitación pendiente** solo aparece después de "Reenviar": el token se genera de nuevo al reenviar y el anterior no se guarda en claro.
- **Backfill de idiomas:** la migración solo cambia a `{es,en}` los negocios que seguían con los 8 idiomas por defecto; los que ya habían elegido sus idiomas no se tocan.
- **Se mantiene `default_language`** como paso intermedio del fallback (cookie o navegador → `default_language` → `es`).
- **El botón de Google** usa la G monocroma (`currentColor`), sin los colores de marca, para no meter hex sueltos y verse bien en los dos temas.

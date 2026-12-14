# Landing (`/`) — estructura y contenido

Versión 4 (12-12-2026): landing del rediseño Cartela v4, implementada. Sustituye a la versión 2 (shadcn neutral, claro y oscuro, con `ThemeToggle`), derogada.

- **Diseño (manda):** `design/rediseno/export/03-landing-y-legal/` (Pencil, página «03 · Landing y legal»: `Q8YWqT` escritorio, `jTiFT` móvil, `Rc2og` plantilla legal). Medidas en su `screens.html`. Imágenes: [`rediseno/assets-web.md`](rediseno/assets-web.md).
- **Implementación (fuente de verdad de los textos):** `src/app/page.tsx` y `src/components/marketing/*`. Este documento resume estructura y reglas; si un texto cambia, se cambia en el componente.
- Tokens, tipografías y componentes: [`sistema-visual.md`](sistema-visual.md).

## Reglas de contenido

- Público: dueños y encargados de bares y restaurantes independientes, a menudo desde el móvil entre servicios. Objetivo: que se registren (`/registro`); secundario: que entre quien ya tiene cuenta (`/login`).
- **Todo es gratis.** No se anuncian precios, planes ni «Pro». Lo que aún no existe solo aparece con «Próximamente» (`ComingSoonBadge`).
- Nunca prometer ni mencionar como función: tickets, facturas, cobros, pagos, pedidos ni reservas. La sección del TPV deja claro que la caja y la comanda siguen en el TPV del local.
- Tuteo, frases cortas, vocabulario de barra.
- `PRODUCT_NAME` = «Cartela» (provisional).

## Rendimiento y técnica

- Página estática. Solo tema claro: no hay selector de tema.
- Imágenes WebP de `public/images/rediseno/` (foto de la terraza y maquetas de móvil de Mantel, Noche y Mañana) con `next/image`.
- JS de cliente solo en el menú móvil (`mobile-menu.tsx`) y en las pestañas de idioma del plato de muestra (`sample-dish-tabs.tsx`). Las preguntas frecuentes usan `<details>`/`<summary>` (sin JS).
- Enlaces de la landing en `components/marketing/links.ts`. «Ver una carta de ejemplo» lleva a `/#plantillas` mientras no exista una carta pública de demostración.

## Metadatos

- `<title>`: «Cartela — Tu carta digital en el móvil de cada cliente y en su idioma» (absoluto, sin la plantilla del layout).
- `description`: «Crea gratis la carta digital de tu bar o restaurante. Tus clientes escanean el QR y la leen en su idioma, con los 14 alérgenos claros. Cámbiala desde el móvil al momento.»
- Open Graph `website`, `es_ES`, canónica `/`.

## Secciones (en orden)

| # | Sección (`id`) | Contenido |
|---|---|---|
| 0 | Cabecera (`site-header.tsx`) | «Saltar al contenido», logotipo (enlace a `/`), enlaces de sección (Cómo funciona, Plantillas, Idiomas y alérgenos, Preguntas) desde escritorio, «Entrar» → `/login` y «Crear mi carta gratis» → `/registro`. En móvil, menú lateral con las secciones y el CTA. |
| 1 | Hero | Etiqueta «8 idiomas · 14 alérgenos · sin apps». H1 «Tu carta, en el móvil de cada cliente y en su idioma.» Subtítulo sobre el QR y quitar platos agotados desde la barra. Botones «Crear mi carta gratis» (primario, `lg`) y «Ver una carta de ejemplo» (secundario). Garantías: Gratis · Sin instalar nada · Lista en 10 minutos. Visual (desde 1024 px a la derecha; en móvil debajo): foto de la terraza con el móvil de la carta Mantel y el aviso flotante «Agotado» maquetado con componentes. |
| 2 | Cómo funciona (`como-funciona`) | «De la libreta al QR en una tarde». Tres pasos: Escribe tu carta · Tradúcela · Pon el QR en las mesas (el último con acento amarillo). |
| 3 | Idiomas (`idiomas`) | «Un plato, ocho idiomas». El mismo plato de muestra (bacalao al pil-pil, 18,50 €) en ES, EN, FR y EU con pestañas, con su alérgeno traducido. Si un plato no está traducido se ve en castellano. |
| 4 | Alérgenos | Bloque oscuro (`bg-foreground`): «Los 14 de la UE, con icono y texto. Siempre.» y la rejilla de los 14 con sus iconos. Los alérgenos vienen traducidos y revisados; nadie los traduce a mano ni con una máquina. |
| 5 | Convive con tu TPV | «Solo la carta. Lo demás, como siempre.» Lista de lo que hace (carta por QR en 8 idiomas, agotados al momento, carteles del QR) y, en gris con icono de «menos», lo que no hace: «La caja y la comanda: siguen en tu TPV, sin cambios». |
| 6 | Plantillas (`plantillas`) | «Una carta que se parece a tu local». Tres móviles (Mantel para restaurantes y casas de comidas, Noche para coctelerías y bares de copas, Mañana para cafeterías, brunch y zumerías). Tres columnas desde 1024 px; por debajo, carrusel horizontal enfocable. |
| 7 | Gratis | **«Todo esto, gratis»** — «Sin letra pequeña y sin instalar nada. Creas la cuenta y empiezas.» Ocho tarjetas: Carta sin límite, 8 idiomas, 14 alérgenos, Agotados al momento, 3 plantillas y tu color, QR personalizable, Carteles para imprimir y **Visitas a tu carta con «Próximamente»**. Nota: «Más plantillas, próximamente.» |
| 8 | Preguntas (`preguntas`) | «Lo que nos preguntan en la barra». Cinco preguntas en acordeón nativo (la primera abierta): instalar algo, quién traduce, reimprimir el QR al cambiar precios, usarlo desde el móvil en servicio y si funciona con el TPV. **Redactadas por el equipo, pendientes de revisión.** |
| 9 | Llamada final | Banda `primary`: «Esta tarde puedes tener tu carta en el móvil de tus clientes.» (móvil: «…tu carta lista.»), «Gratis y sin instalar nada.» y botón amarillo (`accent`) «Crear mi carta gratis». |
| 10 | Pie (`site-footer.tsx`) | Logotipo y frase de producto; columnas Producto (Cómo funciona, Plantillas, Ver carta de ejemplo), Legal (Aviso legal, Privacidad, Cookies) y Ayuda (Preguntas y email de contacto si existe). En móvil, solo logotipo y enlaces legales. |

Las páginas legales (`app/(legal)/`) usan la plantilla «Legal» del diseño (`Rc2og`) con la misma cabecera y pie.

## Pendiente

- Revisión de las preguntas frecuentes (§8).
- Carta pública de demostración para «Ver una carta de ejemplo».
- Email de contacto en el pie (depende de los datos del titular en `legal.ts`).

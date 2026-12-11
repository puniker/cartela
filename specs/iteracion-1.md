# Especificación — CMS/SaaS para hostelería (iteración 1: plan gratuito)

Documento para implementar con Claude Code. Idioma del producto y del panel: castellano.

## 0. Decisiones tomadas (sesión 2026-11-12)

- **Supabase:** proyecto nuevo `cms-hosteleria` en la organización Puniker, en una región de la UE (eu-west-3 París o eu-central-1 Fráncfort). Ningún proyecto existente se reutiliza.
- **Frontend:** Next.js (App Router) + TypeScript + Tailwind, con `@supabase/ssr` para la sesión con cookies httpOnly. Despliegue previsto en Vercel (región UE).
- **Carta pública:** `/c/[slug]` en esta iteración. Los subdominios quedan para más adelante.
- **Repositorio:** git inicializado. No se hacen commits, push ni despliegues sin confirmación explícita del usuario.

## 1. Visión

Plataforma web para bares y restaurantes independientes de España, con foco en zonas turísticas, donde el dueño gestiona su carta digital multilingüe y el cliente la consulta escaneando un QR desde su móvil, sin instalar ninguna app.

Propuesta: el turista lee la carta en su idioma; el local la mantiene en castellano en minutos.

### Restricción fundamental

- El producto nunca genera tickets ni facturas. Convive con el TPV existente del local, que ya cumple TicketBAI / Verifactu.
- No hay cobros, ni pago en la carta, ni nada que tenga que ver con facturación.

## 2. Stack

- Base de datos y autenticación: Supabase (Postgres + Supabase Auth + Storage para logos e imágenes). El MCP de Supabase está conectado: úsalo para crear el esquema, las migraciones y las políticas.
- Row Level Security activada en todas las tablas: cada negocio solo ve y edita sus propios datos (multi-tenant).
- Frontend: Next.js con App Router + TypeScript + Tailwind (ver sección 0), respetando el estilo de la sección 3.
- Servidores y datos en la UE (región de Supabase en la UE).

## 3. Estilo visual

Definido con el experto en UI/UX:

- Limpio y moderno, sin recargar.
- Tipografía muy legible y tamaños generosos.
- Contraste alto (como mínimo WCAG AA).
- Pensado primero para móvil y tablet en un bar: botones grandes, uso con una mano, buena lectura con luz variable.
- La carta pública tiene que cargar rápido con 4G (objetivo < 2 s).

## 4. Rutas

| Ruta | Acceso | Descripción |
|---|---|---|
| `/` | Pública | Landing page |
| `/login` | Pública | Inicio de sesión |
| `/registro` | Pública | Alta de cuenta |
| `/onboarding` | Autenticada | Configuración inicial del negocio |
| `/panel` | Autenticada | Panel del negocio (carta, QR, ajustes) |
| `/panel/carta` | Autenticada | Editor de la carta |
| `/panel/qr` | Autenticada | QR del local: ver, descargar e imprimir |
| `/panel/equipo` | Autenticada (dueño) | Gestión del personal |
| `/c/[slug]` | Pública | Carta pública del local |

### 4.1 Landing page (`/`)

- Atractiva y clara. Explica qué hace la plataforma y por qué le sirve a un bar independiente:
  - Carta en varios idiomas para turistas, sin imprimir cartas nuevas.
  - Alérgenos claros y correctos.
  - Cambios al momento ("se ha acabado").
  - Funciona con cualquier TPV, sin cambiar de caja ni de facturación.
  - Alta en pocos minutos y gratis.
- Llamadas a la acción a registro y login.
- Responsive y con el estilo de la sección 3.

### 4.2 Autenticación (Supabase Auth)

- Email + contraseña y Google OAuth, ambos gestionados por Supabase Auth.
- Verificación de email, recuperación de contraseña y sesión segura (cookies httpOnly / helpers SSR de Supabase).
- Rutas del panel protegidas con middleware.
- Tras el login: si el usuario no tiene ningún negocio configurado, redirigir a `/onboarding`; si ya lo tiene, a `/panel`.

### 4.3 Onboarding (`/onboarding`)

Solo estos campos por ahora:

- Nombre del local (obligatorio). A partir de él se genera un slug único y editable.
- Logo (opcional, subido a Supabase Storage).
- Ubicación (opcional, texto libre o dirección).

Al guardar:

- Se crea el negocio y el usuario queda como dueño.
- Se genera automáticamente el QR único (ver sección 6).
- Se redirige a `/panel`.

## 5. Funcionalidades del plan gratuito

### 5.1 Carta digital multilingüe

- El dueño (o el personal con permiso) crea y edita la carta:
  - Categorías ordenables.
  - Platos con nombre, descripción, precio, foto opcional y orden.
  - Activar o desactivar un plato al momento.
- Multiidioma: castellano (idioma base), euskera, catalán, gallego, inglés, francés, alemán e italiano.
  - Cada texto traducible tiene un valor por idioma; el castellano es obligatorio.
  - El dueño puede editar cada traducción a mano. (La traducción automática se puede dejar preparada como mejora posterior; si se implementa, el dueño siempre la revisa.)
- Carta pública: el cliente elige el idioma (por defecto, el de su navegador si está disponible; si no, castellano) y navega por categorías.

### 5.2 Alérgenos

- Los 14 alérgenos obligatorios de la UE como lista fija en el sistema (icono + texto).
- Por cada plato, el dueño marca qué alérgenos contiene.
- Los textos de los alérgenos son fijos y vienen ya traducidos a todos los idiomas en la base de datos o en el código. Nunca se traducen automáticamente ni los edita el usuario.

### 5.3 Usuarios: dueño y personal

- Autenticación segura para el dueño y para su personal.
- Roles iniciales:
  - Dueño: todo (datos del local, carta, QR, equipo).
  - Personal: editar la carta y la disponibilidad de los platos; no gestiona el equipo ni los datos del local.
- El dueño invita al personal por email desde `/panel/equipo` y puede revocarle el acceso.
- Los permisos se aplican también con RLS, no solo en el frontend.

### 5.4 Plantillas de carta

- 2 o 3 plantillas sobrias incluidas en el plan gratuito, seleccionables desde el panel.
- Se aplican el logo del local y un color principal.
- El resto de plantillas y estilos quedan reservados para el plan de pago (por ahora basta con modelar el concepto de plantilla premium y mostrarlas bloqueadas).

### 5.5 Fuera del plan gratuito

- Sin pedidos en mesa y sin reservas en esta iteración ni en el plan gratuito. No hay que implementarlos ahora, aunque conviene que el modelo de datos no lo impida en el futuro.

## 6. Código QR

- Tras completar el onboarding se genera automáticamente un QR único por negocio que apunta a la URL pública de la carta (`/c/[slug]`).
- En `/panel/qr`:
  - Vista previa.
  - Descarga en PNG y SVG (alta resolución, para imprimir).
  - Versión imprimible (por ejemplo una hoja A4/A5 o PDF con el QR, el nombre y el logo del local y un texto del tipo "Carta / Menu / Karta").
- Si cambia el slug, el QR se regenera (o se mantiene una redirección desde la URL antigua).

## 7. Modelo de datos orientativo (Supabase)

- `businesses`: id, name, slug (único), logo_url, location, template_id, primary_color, created_at.
- `business_members`: business_id, user_id, role (owner | staff).
- `categories`: id, business_id, position, translations (jsonb por idioma).
- `dishes`: id, business_id, category_id, position, price, image_url, is_available, translations (jsonb: nombre y descripción por idioma).
- `allergens`: 14 filas fijas, con code, icon y texts por idioma (solo lectura).
- `dish_allergens`: dish_id, allergen_code.
- `templates`: id, name, is_premium.
- Políticas RLS: lectura pública solo de la carta publicada de cada negocio; escritura solo para los miembros del negocio según su rol.

## 8. Requisitos transversales

- Multi-tenant con datos aislados por negocio.
- RGPD: aviso legal, política de privacidad y cookies básicas.
- Accesibilidad: contraste alto y texto legible en todas las plantillas.
- Carta pública sin app y compatible con cualquier navegador móvil.

## 9. Fuera de alcance (esta iteración)

- Tickets, facturas, TPV propio y cualquier integración con TicketBAI o Verifactu.
- Pago dentro de la carta.
- Pedidos en mesa, pantalla de barra y reservas (plan de pago, más adelante).
- Integración con TPV, reseñas y ficha de Google, WhatsApp (plan superior, más adelante).
- Importación de la carta con IA, menú del día y carta en PDF (siguientes iteraciones).
- Delivery, empleados y fichaje, inventario y mercados fuera de España.

## 10. Criterios de aceptación

1. Un usuario nuevo se registra con email o con Google, completa el onboarding con nombre, logo y ubicación opcionales, y llega al panel.
2. Al terminar el onboarding existe un QR descargable e imprimible que abre la carta pública.
3. El dueño crea categorías y platos, marca alérgenos, edita las traducciones y activa o desactiva platos; los cambios se ven al momento en la carta pública.
4. La carta pública muestra los alérgenos con sus textos fijos en el idioma elegido.
5. El dueño invita a un miembro del personal, que puede editar la carta pero no el equipo ni los datos del local.
6. Un usuario de un negocio no puede leer ni modificar los datos de otro (verificado con RLS).
7. En ningún punto del producto se genera un ticket, una factura ni un cobro.

import type { FastifyDynamicSwaggerOptions, SwaggerTransform, SwaggerTransformObject } from "@fastify/swagger";
import { createJsonSchemaTransform, createJsonSchemaTransformObject } from "fastify-type-provider-zod";

/** Agrupación de las rutas en la documentación. */
export const TAGS = {
  system: "Sistema",
  files: "Ficheros",
  auth: "Autenticación",
  catalog: "Catálogo",
  businesses: "Locales",
  menu: "Carta (panel)",
  uploads: "Subidas",
  publicMenu: "Carta pública",
  qr: "QR",
  visits: "Visitas",
} as const;

const TAG_DESCRIPTIONS: Record<keyof typeof TAGS, string> = {
  system: "Estado de la API (healthcheck de Docker).",
  files: "Imágenes públicas (logos y fotos de platos).",
  auth: "Registro (abre sesión), verificación de email opcional, login, restablecer contraseña, Google y sesión.",
  catalog: "Catálogos fijos: plantillas y los 14 alérgenos de la UE.",
  businesses: "Alta y ajustes del local (slug, plantilla, color, idiomas, logo) y reinicio diario de agotados.",
  menu: "Categorías y platos del local (dueño y personal): alta, edición, disponibilidad, duplicar, fotos y orden.",
  uploads: "Subida de imágenes en dos pasos: ticket con sesión y `PUT` directo con el ticket.",
  publicMenu: "Carta que ve el cliente al escanear el QR.",
  qr: "Diseño del QR del local (colores, estilos, título e icono): dueño y personal.",
  visits:
    "Aperturas de la carta pública (sin cookies ni datos personales: solo fecha y hora de Madrid, idioma del móvil y origen QR/enlace) y sus cifras agregadas por mes para el panel.",
};

/** `security` de cada tipo de ruta (requisitos en AND dentro de cada objeto). */
export const SECURITY = {
  /** Sin credenciales: `/health`, `/files/*` y `PUT /v1/uploads/{ticket}`. */
  public: [],
  /** Solo el servidor de Next (clave interna). */
  internal: [{ internalKey: [] }],
  /** Clave interna y sesión del usuario. */
  session: [{ internalKey: [], bearerAuth: [] }],
} as const;

const API_DESCRIPTION = `API de Cartela: cartas digitales multilingües para bares y restaurantes.

**Modelo de acceso**

- **Servidor a servidor.** Toda ruta \`/v1/*\` exige la cabecera \`X-Internal-Key\` (secreto compartido con el servidor de Next.js). El navegador nunca llama a la API directamente, salvo en los dos casos públicos de abajo.
- **Sesión.** Las rutas del panel llevan además \`Authorization: Bearer <token>\`: token opaco que devuelven registro, login, verificación de email, restablecer contraseña y el callback de Google. Next lo guarda en la cookie httpOnly \`cartela_sesion\`.
- **Cuentas.** El registro abre sesión en el acto y verificar el email es opcional (ni login, ni \`/v1/me\`, ni crear un local lo exigen). Los emails (verificación y recuperación) se envían en segundo plano. Google solo se vincula a una cuenta existente con el email verificado; si no lo está, \`409 account_exists_unverified\` y hay que entrar con la contraseña o recuperarla.
- **Permisos por local.** En las rutas con \`{businessId}\`: si el usuario no es miembro responde \`404 not_member\` (no se revela si el local existe); el personal no puede tocar los datos del local (\`403 not_owner\`).
- **Subida con ticket.** \`POST /v1/businesses/{businessId}/uploads\` devuelve una \`upload_url\` con un ticket de un solo uso; el navegador hace \`PUT\` con los bytes a esa URL (sin clave interna ni sesión; CORS solo para los orígenes de la web). Después se guarda la \`path\` con \`PUT …/logo\` o \`PUT …/dishes/{dishId}/image\`.
- **Ficheros públicos.** \`GET /files/{key}\` sirve las imágenes sin credenciales y con caché inmutable.

**Errores**: \`{ "error": { "code", "message", "field_errors"? } }\`. La web traduce siempre por \`code\`; cada ruta documenta sus códigos posibles.`;

/** Definición base del documento OpenAPI (las rutas las añade `@fastify/swagger`). */
export const OPENAPI_DEFINITION: NonNullable<FastifyDynamicSwaggerOptions["openapi"]> = {
  openapi: "3.1.0",
  info: { title: "Cartela API", version: "1", description: API_DESCRIPTION },
  tags: (Object.keys(TAGS) as Array<keyof typeof TAGS>).map((key) => ({
    name: TAGS[key],
    description: TAG_DESCRIPTIONS[key],
  })),
  components: {
    securitySchemes: {
      bearerAuth: {
        type: "http",
        scheme: "bearer",
        description: "Token opaco de sesión (no es un JWT).",
      },
      internalKey: {
        type: "apiKey",
        in: "header",
        name: "X-Internal-Key",
        description: "Secreto compartido entre el servidor de Next.js y la API (`API_INTERNAL_SECRET`).",
      },
    },
  },
};

/** Ruta → OpenAPI desde los esquemas zod (las rutas de la UI llevan `hide: true`). */
export const transformRoute = createJsonSchemaTransform({ skipList: [] });

const SCHEMA_REF = /"#\/components\/schemas\/([^"]+)"/g;

/**
 * Componentes desde los esquemas zod con `id`, quitando los que ninguna ruta usa: el
 * provider genera una copia `…Input` de cada uno aunque solo se use como respuesta.
 */
const transformComponents = createJsonSchemaTransformObject({});

export const transformDocument: SwaggerTransformObject = (input) => {
  const document = transformComponents(input) as { paths?: unknown; components?: { schemas?: Record<string, unknown> } };
  const schemas = document.components?.schemas;
  if (!schemas) return document as ReturnType<SwaggerTransformObject>;

  const used = new Set<string>();
  const pending = [JSON.stringify(document.paths ?? {})];
  while (pending.length > 0) {
    for (const [, name] of (pending.pop() ?? "").matchAll(SCHEMA_REF)) {
      if (name && !used.has(name) && name in schemas) {
        used.add(name);
        pending.push(JSON.stringify(schemas[name]));
      }
    }
  }

  return {
    ...document,
    components: {
      ...document.components,
      schemas: Object.fromEntries(Object.entries(schemas).filter(([name]) => used.has(name))),
    },
  } as ReturnType<SwaggerTransformObject>;
};

type RouteDocOverride = {
  /** URL documentada (p. ej. `/files/{key}` en vez del comodín de Fastify). */
  url?: string;
  /** Partes del esquema en JSON Schema que no salen de zod (cuerpos binarios, comodines). */
  schema?: Record<string, unknown>;
  /** Respuestas en JSON Schema / OpenAPI que se suman (o sustituyen) a las generadas. */
  response?: Record<string, unknown>;
};

/**
 * `config.swaggerTransform` para rutas que no se pueden describir solo con zod sin cambiar
 * su validación (cuerpo binario de la subida, comodín de `/files/*`).
 */
export function documentRoute(override: RouteDocOverride): SwaggerTransform {
  return (input) => {
    const result = transformRoute(input);
    const schema = (result.schema ?? {}) as Record<string, unknown>;
    const response = { ...(schema.response as Record<string, unknown> | undefined), ...override.response };
    return {
      url: override.url ?? result.url,
      schema: { ...schema, ...override.schema, response },
    };
  };
}

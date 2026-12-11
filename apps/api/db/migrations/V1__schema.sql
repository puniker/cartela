-- =============================================================================
-- V1 · Esquema inicial (plan specs/backend-propio/plan.md §3)
--
-- Convenciones:
-- - IDs TEXT (UUID v4 en minúsculas) y fechas TEXT ISO-8601 UTC con milisegundos:
--   los pone la aplicación (puertos IdGenerator y Clock), no hay defaults de tiempo.
-- - Booleanos INTEGER 0/1. JSON en TEXT con json_valid().
-- - Emails y slugs en minúsculas (CHECK con COLLATE BINARY, porque la columna es
--   NOCASE y la comparación heredaría su colación), comparados con COLLATE NOCASE.
-- - `business_id` es la clave de tenant de todas las tablas de negocio. Las FK
--   compuestas (id, business_id) impiden colgar datos de otro negocio.
-- - Los CHECK son defensa en profundidad (SQLite no tiene REGEXP): la validación
--   exacta vive en @cartela/shared y en el dominio de la API.
-- - Los PRAGMA (foreign_keys, WAL, busy_timeout, synchronous) los fija la API al
--   abrir la conexión: WAL no se puede activar dentro de la transacción de Flyway.
-- - Tablas STRICT: SQLite rechaza valores de otro tipo.
-- =============================================================================

-- -----------------------------------------------------------------------------
-- Usuarios y autenticación
-- -----------------------------------------------------------------------------
CREATE TABLE users (
  id                TEXT NOT NULL PRIMARY KEY,
  email             TEXT NOT NULL COLLATE NOCASE,
  email_verified_at TEXT,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,

  CONSTRAINT users_email_key UNIQUE (email),
  CONSTRAINT users_email_format CHECK (
    email = lower(email) COLLATE BINARY
    AND length(email) BETWEEN 3 AND 254
    AND email LIKE '%_@_%._%'
    AND instr(email, ' ') = 0
  )
) STRICT;

CREATE TABLE user_authorities (
  id               TEXT NOT NULL PRIMARY KEY,
  user_id          TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  provider         TEXT NOT NULL,
  -- google: el `sub` del id_token; password: el id del usuario.
  provider_subject TEXT NOT NULL,
  password_hash    TEXT,
  created_at       TEXT NOT NULL,
  last_used_at     TEXT,

  CONSTRAINT user_authorities_provider_check CHECK (provider IN ('password', 'google')),
  CONSTRAINT user_authorities_provider_subject_key UNIQUE (provider, provider_subject),
  CONSTRAINT user_authorities_user_provider_key UNIQUE (user_id, provider),
  CONSTRAINT user_authorities_password_hash_check CHECK ((provider = 'password') = (password_hash IS NOT NULL)),
  CONSTRAINT user_authorities_password_subject_check CHECK (provider <> 'password' OR provider_subject = user_id)
) STRICT;

CREATE TABLE sessions (
  id           TEXT NOT NULL PRIMARY KEY,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  -- SHA-256 en hexadecimal del token opaco (el token en claro nunca se guarda).
  token_hash   TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  last_seen_at TEXT NOT NULL,
  user_agent   TEXT,
  ip           TEXT,

  CONSTRAINT sessions_token_hash_key UNIQUE (token_hash),
  CONSTRAINT sessions_token_hash_format CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT sessions_user_agent_length CHECK (user_agent IS NULL OR length(user_agent) <= 512),
  CONSTRAINT sessions_ip_length CHECK (ip IS NULL OR length(ip) <= 64)
) STRICT;

CREATE INDEX sessions_user_id_idx ON sessions (user_id);
CREATE INDEX sessions_expires_at_idx ON sessions (expires_at);

CREATE TABLE auth_tokens (
  id         TEXT NOT NULL PRIMARY KEY,
  user_id    TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  purpose    TEXT NOT NULL,
  token_hash TEXT NOT NULL,
  next_path  TEXT,
  created_at TEXT NOT NULL,
  expires_at TEXT NOT NULL,
  used_at    TEXT,

  CONSTRAINT auth_tokens_purpose_check CHECK (purpose IN ('email_verification', 'password_reset')),
  CONSTRAINT auth_tokens_token_hash_key UNIQUE (token_hash),
  CONSTRAINT auth_tokens_token_hash_format CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT auth_tokens_next_path_check CHECK (
    next_path IS NULL OR (next_path LIKE '/%' AND next_path NOT LIKE '//%' AND length(next_path) <= 512)
  )
) STRICT;

CREATE INDEX auth_tokens_user_id_purpose_idx ON auth_tokens (user_id, purpose);

CREATE TABLE oauth_states (
  state_hash    TEXT NOT NULL PRIMARY KEY,
  provider      TEXT NOT NULL,
  code_verifier TEXT NOT NULL,
  nonce         TEXT NOT NULL,
  next_path     TEXT,
  created_at    TEXT NOT NULL,
  expires_at    TEXT NOT NULL,

  CONSTRAINT oauth_states_provider_check CHECK (provider IN ('google')),
  CONSTRAINT oauth_states_state_hash_format CHECK (length(state_hash) = 64 AND state_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT oauth_states_next_path_check CHECK (
    next_path IS NULL OR (next_path LIKE '/%' AND next_path NOT LIKE '//%' AND length(next_path) <= 512)
  )
) STRICT;

CREATE INDEX oauth_states_expires_at_idx ON oauth_states (expires_at);

-- -----------------------------------------------------------------------------
-- Catálogos (solo lectura; seed en V2)
-- -----------------------------------------------------------------------------
CREATE TABLE templates (
  id          TEXT NOT NULL PRIMARY KEY,
  name        TEXT NOT NULL,
  description TEXT,
  is_premium  INTEGER NOT NULL DEFAULT 0,
  position    INTEGER NOT NULL DEFAULT 0,

  CONSTRAINT templates_is_premium_bool CHECK (is_premium IN (0, 1))
) STRICT;

CREATE TABLE allergens (
  code     TEXT NOT NULL PRIMARY KEY,
  icon     TEXT NOT NULL,
  position INTEGER NOT NULL,
  texts    TEXT NOT NULL,

  CONSTRAINT allergens_texts_all_languages CHECK (
    json_valid(texts)
    AND json_type(texts) = 'object'
    AND json_type(texts, '$.es') = 'text'
    AND json_type(texts, '$.eu') = 'text'
    AND json_type(texts, '$.ca') = 'text'
    AND json_type(texts, '$.gl') = 'text'
    AND json_type(texts, '$.en') = 'text'
    AND json_type(texts, '$.fr') = 'text'
    AND json_type(texts, '$.de') = 'text'
    AND json_type(texts, '$.it') = 'text'
  )
) STRICT;

-- -----------------------------------------------------------------------------
-- Negocios
-- -----------------------------------------------------------------------------
CREATE TABLE businesses (
  id                TEXT NOT NULL PRIMARY KEY,
  name              TEXT NOT NULL,
  slug              TEXT NOT NULL COLLATE NOCASE,
  logo_path         TEXT,
  location          TEXT,
  template_id       TEXT NOT NULL DEFAULT 'clasica' REFERENCES templates (id),
  primary_color     TEXT NOT NULL DEFAULT '#1F4E79',
  default_language  TEXT NOT NULL DEFAULT 'es',
  enabled_languages TEXT NOT NULL DEFAULT '["es","en"]',
  plan              TEXT NOT NULL DEFAULT 'free',
  is_published      INTEGER NOT NULL DEFAULT 1,
  created_by        TEXT REFERENCES users (id) ON DELETE SET NULL,
  created_at        TEXT NOT NULL,
  updated_at        TEXT NOT NULL,

  CONSTRAINT businesses_slug_key UNIQUE (slug),
  CONSTRAINT businesses_name_length CHECK (length(trim(name)) BETWEEN 1 AND 80),
  CONSTRAINT businesses_slug_format CHECK (
    slug = lower(slug) COLLATE BINARY
    AND length(slug) BETWEEN 3 AND 60
    AND slug NOT GLOB '*[^a-z0-9-]*'
    AND slug NOT LIKE '-%'
    AND slug NOT LIKE '%-'
    AND instr(slug, '--') = 0
  ),
  CONSTRAINT businesses_location_length CHECK (location IS NULL OR length(location) <= 200),
  CONSTRAINT businesses_primary_color_format CHECK (
    length(primary_color) = 7 AND primary_color GLOB '#[0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f][0-9A-Fa-f]'
  ),
  CONSTRAINT businesses_default_language_check CHECK (default_language IN ('es', 'eu', 'ca', 'gl', 'en', 'fr', 'de', 'it')),
  CONSTRAINT businesses_enabled_languages_valid CHECK (
    json_valid(enabled_languages)
    AND json_type(enabled_languages) = 'array'
    AND enabled_languages LIKE '%"es"%'
    AND instr(enabled_languages, '"' || default_language || '"') > 0
  ),
  CONSTRAINT businesses_plan_check CHECK (plan IN ('free', 'pro')),
  CONSTRAINT businesses_is_published_bool CHECK (is_published IN (0, 1)),
  -- Clave de almacenamiento del logo: logos/{business_id}/{nombre}
  CONSTRAINT businesses_logo_path_folder CHECK (
    logo_path IS NULL OR (substr(logo_path, 1, length('logos/' || id || '/')) = 'logos/' || id || '/'
      AND length(logo_path) > length('logos/' || id || '/'))
  )
) STRICT;

CREATE INDEX businesses_template_id_idx ON businesses (template_id);
CREATE INDEX businesses_created_by_idx ON businesses (created_by);

CREATE TABLE business_members (
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  user_id     TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  role        TEXT NOT NULL,
  created_at  TEXT NOT NULL,

  PRIMARY KEY (business_id, user_id),
  CONSTRAINT business_members_role_check CHECK (role IN ('admin', 'staff'))
) STRICT;

CREATE INDEX business_members_user_id_idx ON business_members (user_id);

CREATE TABLE slug_redirects (
  old_slug    TEXT NOT NULL COLLATE NOCASE PRIMARY KEY,
  business_id TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  created_at  TEXT NOT NULL,

  CONSTRAINT slug_redirects_old_slug_lower CHECK (old_slug = lower(old_slug) COLLATE BINARY)
) STRICT;

CREATE INDEX slug_redirects_business_id_idx ON slug_redirects (business_id);

-- -----------------------------------------------------------------------------
-- Carta
-- -----------------------------------------------------------------------------
CREATE TABLE categories (
  id           TEXT NOT NULL PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  position     INTEGER NOT NULL DEFAULT 0,
  is_visible   INTEGER NOT NULL DEFAULT 1,
  translations TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,

  CONSTRAINT categories_id_business_id_key UNIQUE (id, business_id),
  CONSTRAINT categories_is_visible_bool CHECK (is_visible IN (0, 1)),
  CONSTRAINT categories_translations_valid CHECK (
    json_valid(translations)
    AND json_type(translations) = 'object'
    AND json_type(translations, '$.es.name') = 'text'
    AND length(trim(json_extract(translations, '$.es.name'))) > 0
  )
) STRICT;

CREATE INDEX categories_business_id_position_idx ON categories (business_id, position);

CREATE TABLE dishes (
  id           TEXT NOT NULL PRIMARY KEY,
  business_id  TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  category_id  TEXT NOT NULL,
  position     INTEGER NOT NULL DEFAULT 0,
  price_cents  INTEGER,
  image_path   TEXT,
  is_available INTEGER NOT NULL DEFAULT 1,
  translations TEXT NOT NULL,
  created_at   TEXT NOT NULL,
  updated_at   TEXT NOT NULL,

  CONSTRAINT dishes_id_business_id_key UNIQUE (id, business_id),
  -- FK compuesta: impide colgar un plato de una categoría de otro negocio.
  CONSTRAINT dishes_category_fk FOREIGN KEY (category_id, business_id)
    REFERENCES categories (id, business_id) ON DELETE CASCADE,
  CONSTRAINT dishes_price_non_negative CHECK (price_cents IS NULL OR price_cents >= 0),
  CONSTRAINT dishes_is_available_bool CHECK (is_available IN (0, 1)),
  CONSTRAINT dishes_translations_valid CHECK (
    json_valid(translations)
    AND json_type(translations) = 'object'
    AND json_type(translations, '$.es.name') = 'text'
    AND length(trim(json_extract(translations, '$.es.name'))) > 0
  ),
  -- Clave de almacenamiento de la foto: dish-images/{business_id}/{dish_id}/{nombre}
  CONSTRAINT dishes_image_path_folder CHECK (
    image_path IS NULL OR (
      substr(image_path, 1, length('dish-images/' || business_id || '/' || id || '/'))
        = 'dish-images/' || business_id || '/' || id || '/'
      AND length(image_path) > length('dish-images/' || business_id || '/' || id || '/')
    )
  )
) STRICT;

CREATE INDEX dishes_business_id_idx ON dishes (business_id);
CREATE INDEX dishes_category_id_business_id_position_idx ON dishes (category_id, business_id, position);

CREATE TABLE dish_allergens (
  dish_id       TEXT NOT NULL,
  business_id   TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  allergen_code TEXT NOT NULL REFERENCES allergens (code),

  PRIMARY KEY (dish_id, allergen_code),
  CONSTRAINT dish_allergens_dish_fk FOREIGN KEY (dish_id, business_id)
    REFERENCES dishes (id, business_id) ON DELETE CASCADE
) STRICT;

CREATE INDEX dish_allergens_dish_id_business_id_idx ON dish_allergens (dish_id, business_id);
CREATE INDEX dish_allergens_business_id_idx ON dish_allergens (business_id);
CREATE INDEX dish_allergens_allergen_code_idx ON dish_allergens (allergen_code);

-- -----------------------------------------------------------------------------
-- Tickets de subida (un solo uso, 10 minutos)
-- -----------------------------------------------------------------------------
CREATE TABLE upload_tickets (
  id           TEXT NOT NULL PRIMARY KEY,
  token_hash   TEXT NOT NULL,
  business_id  TEXT NOT NULL REFERENCES businesses (id) ON DELETE CASCADE,
  user_id      TEXT NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  kind         TEXT NOT NULL,
  dish_id      TEXT,
  storage_key  TEXT NOT NULL,
  content_type TEXT NOT NULL,
  max_bytes    INTEGER NOT NULL,
  created_at   TEXT NOT NULL,
  expires_at   TEXT NOT NULL,
  used_at      TEXT,

  -- Si se borra el plato, sus tickets pendientes dejan de valer.
  CONSTRAINT upload_tickets_dish_fk FOREIGN KEY (dish_id, business_id)
    REFERENCES dishes (id, business_id) ON DELETE CASCADE,
  CONSTRAINT upload_tickets_token_hash_key UNIQUE (token_hash),
  CONSTRAINT upload_tickets_token_hash_format CHECK (length(token_hash) = 64 AND token_hash NOT GLOB '*[^0-9a-f]*'),
  CONSTRAINT upload_tickets_kind_check CHECK (kind IN ('logo', 'dish_image')),
  CONSTRAINT upload_tickets_dish_check CHECK ((kind = 'dish_image') = (dish_id IS NOT NULL)),
  CONSTRAINT upload_tickets_content_type_check CHECK (content_type IN ('image/png', 'image/jpeg', 'image/webp')),
  CONSTRAINT upload_tickets_max_bytes_check CHECK (max_bytes > 0),
  CONSTRAINT upload_tickets_storage_key_folder CHECK (
    (kind = 'logo' AND substr(storage_key, 1, length('logos/' || business_id || '/')) = 'logos/' || business_id || '/')
    OR (kind = 'dish_image'
      AND substr(storage_key, 1, length('dish-images/' || business_id || '/' || dish_id || '/'))
        = 'dish-images/' || business_id || '/' || dish_id || '/')
  )
) STRICT;

CREATE INDEX upload_tickets_business_id_idx ON upload_tickets (business_id);
CREATE INDEX upload_tickets_user_id_idx ON upload_tickets (user_id);
CREATE INDEX upload_tickets_expires_at_idx ON upload_tickets (expires_at);

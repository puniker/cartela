import type { Generated } from "kysely";

/**
 * Tipos de las tablas para Kysely. El esquema lo gobierna Flyway
 * (`apps/api/db/migrations/V*__*.sql`); esto solo lo describe.
 * Booleanos 0/1, fechas ISO-8601 UTC y JSON en TEXT.
 */
export interface UsersTable {
  id: string;
  email: string;
  email_verified_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface UserAuthoritiesTable {
  id: string;
  user_id: string;
  provider: string;
  provider_subject: string;
  password_hash: string | null;
  created_at: string;
  last_used_at: string | null;
}

export interface SessionsTable {
  id: string;
  user_id: string;
  token_hash: string;
  created_at: string;
  expires_at: string;
  last_seen_at: string;
  user_agent: string | null;
  ip: string | null;
}

export interface AuthTokensTable {
  id: string;
  user_id: string;
  purpose: string;
  token_hash: string;
  next_path: string | null;
  created_at: string;
  expires_at: string;
  used_at: string | null;
}

export interface OAuthStatesTable {
  state_hash: string;
  provider: string;
  code_verifier: string;
  nonce: string;
  next_path: string | null;
  created_at: string;
  expires_at: string;
}

export interface TemplatesTable {
  id: string;
  name: string;
  description: string | null;
  is_premium: number;
  position: number;
}

export interface AllergensTable {
  code: string;
  icon: string;
  position: number;
  texts: string;
}

export interface BusinessesTable {
  id: string;
  name: string;
  slug: string;
  logo_path: string | null;
  location: string | null;
  template_id: string;
  primary_color: string;
  accent_color: string | null;
  background_color: string | null;
  font_family: string | null;
  default_language: string;
  enabled_languages: string;
  plan: string;
  is_published: number;
  daily_reset_enabled: number;
  last_daily_reset_on: string | null;
  created_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface BusinessMembersTable {
  business_id: string;
  user_id: string;
  role: string;
  created_at: string;
}

export interface SlugRedirectsTable {
  old_slug: string;
  business_id: string;
  created_at: string;
}

export interface CategoriesTable {
  id: string;
  business_id: string;
  position: number;
  is_visible: number;
  translations: string;
  created_at: string;
  updated_at: string;
}

export interface DishesTable {
  id: string;
  business_id: string;
  category_id: string;
  position: number;
  price_cents: number | null;
  image_path: string | null;
  is_available: number;
  sold_out_at: string | null;
  translations: string;
  created_at: string;
  updated_at: string;
}

export interface DishAllergensTable {
  dish_id: string;
  business_id: string;
  allergen_code: string;
}

export interface UploadTicketsTable {
  id: string;
  token_hash: string;
  business_id: string;
  user_id: string;
  kind: string;
  dish_id: string | null;
  storage_key: string;
  content_type: string;
  max_bytes: number;
  created_at: string;
  expires_at: string;
  used_at: string | null;
}

export interface QrDesignsTable {
  business_id: string;
  design: string;
  updated_by: string | null;
  created_at: string;
  updated_at: string;
}

export interface MenuVisitsTable {
  id: Generated<number>;
  business_id: string;
  visited_at: string;
  local_date: string;
  local_hour: number;
  local_weekday: number;
  device_language: string | null;
  source: string;
}

export interface DatabaseSchema {
  users: UsersTable;
  user_authorities: UserAuthoritiesTable;
  sessions: SessionsTable;
  auth_tokens: AuthTokensTable;
  oauth_states: OAuthStatesTable;
  templates: TemplatesTable;
  allergens: AllergensTable;
  businesses: BusinessesTable;
  business_members: BusinessMembersTable;
  slug_redirects: SlugRedirectsTable;
  categories: CategoriesTable;
  dishes: DishesTable;
  dish_allergens: DishAllergensTable;
  upload_tickets: UploadTicketsTable;
  qr_designs: QrDesignsTable;
  menu_visits: MenuVisitsTable;
}

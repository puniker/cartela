import type { AllergenCode, AllowedImageType, Allergen, MemberRole, QrDesign, Template, UploadKind } from "@cartela/shared";

import type { Authority, AuthProviderName, AuthToken, AuthTokenPurpose, OAuthState, Session, User } from "../../domain/auth";
import type { Business, BusinessChanges, MembershipWithBusiness } from "../../domain/business";
import type { Category, CategoryChanges, Dish, DishChanges } from "../../domain/menu";
import type { SlugLookup } from "../../domain/slug-policy";
import type { DateRange, MenuVisit } from "../../domain/visits";

/**
 * Repositorios (puertos de salida). Regla de tenant (plan §5): todo método sobre datos de
 * un negocio recibe `businessId` como PRIMER argumento y filtra por él en todas las
 * consultas. Nunca un `WHERE id = ?` sin `AND business_id = ?`.
 */

export interface UserRepository {
  findById(id: string): Promise<User | null>;
  findByEmail(email: string): Promise<User | null>;
  /** `false` si el email ya existe. */
  insert(user: User): Promise<boolean>;
  markEmailVerified(id: string, at: string): Promise<void>;
}

export interface AuthorityRepository {
  findForUser(userId: string, provider: AuthProviderName): Promise<Authority | null>;
  findBySubject(provider: AuthProviderName, subject: string): Promise<Authority | null>;
  insert(authority: Authority): Promise<void>;
  updatePasswordHash(userId: string, passwordHash: string): Promise<void>;
  markUsed(id: string, at: string): Promise<void>;
}

export interface SessionRepository {
  insert(session: Session): Promise<void>;
  /** Sesión con ese hash y sin caducar. */
  findActiveByTokenHash(tokenHash: string, now: string): Promise<Session | null>;
  touch(id: string, at: string): Promise<void>;
  delete(id: string): Promise<void>;
  deleteForUser(userId: string): Promise<void>;
  deleteExpired(now: string): Promise<void>;
}

export interface AuthTokenRepository {
  insert(token: AuthToken): Promise<void>;
  /** Marca como usados los tokens pendientes del usuario para ese propósito. */
  invalidateForUser(userId: string, purpose: AuthTokenPurpose, at: string): Promise<void>;
  /** Marca el token como usado si es válido (atómico) y lo devuelve; `null` si no. */
  consume(tokenHash: string, purpose: AuthTokenPurpose, now: string): Promise<AuthToken | null>;
}

export interface OAuthStateRepository {
  insert(state: OAuthState): Promise<void>;
  /** Lo borra (un solo uso) y lo devuelve si no ha caducado. */
  consume(stateHash: string, now: string): Promise<OAuthState | null>;
  deleteExpired(now: string): Promise<void>;
}

export interface BusinessRepository {
  findById(businessId: string): Promise<Business | null>;
  /** Lanza `slug_taken` si el slug ya existe (carrera con otro alta). */
  insert(business: Business): Promise<void>;
  update(businessId: string, changes: BusinessChanges, at: string): Promise<Business | null>;
  /**
   * Tarea programada (consulta GLOBAL, solo ids): negocios con el reinicio diario activado y
   * sin aplicar todavía en `day` (`last_daily_reset_on` nulo o anterior).
   */
  listDueForDailyReset(day: string): Promise<string[]>;
  /**
   * Reserva el reinicio de `day` para el negocio (atómico: activado y pendiente → anota `day`).
   * `false` si ya estaba aplicado o se ha desactivado entretanto. No cambia `updated_at`.
   */
  claimDailyReset(businessId: string, day: string): Promise<boolean>;
}

export interface MembershipRepository {
  findRole(businessId: string, userId: string): Promise<MemberRole | null>;
  insert(businessId: string, membership: { userId: string; role: MemberRole; createdAt: string }): Promise<void>;
  /** Membresías del usuario por antigüedad. */
  listForUser(userId: string): Promise<MembershipWithBusiness[]>;
}

/** Slugs actuales y redirecciones de TODOS los negocios (consulta global de unicidad). */
export interface SlugRepository extends SlugLookup {
  upsertRedirect(businessId: string, oldSlug: string, at: string): Promise<void>;
  deleteRedirect(businessId: string, slug: string): Promise<void>;
}

export interface CatalogRepository {
  listTemplates(): Promise<Template[]>;
  findTemplate(id: string): Promise<Template | null>;
  listAllergens(): Promise<Allergen[]>;
}

export interface CategoryRepository {
  /** Por `position, created_at, id`. */
  list(businessId: string): Promise<Category[]>;
  findById(businessId: string, categoryId: string): Promise<Category | null>;
  maxPosition(businessId: string): Promise<number | null>;
  insert(businessId: string, category: Category): Promise<void>;
  update(businessId: string, categoryId: string, changes: CategoryChanges, at: string): Promise<Category | null>;
  /** `false` si no existe en este negocio. Borra sus platos en cascada. */
  delete(businessId: string, categoryId: string): Promise<boolean>;
  /** Importar la carta: borra TODAS las categorías del negocio (platos y alérgenos en cascada). Devuelve cuántas. */
  deleteAll(businessId: string): Promise<number>;
  listIds(businessId: string): Promise<string[]>;
  setPositions(businessId: string, orderedIds: readonly string[], at: string): Promise<void>;
}

export interface DishRepository {
  /** Con sus alérgenos; por `position, created_at, id`. */
  list(businessId: string): Promise<Dish[]>;
  findById(businessId: string, dishId: string): Promise<Dish | null>;
  /** Fotos de los platos de una categoría (para borrarlas con ella). */
  listImagePaths(businessId: string, categoryId: string): Promise<string[]>;
  /** Fotos de todos los platos del negocio (para borrarlas al sustituir la carta). */
  listAllImagePaths(businessId: string): Promise<string[]>;
  count(businessId: string): Promise<number>;
  maxPosition(businessId: string, categoryId: string): Promise<number | null>;
  /** Inserta el plato y sus alérgenos (`dish.allergenCodes`). */
  insert(businessId: string, dish: Dish): Promise<void>;
  /** Renueva siempre `updated_at`, aunque `changes` esté vacío. */
  update(businessId: string, dishId: string, changes: DishChanges, at: string): Promise<void>;
  delete(businessId: string, dishId: string): Promise<boolean>;
  listIdsInCategory(businessId: string, categoryId: string): Promise<string[]>;
  setPositions(businessId: string, categoryId: string, orderedIds: readonly string[], at: string): Promise<void>;
  /** Suma 1 a la posición de los platos de la categoría que están por detrás de `position`. */
  shiftPositionsAfter(businessId: string, categoryId: string, position: number, at: string): Promise<void>;
  /**
   * Reinicio diario: vuelve a poner disponibles los platos agotados antes de `soldOutBefore`
   * (o sin hora). Devuelve cuántos han cambiado.
   */
  restoreSoldOut(businessId: string, soldOutBefore: string, at: string): Promise<number>;
  replaceAllergens(businessId: string, dishId: string, codes: readonly AllergenCode[]): Promise<void>;
}

export type PublicMenuData = {
  categories: Category[];
  /** Los de categorías visibles (también los agotados), con sus alérgenos. */
  dishes: Dish[];
};

/** Lecturas de la carta pública (sin sesión). */
export interface PublicMenuRepository {
  /** Negocio con ese slug actual, esté publicado o no (lo decide el caso de uso). */
  findBusinessBySlug(slug: string): Promise<Business | null>;
  /** Slug actual del negocio PUBLICADO al que redirige un slug antiguo. */
  findPublishedRedirectSlug(oldSlug: string): Promise<string | null>;
  /** Categorías visibles y todos sus platos (disponibles y agotados), ordenados. */
  findVisibleMenu(businessId: string): Promise<PublicMenuData>;
}

export type UploadTicket = {
  id: string;
  tokenHash: string;
  businessId: string;
  userId: string;
  kind: UploadKind;
  dishId: string | null;
  storageKey: string;
  contentType: AllowedImageType;
  maxBytes: number;
  createdAt: string;
  expiresAt: string;
  usedAt: string | null;
};

export interface UploadTicketRepository {
  insert(businessId: string, ticket: UploadTicket): Promise<void>;
  /**
   * Marca el ticket como usado si existe, no se ha usado y no ha caducado (atómico) y lo
   * devuelve. El token es la credencial: el negocio sale del propio ticket.
   */
  claim(tokenHash: string, now: string): Promise<UploadTicket | null>;
  deleteExpired(now: string): Promise<void>;
}

/**
 * Diseño del QR guardado. `design` es el JSON tal cual está en BD (sin validar): lo valida el
 * caso de uso con `qrDesignSchema`.
 */
export type StoredQrDesign = { design: unknown; updatedAt: string };

export interface QrDesignRepository {
  find(businessId: string): Promise<StoredQrDesign | null>;
  /** Crea o sustituye el diseño del negocio (conserva `created_at`). */
  upsert(businessId: string, input: { design: QrDesign; updatedBy: string; now: string }): Promise<void>;
}

/** Visitas de un rango de fechas locales, agregadas por idioma, origen y celda día×hora. */
export type VisitBreakdown = {
  /** Idioma del móvil → visitas; `null` = desconocido. Solo los que tienen visitas. */
  languages: Array<{ code: string | null; visits: number }>;
  sources: { qr: number; link: number };
  /** Solo celdas con visitas. */
  cells: Array<{ weekday: number; hour: number; visits: number }>;
};

/** Visitas de la carta (eventos sueltos; spec visitas §5). */
export interface MenuVisitRepository {
  insert(businessId: string, visit: MenuVisit): Promise<void>;
  /** Visitas por fecha local en el rango (solo los días con visitas). */
  countByDate(businessId: string, range: DateRange): Promise<Array<{ date: string; visits: number }>>;
  breakdown(businessId: string, range: DateRange): Promise<VisitBreakdown>;
  /** Instante (ISO UTC) de la primera visita de toda la historia del negocio; `null` si no hay. */
  firstVisitAt(businessId: string): Promise<string | null>;
}

export interface HealthRepository {
  ping(): Promise<void>;
}

export type Repositories = {
  users: UserRepository;
  authorities: AuthorityRepository;
  sessions: SessionRepository;
  authTokens: AuthTokenRepository;
  oauthStates: OAuthStateRepository;
  businesses: BusinessRepository;
  memberships: MembershipRepository;
  slugs: SlugRepository;
  catalog: CatalogRepository;
  categories: CategoryRepository;
  dishes: DishRepository;
  publicMenu: PublicMenuRepository;
  uploadTickets: UploadTicketRepository;
  qrDesigns: QrDesignRepository;
  menuVisits: MenuVisitRepository;
  health: HealthRepository;
};

/** Transacción: todo lo que se haga con `repos` se confirma o se deshace junto. */
export interface UnitOfWork {
  run<T>(work: (repos: Repositories) => Promise<T>): Promise<T>;
}

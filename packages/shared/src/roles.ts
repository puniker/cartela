/**
 * Roles y permisos (plan §4). La API autoriza con `can()`; la web lo usa para ocultar
 * navegación (la comprobación real siempre la hace la API).
 */
export const MEMBER_ROLES = ["admin", "staff"] as const;

export type MemberRole = (typeof MEMBER_ROLES)[number];

export const PERMISSIONS = [
  "business:read",
  "business:update",
  "menu:read",
  "menu:write",
  "menu:import",
  "qr:write",
  "visits:read",
  "team:manage",
] as const;

export type Permission = (typeof PERMISSIONS)[number];

export const ROLE_PERMISSIONS = {
  admin: ["business:read", "business:update", "menu:read", "menu:write", "menu:import", "qr:write", "visits:read", "team:manage"],
  staff: ["business:read", "menu:read", "menu:write", "qr:write", "visits:read"],
} as const satisfies Record<MemberRole, readonly Permission[]>;

export function isMemberRole(value: unknown): value is MemberRole {
  return typeof value === "string" && (MEMBER_ROLES as readonly string[]).includes(value);
}

/** Denegación por defecto: un rol desconocido en tiempo de ejecución no tiene permisos. */
export function can(role: MemberRole, permission: Permission): boolean {
  if (!isMemberRole(role)) return false;
  return (ROLE_PERMISSIONS[role] as readonly Permission[]).includes(permission);
}

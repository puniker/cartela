import { can, type MemberRole } from "@cartela/shared/roles";

/*
 * Roles en la web (módulo puro, válido en cliente y servidor). La matriz de permisos es la
 * de `@cartela/shared` (`can()`); aquí solo se decide qué se muestra. La API autoriza siempre.
 */

/** ¿Puede este rol administrar el local (ajustes, idiomas, logo, publicación)? */
export function isAdminRole(role: MemberRole): boolean {
  return can(role, "business:update");
}

/** Texto visible del rol en el panel. */
export function roleLabel(isAdmin: boolean): string {
  return isAdmin ? "Administrador" : "Personal";
}

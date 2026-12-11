import { can, type MemberRole, type Permission } from "@cartela/shared";

import { DomainError } from "./errors";

/**
 * Política de autorización (plan §4): la matriz vive en `@cartela/shared` (`can`).
 * Ser miembro sin el permiso → `not_owner` (403); no ser miembro lo resuelve quien
 * carga la membresía (`not_member`, 404, sin revelar si el negocio existe).
 */
export const AuthorizationPolicy = {
  can(role: MemberRole, permission: Permission): boolean {
    return can(role, permission);
  },

  assert(role: MemberRole, permission: Permission): void {
    if (!can(role, permission)) {
      throw new DomainError("not_owner", `El rol ${role} no tiene el permiso ${permission}.`);
    }
  },
};

import { redirect } from "next/navigation";

/**
 * La gestión de equipo e invitaciones está fuera de alcance en esta iteración (plan
 * backend-propio §10): la ruta se conserva para no romper enlaces y lleva al panel.
 */
export default function TeamPage(): never {
  redirect("/panel");
}

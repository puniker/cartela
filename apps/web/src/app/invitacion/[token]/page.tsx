import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/app/(auth)/_components/auth-card";
import { Button } from "@/components/ui/button";

export const metadata: Metadata = {
  title: "Invitación al equipo",
  robots: { index: false, follow: false },
  // Los enlaces antiguos llevan el token en la URL: que no viaje en el Referer.
  referrer: "no-referrer",
};

/**
 * Las invitaciones del personal están fuera de alcance en esta iteración (plan backend-propio
 * §10). La ruta se conserva para que los enlaces antiguos muestren un aviso en lugar de un 404.
 */
export default function InvitationPage() {
  return (
    <AuthCard
      title="Las invitaciones no están disponibles todavía"
      description="Estamos preparando la gestión del equipo. Mientras tanto, el administrador del local puede gestionar la carta desde su cuenta."
    >
      <Button asChild className="w-full">
        <Link href="/login">Iniciar sesión</Link>
      </Button>
    </AuthCard>
  );
}

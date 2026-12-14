import type { Metadata } from "next";
import Link from "next/link";

import { AuthScreen } from "@/app/(auth)/_components/auth-screen";
import { StatusAlert } from "@/components/common/status-alert";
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
    <AuthScreen title="Las invitaciones no están disponibles todavía">
      <StatusAlert tone="info" title="Próximamente">
        Estamos preparando la gestión del equipo. Mientras tanto, el administrador del local puede gestionar la carta
        desde su cuenta.
      </StatusAlert>
      <Button asChild className="mt-auto w-full">
        <Link href="/login">Entrar</Link>
      </Button>
    </AuthScreen>
  );
}

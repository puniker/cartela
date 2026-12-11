import type { Metadata } from "next";
import { cookies } from "next/headers";
import Link from "next/link";

import { StatusAlert } from "@/components/common/status-alert";
import { Button } from "@/components/ui/button";
import { RESET_COOKIE } from "@/lib/cookies";

import { AuthCard } from "../_components/auth-card";
import { ResetForm } from "../_components/reset-form";

export const metadata: Metadata = { title: "Nueva contraseña", robots: { index: false } };

export const instant = false;

/**
 * Se llega desde el email de recuperación vía `/auth/confirm`, que guarda el token en la
 * cookie httpOnly `cartela_reset` (15 min). La API lo valida al guardar la contraseña.
 */
export default async function ResetPasswordPage() {
  const hasResetToken = (await cookies()).has(RESET_COOKIE);

  if (!hasResetToken) {
    return (
      <AuthCard title="Crea una contraseña nueva">
        <StatusAlert tone="error">
          El enlace ha caducado o ya se ha usado. Solicita uno nuevo para cambiar tu contraseña.
        </StatusAlert>
        <Button asChild className="w-full">
          <Link href="/recuperar">Solicitar un enlace nuevo</Link>
        </Button>
      </AuthCard>
    );
  }

  return (
    <AuthCard
      title="Crea una contraseña nueva"
      description="Elige una contraseña que no uses en otros sitios. Al guardarla se cerrarán tus otras sesiones."
    >
      <ResetForm />
    </AuthCard>
  );
}

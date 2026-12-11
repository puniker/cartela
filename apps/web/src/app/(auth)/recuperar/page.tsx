import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard, authLinkClass } from "../_components/auth-card";
import { RecoverForm } from "../_components/recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function RecoverPage() {
  return (
    <AuthCard
      title="¿Has olvidado tu contraseña?"
      description="Escribe tu email y te enviaremos un enlace para crear una nueva."
    >
      <RecoverForm />
      <p className="text-center text-sm">
        <Link href="/login" className={authLinkClass}>
          Volver a iniciar sesión
        </Link>
      </p>
    </AuthCard>
  );
}

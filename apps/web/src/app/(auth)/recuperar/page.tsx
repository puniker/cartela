import { ArrowLeftIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";

import { Button } from "@/components/ui/button";

import { AuthScreen } from "../_components/auth-screen";
import { RecoverForm } from "../_components/recover-form";

export const metadata: Metadata = { title: "Recuperar contraseña", robots: { index: false } };

export default function RecoverPage() {
  return (
    <AuthScreen
      title="¿Has olvidado la contraseña?"
      description="Te enviamos un enlace para crear una nueva. Caduca en 1 hora."
    >
      <RecoverForm />
      <Button asChild variant="ghost" className="mt-auto self-center">
        <Link href="/login">
          <ArrowLeftIcon aria-hidden="true" />
          Volver a entrar
        </Link>
      </Button>
    </AuthScreen>
  );
}

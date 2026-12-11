import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { getCurrentUser, getPostLoginPath } from "@/lib/auth/session";
import { firstParam, safeNextPath, withNext } from "@/lib/navigation";

import { AuthCard, authLinkClass } from "../_components/auth-card";
import { Divider } from "../_components/divider";
import { GoogleButton } from "../_components/google-button";
import { SignupForm } from "../_components/signup-form";

export const metadata: Metadata = { title: "Crear cuenta", robots: { index: false } };

export const instant = false;

export default async function SignupPage({ searchParams }: PageProps<"/registro">) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));
  // Precarga opcional del email (/registro?email=...).
  const email = firstParam(params.email)?.slice(0, 254);

  // Si la API no responde se muestra el formulario igualmente (el envío dará el error).
  if (await getCurrentUser().catch(() => null)) redirect(await getPostLoginPath(next));

  return (
    <AuthCard title="Crea tu cuenta" description="Gratis y en pocos minutos. Sin tarjeta.">
      <GoogleButton next={next} label="Registrarme con Google" />
      <Divider label="o con tu email" />
      <SignupForm next={next} defaultEmail={email} />
      <p className="text-center text-sm text-muted-foreground">
        ¿Ya tienes cuenta?{" "}
        <Link href={withNext("/login", next)} className={authLinkClass}>
          Inicia sesión
        </Link>
      </p>
    </AuthCard>
  );
}

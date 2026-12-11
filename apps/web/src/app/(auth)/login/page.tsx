import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";

import { StatusAlert } from "@/components/common/status-alert";
import { getCurrentUser, getPostLoginPath } from "@/lib/auth/session";
import { LOGIN_ERROR_MESSAGES, NOTICE_MESSAGES } from "@/lib/auth/constants";
import { firstParam, safeNextPath, withNext } from "@/lib/navigation";

import { AuthCard, authLinkClass } from "../_components/auth-card";
import { Divider } from "../_components/divider";
import { GoogleButton } from "../_components/google-button";
import { LoginForm } from "../_components/login-form";

export const metadata: Metadata = { title: "Iniciar sesión", robots: { index: false } };

// Lee la sesión y los search params en cada petición.
export const instant = false;

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const next = safeNextPath(firstParam(params.next));

  // Si la API no responde se muestra el formulario igualmente (el envío dará el error).
  if (await getCurrentUser().catch(() => null)) redirect(await getPostLoginPath(next));

  const error = LOGIN_ERROR_MESSAGES[firstParam(params.error) ?? ""];
  const notice = NOTICE_MESSAGES[firstParam(params.aviso) ?? ""];

  return (
    <AuthCard title="Inicia sesión" description="Gestiona la carta de tu local.">
      {error || notice ? (
        <div className="flex flex-col gap-3">
          {error ? <StatusAlert tone="error">{error}</StatusAlert> : null}
          {notice ? <StatusAlert tone="success">{notice}</StatusAlert> : null}
        </div>
      ) : null}
      <GoogleButton next={next} />
      <Divider label="o con tu email" />
      <LoginForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        ¿Aún no tienes cuenta?{" "}
        <Link href={withNext("/registro", next)} className={authLinkClass}>
          Regístrate gratis
        </Link>
      </p>
    </AuthCard>
  );
}

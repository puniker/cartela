import type { Metadata } from "next";
import { ArrowLeftIcon } from "lucide-react";
import Link from "next/link";

import { Logo } from "@/components/marketing/logo";
import { ThemeToggleButton } from "@/components/theme/theme-toggle-button";
import { Button } from "@/components/ui/button";
import { getMemberships, requireUser } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/env";

import { AuthCard } from "../(auth)/_components/auth-card";

import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Configura tu local", robots: { index: false } };

export const instant = false;

export default async function OnboardingPage() {
  await requireUser("/onboarding");
  const memberships = await getMemberships();
  const hasBusiness = memberships.length > 0;

  return (
    <div className="flex min-h-full flex-1 flex-col bg-muted dark:bg-background">
      <header className="flex h-16 items-center justify-between gap-2 px-4 md:px-6">
        <Logo />
        <div className="flex items-center gap-1">
          {hasBusiness ? (
            <Button asChild variant="ghost">
              <Link href="/panel">
                <ArrowLeftIcon aria-hidden="true" />
                Volver al panel
              </Link>
            </Button>
          ) : null}
          <ThemeToggleButton />
        </div>
      </header>
      <main id="contenido" className="flex flex-1 justify-center px-4 pt-4 pb-12 md:items-center md:px-6 md:pt-6">
        {/* Misma card que las pantallas de acceso (AuthCard), más ancha. */}
        <div className="w-full max-w-lg">
          <AuthCard
            centered={false}
            title={hasBusiness ? "Añade otro local" : "Configura tu local"}
            description="Solo necesitamos el nombre. El resto lo puedes completar o cambiar después."
          >
            <OnboardingForm siteUrl={getSiteUrl()} />
          </AuthCard>
        </div>
      </main>
    </div>
  );
}

import type { Metadata } from "next";

import { getMemberships, requireUser } from "@/lib/auth/session";
import { getSiteUrl } from "@/lib/env";

import { OnboardingWizard } from "./onboarding-wizard";

export const metadata: Metadata = { title: "Configura tu local", robots: { index: false } };

export const instant = false;

export default async function OnboardingPage() {
  await requireUser("/onboarding");
  const memberships = await getMemberships();

  return <OnboardingWizard siteUrl={getSiteUrl()} hasBusiness={memberships.length > 0} />;
}

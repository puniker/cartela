"use server";

import { cookies } from "next/headers";
import { redirect } from "next/navigation";

import { formString } from "@/lib/actions";
import { getMemberships } from "@/lib/auth/session";
import { CURRENT_BUSINESS_COOKIE, ONE_YEAR_SECONDS } from "@/lib/cookies";

/** Cambia el negocio actual (cookie `negocio_actual`), solo a uno del que el usuario es miembro. */
export async function selectBusinessAction(formData: FormData): Promise<void> {
  const businessId = formString(formData, "businessId");
  const memberships = await getMemberships();
  if (memberships.some((m) => m.business.id === businessId)) {
    (await cookies()).set(CURRENT_BUSINESS_COOKIE, businessId, {
      httpOnly: true,
      sameSite: "lax",
      secure: process.env.NODE_ENV === "production",
      path: "/",
      maxAge: ONE_YEAR_SECONDS,
    });
  }
  redirect("/panel");
}

"use client";

import { useEffect, useRef, useState } from "react";

import { checkSlugAvailabilityAction } from "@/lib/business/actions";
import { ERROR_MESSAGES } from "@/lib/errors";
import { getSlugProblem, SLUG_PROBLEM_MESSAGES } from "@/lib/slug";

export type SlugStatus =
  | { state: "idle" }
  | { state: "invalid"; message: string }
  | { state: "checking" }
  | { state: "available" }
  | { state: "taken"; message: string }
  | { state: "error"; message: string };

const CHECK_FAILED = "No se ha podido comprobar la dirección.";

/**
 * Comprueba en vivo (con debounce) si un slug está libre con la server action
 * `checkSlugAvailabilityAction` (que consulta la API).
 * Pasa `businessId` al editar un negocio existente para que su propio slug cuente como libre.
 * `initialSlug`: si el valor coincide con él (slug actual sin cambios) no se consulta.
 */
export function useSlugAvailability(
  slug: string,
  options: { businessId?: string; initialSlug?: string; delayMs?: number } = {},
): SlugStatus {
  const { businessId, initialSlug, delayMs = 400 } = options;
  const [remote, setRemote] = useState<{ slug: string; status: SlugStatus } | null>(null);
  const requestId = useRef(0);

  const problem = slug ? getSlugProblem(slug) : null;
  const skip = !slug || problem !== null || slug === initialSlug;

  useEffect(() => {
    if (skip) return;
    const id = ++requestId.current;
    const timer = window.setTimeout(async () => {
      try {
        const result = await checkSlugAvailabilityAction(slug, businessId);
        if (id !== requestId.current) return;
        if (!result.ok) {
          setRemote({ slug, status: { state: "error", message: CHECK_FAILED } });
        } else if (result.data.available) {
          setRemote({ slug, status: { state: "available" } });
        } else {
          const reason = result.data.reason ?? "slug_taken";
          setRemote({
            slug,
            status: reason === "slug_taken"
              ? { state: "taken", message: ERROR_MESSAGES.slug_taken }
              : { state: "invalid", message: ERROR_MESSAGES[reason] },
          });
        }
      } catch {
        if (id === requestId.current) {
          setRemote({ slug, status: { state: "error", message: CHECK_FAILED } });
        }
      }
    }, delayMs);
    return () => window.clearTimeout(timer);
  }, [slug, businessId, delayMs, skip]);

  if (!slug) return { state: "idle" };
  if (problem) return { state: "invalid", message: SLUG_PROBLEM_MESSAGES[problem] };
  if (slug === initialSlug) return { state: "available" };
  if (remote?.slug === slug) return remote.status;
  return { state: "checking" };
}

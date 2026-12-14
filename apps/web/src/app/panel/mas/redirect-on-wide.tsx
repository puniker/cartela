"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";

/** «Más» solo existe en móvil (D13): desde 768 px (raíl o barra lateral) se vuelve a Inicio. */
export function RedirectOnWide() {
  const router = useRouter();
  useEffect(() => {
    const query = window.matchMedia("(min-width: 48rem)");
    const check = () => {
      if (query.matches) router.replace("/panel");
    };
    check();
    query.addEventListener("change", check);
    return () => query.removeEventListener("change", check);
  }, [router]);
  return null;
}

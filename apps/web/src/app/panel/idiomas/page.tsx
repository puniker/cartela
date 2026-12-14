import { redirect } from "next/navigation";

import { MENU_LANGUAGES_PATH } from "@/lib/menu-editor/routes";

/** Idiomas es ahora la pestaña «Idiomas» de la Carta (spec rediseno-v4 D10). */
export default function LanguagesPage(): never {
  redirect(MENU_LANGUAGES_PATH);
}

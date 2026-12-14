/**
 * Icono de una categoría de la carta deducido de su nombre en castellano (spec rediseno-v4 D8:
 * no hay campo de icono en la BD y no se inventa). Puro y sin React: devuelve un nombre de
 * icono; el componente `CategoryIcon` (components/public-menu/shared/category-icon.tsx) lo pinta
 * con lucide. Si ninguna palabra clave casa, el genérico (`generic`).
 *
 * `kind` distingue bebidas de comida para los textos («6 bebidas» / «7 platos»).
 */

export type CategoryIconName =
  | "cocktail"
  | "gin"
  | "vermouth"
  | "alcohol-free"
  | "beer"
  | "wine"
  | "spirits"
  | "soft-drink"
  | "juice"
  | "coffee"
  | "tea"
  | "breakfast"
  | "pastry"
  | "toast"
  | "bowl"
  | "dessert"
  | "nibbles"
  | "pintxos"
  | "portions"
  | "starters"
  | "soup"
  | "salad"
  | "rice"
  | "meat"
  | "fish"
  | "seafood"
  | "eggs"
  | "sandwich"
  | "burger"
  | "pizza"
  | "kids"
  | "generic";

export type CategoryKind = "drink" | "food";

export type CategoryIconMatch = { icon: CategoryIconName; kind: CategoryKind };

type Rule = { icon: CategoryIconName; kind: CategoryKind; pattern: RegExp };

/**
 * Raíces de palabra sobre el nombre normalizado (minúsculas, sin tildes, `&`/`+` → espacio).
 * `\b` delante: «cócteles» casa con `coctel`, pero «vinagreta» no con `vino`. El ORDEN importa:
 * gana la primera regla que casa («Cervezas sin alcohol» → sin alcohol; «Menú infantil» →
 * infantil antes que hamburguesas; «Tostadas y bollería» → tostadas).
 */
const RULES: readonly Rule[] = [
  { icon: "kids", kind: "food", pattern: /\b(infantil|ninos|ninas|peques|kids)\b/ },
  { icon: "alcohol-free", kind: "drink", pattern: /\b(sin alcohol|0[,.]0|mocktail|analcoholic)/ },
  { icon: "cocktail", kind: "drink", pattern: /\b(coctel|cocktail|combinad|mojito|spritz)/ },
  { icon: "gin", kind: "drink", pattern: /\b(gin|gintonic|ginebra)/ },
  { icon: "vermouth", kind: "drink", pattern: /\b(vermu|vermut|vermouth|vermout)/ },
  { icon: "beer", kind: "drink", pattern: /\b(cervez|beer|sidra)|\bcanas?\b/ },
  { icon: "wine", kind: "drink", pattern: /\b(vino|vinos|bodega|cava|cavas|champan|espumoso|txakoli|tinto|tintos|blancos|rosados)\b/ },
  { icon: "spirits", kind: "drink", pattern: /\b(copas?\b|licor|destilad|whisk|chupito)|\b(ron|rones)\b/ },
  { icon: "juice", kind: "drink", pattern: /\b(zumo|batido|smoothie|licuado|natural)/ },
  { icon: "soft-drink", kind: "drink", pattern: /\b(refresco|aguas?\b|bebidas?\b)/ },
  { icon: "coffee", kind: "drink", pattern: /\b(cafe|cafes|coffee|cafeteria)\b/ },
  { icon: "tea", kind: "drink", pattern: /\b(te|tes|infusion|infusiones|tisana|matcha)\b/ },
  { icon: "breakfast", kind: "food", pattern: /\b(desayuno|brunch|almuerzo)/ },
  { icon: "toast", kind: "food", pattern: /\btosta/ },
  { icon: "pastry", kind: "food", pattern: /\b(bolleria|dulce|dulces|croissant|reposteria|pasteler|churro)/ },
  { icon: "bowl", kind: "food", pattern: /\b(bowl|bowls|poke|acai)\b/ },
  { icon: "dessert", kind: "food", pattern: /\b(postre|helado|tarta|tartas)/ },
  { icon: "pintxos", kind: "food", pattern: /\b(pintxo|pincho|montadito)/ },
  { icon: "nibbles", kind: "food", pattern: /\b(picar|picoteo|tapa|tapas|aperitivo|snack|compartir)/ },
  { icon: "portions", kind: "food", pattern: /\b(racion|raciones|media racion)/ },
  { icon: "starters", kind: "food", pattern: /\b(entrante|primeros|para empezar)/ },
  { icon: "soup", kind: "food", pattern: /\b(sopa|crema|cremas|caldo|cuchara|guiso)/ },
  { icon: "salad", kind: "food", pattern: /\b(ensalada|huerta|verdura|vegetal|vegan|vegetarian)/ },
  { icon: "rice", kind: "food", pattern: /\b(arroz|arroces|paella|risotto)/ },
  { icon: "seafood", kind: "food", pattern: /\b(marisco|del mar|mar\b)/ },
  { icon: "fish", kind: "food", pattern: /\b(pescado|pescaito|bacalao)/ },
  { icon: "meat", kind: "food", pattern: /\b(carne|carnes|brasa|parrilla|asado|chuleta|segundos)/ },
  { icon: "eggs", kind: "food", pattern: /\b(huevo|tortilla)/ },
  { icon: "burger", kind: "food", pattern: /\b(hamburguesa|burger)/ },
  { icon: "pizza", kind: "food", pattern: /\b(pizza)/ },
  { icon: "sandwich", kind: "food", pattern: /\b(bocadillo|bocata|sandwich|sandwiches|baguette|mollete)/ },
];

const GENERIC: CategoryIconMatch = { icon: "generic", kind: "food" };

/** Minúsculas, sin tildes ni diéresis y con los signos como espacios (`gin&tonic` → `gin tonic`). */
export function normalizeCategoryName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9,.]+/g, " ")
    .trim();
}

/** Icono y tipo (bebida o comida) de una categoría a partir de su nombre en castellano. */
export function categoryIconFor(spanishName: string): CategoryIconMatch {
  const normalized = normalizeCategoryName(spanishName);
  if (!normalized) return GENERIC;
  for (const rule of RULES) {
    if (rule.pattern.test(normalized)) return { icon: rule.icon, kind: rule.kind };
  }
  return GENERIC;
}

import {
  BabyIcon,
  BeefIcon,
  BeerIcon,
  CakeSliceIcon,
  CitrusIcon,
  CoffeeIcon,
  CookingPotIcon,
  CroissantIcon,
  CupSodaIcon,
  EggFriedIcon,
  EggIcon,
  FishIcon,
  GlassWaterIcon,
  HamburgerIcon,
  LeafIcon,
  type LucideIcon,
  MartiniIcon,
  PizzaIcon,
  SaladIcon,
  SandwichIcon,
  ShrimpIcon,
  SoupIcon,
  UtensilsCrossedIcon,
  UtensilsIcon,
  WineIcon,
} from "lucide-react";

import type { CategoryIconName } from "@/lib/public-menu/category-icons";

/** Icono de lucide de cada categoría (el nombre lo decide `categoryIconFor`, spec rediseno-v4 D8). */
const ICONS: Record<CategoryIconName, LucideIcon> = {
  cocktail: MartiniIcon,
  gin: GlassWaterIcon,
  vermouth: WineIcon,
  "alcohol-free": CitrusIcon,
  beer: BeerIcon,
  wine: WineIcon,
  spirits: MartiniIcon,
  "soft-drink": CupSodaIcon,
  juice: CitrusIcon,
  coffee: CoffeeIcon,
  tea: LeafIcon,
  breakfast: EggFriedIcon,
  pastry: CroissantIcon,
  toast: SandwichIcon,
  bowl: SaladIcon,
  dessert: CakeSliceIcon,
  nibbles: UtensilsIcon,
  pintxos: UtensilsIcon,
  portions: CookingPotIcon,
  starters: UtensilsIcon,
  soup: SoupIcon,
  salad: SaladIcon,
  rice: CookingPotIcon,
  meat: BeefIcon,
  fish: FishIcon,
  seafood: ShrimpIcon,
  eggs: EggIcon,
  sandwich: SandwichIcon,
  burger: HamburgerIcon,
  pizza: PizzaIcon,
  kids: BabyIcon,
  generic: UtensilsCrossedIcon,
};

/** Icono decorativo de una categoría (el nombre de la categoría va siempre al lado). */
export function CategoryIcon({ icon, className }: { icon: CategoryIconName; className?: string }) {
  const Icon = ICONS[icon];
  return <Icon aria-hidden="true" className={className} />;
}

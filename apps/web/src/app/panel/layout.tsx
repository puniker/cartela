import Link from "next/link";

import { LogoHorizontal, LogoSymbol } from "@/components/brand/logo";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { isAdminRole, roleLabel } from "@/lib/auth/roles";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { getMenuPublicUrl } from "@/lib/qr";

import { AccountMenu } from "./_components/account-menu";
import { BusinessAvatar } from "./_components/business-avatar";
import { BusinessCard, type SwitcherBusiness } from "./_components/business-card";
import { navGroupsFor, RAIL_NAV, TAB_BAR_NAV, visibleFor } from "./_components/nav-items";
import { RailNav, SidebarNav, TabBar } from "./_components/panel-nav";

// Panel: siempre por petición (sesión en cookies). Ruta bloqueante a propósito.
export const instant = false;

/**
 * Shell del panel (spec rediseno-v4 D13), fondo `background`:
 * - ≥ 1280 px: barra lateral de 272 px (logo, local, grupos Servicio/Aspecto/Local, cuenta).
 * - 768–1279 px: raíl de iconos de 96 px (tablet, también en horizontal: diseño Z5uGki a 1180).
 * - < 768 px: barra de pestañas fija abajo (Inicio, Carta, Diseño, QR, Más).
 * Cada página pinta dentro de `<main id="contenido">` su cabecera (h1 en `font-display`) y sus
 * tarjetas; el layout no añade cabecera ni migas.
 */
export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const current = await requireCurrentBusiness("/panel");
  const { business, isAdmin } = current;
  const publicUrl = getMenuPublicUrl(business.slug);
  const role = roleLabel(isAdmin);
  const businesses: SwitcherBusiness[] = current.memberships.map((m) => ({
    id: m.business.id,
    name: m.business.name,
    roleLabel: roleLabel(isAdminRole(m.role)),
    avatar: (
      <BusinessAvatar
        size="sm"
        business={{ name: m.business.name, logoPath: m.business.logo_path, primaryColor: m.business.primary_color }}
      />
    ),
  }));
  const homeLabel = `${PRODUCT_NAME}, ir a Inicio`;

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-card focus:p-3 focus:font-bold focus:text-foreground focus:ring-[3px] focus:ring-ring"
      >
        Saltar al contenido
      </a>
      <div className="flex min-h-svh flex-1 bg-background">
        {/* Escritorio: barra lateral. */}
        <div className="sticky top-0 hidden h-svh w-68 shrink-0 flex-col gap-5 overflow-y-auto border-r bg-card px-4 py-6 xl:flex print:hidden">
          <Link href="/panel" aria-label={homeLabel} className="self-start rounded-sm px-2">
            <LogoHorizontal />
          </Link>
          <BusinessCard
            name={business.name}
            avatar={
              <BusinessAvatar
                business={{ name: business.name, logoPath: business.logo_path, primaryColor: business.primary_color }}
              />
            }
            isPublished={business.is_published}
            publicUrl={publicUrl}
            businesses={businesses}
            currentId={business.id}
          />
          <SidebarNav groups={navGroupsFor(isAdmin)} />
          <div className="mt-auto border-t pt-3">
            <AccountMenu email={current.user.email} roleLabel={role} />
          </div>
        </div>

        {/* Tablet: raíl de iconos. */}
        <div className="sticky top-0 hidden h-svh w-24 shrink-0 flex-col items-center gap-1.5 overflow-y-auto border-r bg-card px-3 py-5 md:flex xl:hidden print:hidden">
          <Link href="/panel" aria-label={homeLabel} className="mb-4 flex size-11 items-center justify-center rounded-sm">
            <LogoSymbol size={36} />
          </Link>
          <RailNav items={visibleFor(RAIL_NAV, isAdmin)} />
          <div className="mt-auto pt-3">
            <AccountMenu
              compact
              email={current.user.email}
              roleLabel={role}
              businesses={businesses}
              currentBusinessId={business.id}
            />
          </div>
        </div>

        <main
          id="contenido"
          tabIndex={-1}
          className="min-w-0 flex-1 px-4 pt-5 pb-[calc(var(--panel-tab-bar,0px)+1.5rem)] outline-none md:px-7 md:py-6 xl:px-10 xl:py-8 print:p-0"
        >
          <div className="mx-auto w-full max-w-7xl">{children}</div>
        </main>
      </div>

      {/* Móvil: barra de pestañas. */}
      <TabBar items={visibleFor(TAB_BAR_NAV, isAdmin)} />
    </>
  );
}

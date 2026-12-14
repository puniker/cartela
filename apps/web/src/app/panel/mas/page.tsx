import { ChevronRightIcon, EyeIcon, LogOutIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import type { ReactNode } from "react";

import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { isAdminRole, roleLabel } from "@/lib/auth/roles";
import { requireCurrentBusiness } from "@/lib/auth/session";
import { CUSTOMER_PREVIEW_PATH } from "@/lib/design/customer-preview";
import { cn } from "@/lib/utils";

import { signOutAction } from "../../(auth)/actions";
import { BusinessAvatar } from "../_components/business-avatar";
import { MORE_NAV, NAV_ICONS, visibleFor } from "../_components/nav-items";
import { selectBusinessAction } from "../actions";

import { RedirectOnWide } from "./redirect-on-wide";

export const metadata: Metadata = { title: "Más", robots: { index: false } };

export const instant = false;

const SUBTITLES: Record<string, string> = {
  "/panel/ajustes": "Nombre, logo, dirección",
};

const ROW =
  "flex min-h-15 w-full items-center gap-3.5 px-4 py-2.5 text-left transition-colors hover:bg-muted [&>svg:first-child]:size-5.5 [&>svg:first-child]:shrink-0";

function RowText({ title, subtitle }: { title: ReactNode; subtitle?: ReactNode }) {
  return (
    <span className="flex min-w-0 flex-1 flex-col">
      <span className="text-base font-semibold">{title}</span>
      {subtitle ? <span className="truncate text-[13px] text-muted-foreground">{subtitle}</span> : null}
    </span>
  );
}

function Chevron() {
  return <ChevronRightIcon aria-hidden="true" className="size-5 shrink-0 text-muted-foreground" />;
}

function Group({ label, children }: { label: string; children: ReactNode }) {
  return (
    <section aria-label={label}>
      <ul className="divide-y overflow-hidden rounded-[16px] border bg-card">{children}</ul>
    </section>
  );
}

/**
 * «Más» (móvil, diseño «Móvil · Más» sin la fila «Tema»: D1). Visitas lleva a sus cifras
 * (specs/visitas); Equipo, con «Próximamente» (D3). En ≥ 768 px redirige a Inicio (`RedirectOnWide`).
 * Cerrar sesión y cambiar de local son formularios con server actions: funcionan sin JS.
 */
export default async function MorePage() {
  const current = await requireCurrentBusiness("/panel/mas");
  const items = visibleFor(MORE_NAV, current.isAdmin);
  const others = current.memberships.filter((m) => m.business.id !== current.business.id);

  return (
    <div className="flex flex-col gap-4">
      <RedirectOnWide />
      <h1 className="font-display text-[30px] leading-tight font-bold">Más</h1>

      <Group label="Local">
        {items.map((item) => {
          const Icon: LucideIcon = NAV_ICONS[item.icon];
          return (
            <li key={item.href}>
              <Link href={item.href} className={ROW}>
                <Icon aria-hidden="true" />
                <RowText title={item.label} subtitle={SUBTITLES[item.href]} />
                {item.comingSoon ? <ComingSoonBadge /> : null}
                <Chevron />
              </Link>
            </li>
          );
        })}
      </Group>

      <Group label="Tu carta">
        <li>
          <Link href={CUSTOMER_PREVIEW_PATH} className={ROW}>
            <EyeIcon aria-hidden="true" />
            <RowText title="Ver carta como cliente" />
            <Chevron />
          </Link>
        </li>
      </Group>

      {others.length > 0 ? (
        <Group label="Tus otros locales">
          {others.map((m) => (
            <li key={m.business.id}>
              <form action={selectBusinessAction}>
                <input type="hidden" name="businessId" value={m.business.id} />
                <button type="submit" className={cn(ROW, "cursor-pointer")}>
                  <BusinessAvatar
                    size="sm"
                    business={{ name: m.business.name, logoPath: m.business.logo_path, primaryColor: m.business.primary_color }}
                  />
                  <RowText title={`Cambiar a ${m.business.name}`} subtitle={roleLabel(isAdminRole(m.role))} />
                  <Chevron />
                </button>
              </form>
            </li>
          ))}
        </Group>
      ) : null}

      <Group label="Cuenta">
        <li>
          <form action={signOutAction}>
            <button type="submit" className={cn(ROW, "cursor-pointer")}>
              <LogOutIcon aria-hidden="true" />
              <RowText title="Cerrar sesión" subtitle={current.user.email} />
              <Chevron />
            </button>
          </form>
        </li>
      </Group>
    </div>
  );
}

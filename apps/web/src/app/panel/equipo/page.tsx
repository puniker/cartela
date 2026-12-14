import { CheckIcon, ChefHatIcon, CrownIcon, MinusIcon, SendIcon, type LucideIcon } from "lucide-react";
import type { Metadata } from "next";
import type { ReactNode } from "react";

import { PageHeader } from "@/app/panel/_components/page-header";
import { ComingSoonBadge } from "@/components/common/coming-soon-badge";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { NativeSelect, NativeSelectOption } from "@/components/ui/native-select";
import { requireAdmin } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Equipo", robots: { index: false } };

export const instant = false;

/**
 * Equipo · Próximamente (Pencil t9t0en; CLAUDE.md regla 3): qué podrá hacer cada rol y cómo será
 * invitar a alguien. No hay invitaciones: el formulario es una muestra deshabilitada, sin
 * `<form>` ni acciones. Solo el administrador (el personal vuelve a `/panel`).
 */
export default async function TeamPage() {
  const { user } = await requireAdmin("/panel/equipo");

  return (
    <div className="flex flex-col gap-6">
      <PageHeader
        title="Equipo"
        badge={<ComingSoonBadge />}
        description="Muy pronto podrás invitar a tus camareros para que marquen platos agotados desde su móvil, sin darles acceso a todo."
      />

      <div className="grid gap-5 md:grid-cols-2">
        <RoleCard
          icon={CrownIcon}
          title="Administrador/a"
          subtitle={<>Tú ({user.email})</>}
          can={["Todo: carta e idiomas, diseño de la carta, QR, ajustes del local y equipo."]}
        />
        <RoleCard
          icon={ChefHatIcon}
          title="Personal"
          subtitle="Camareros y cocina"
          can={["Editar la carta y marcar platos como agotados o disponibles."]}
          cannot={["No ve Diseño de la carta, QR y carteles, Ajustes ni Equipo."]}
        />
      </div>

      <section
        aria-labelledby="equipo-invitar"
        aria-describedby="equipo-invitar-aviso"
        className="flex flex-col gap-4 rounded-lg border-[1.5px] border-dashed bg-card/60 p-5 sm:p-6"
      >
        <div className="flex flex-col gap-1">
          <h2 id="equipo-invitar" className="font-display text-xl leading-tight font-bold text-muted-foreground">
            Así será invitar a alguien
          </h2>
          <p id="equipo-invitar-aviso" className="sr-only">
            Es una muestra: todavía no se puede invitar.
          </p>
        </div>
        <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_220px_auto] md:items-start md:gap-3">
          <div className="flex flex-col gap-2">
            <Label htmlFor="equipo-email">Email de la persona</Label>
            <Input id="equipo-email" type="email" placeholder="iker@bartxoko.eus" disabled aria-describedby="equipo-email-ayuda" />
            <p id="equipo-email-ayuda" className="text-[13px] text-muted-foreground">
              Le llegará un enlace para entrar. No necesita contraseña nueva si usa Google.
            </p>
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="equipo-rol">Rol</Label>
            <NativeSelect id="equipo-rol" defaultValue="staff" disabled wrapperClassName="w-full" className="w-full">
              <NativeSelectOption value="staff">Personal</NativeSelectOption>
              <NativeSelectOption value="admin">Administrador/a</NativeSelectOption>
            </NativeSelect>
          </div>
          <Button type="button" disabled className="md:mt-[30px]">
            <SendIcon aria-hidden="true" />
            Invitar
          </Button>
        </div>
      </section>
    </div>
  );
}

function RoleCard({
  icon: Icon,
  title,
  subtitle,
  can,
  cannot = [],
}: {
  icon: LucideIcon;
  title: string;
  subtitle: ReactNode;
  can: readonly string[];
  cannot?: readonly string[];
}) {
  return (
    <section className="flex flex-col gap-3 rounded-lg border bg-card p-5 sm:p-6">
      <span aria-hidden="true" className="flex size-11 items-center justify-center rounded-md bg-primary-soft text-primary">
        <Icon className="size-5" />
      </span>
      <div className="flex flex-col gap-1">
        <h2 className="font-display text-[22px] leading-tight font-bold">{title}</h2>
        <p className="text-sm break-all text-muted-foreground">{subtitle}</p>
      </div>
      <ul className="flex flex-col gap-2 text-[15px]">
        {can.map((text) => (
          <li key={text} className="flex items-start gap-2.5">
            <CheckIcon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0 text-success" />
            <span>
              <span className="sr-only">Puede: </span>
              {text}
            </span>
          </li>
        ))}
        {cannot.map((text) => (
          <li key={text} className="flex items-start gap-2.5 text-muted-foreground">
            <MinusIcon aria-hidden="true" className="mt-0.5 size-[18px] shrink-0" />
            <span>{text}</span>
          </li>
        ))}
      </ul>
    </section>
  );
}

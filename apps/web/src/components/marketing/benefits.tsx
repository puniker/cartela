import {
  LanguagesIcon,
  MonitorCheckIcon,
  TimerIcon,
  ToggleRightIcon,
  UsersIcon,
  WheatIcon,
  type LucideIcon,
} from "lucide-react";

import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

type Benefit = {
  icon: LucideIcon;
  title: string;
  text: string;
};

/** Textos de design/landing.md §2. */
const BENEFITS: readonly Benefit[] = [
  {
    icon: LanguagesIcon,
    title: "En ocho idiomas, sin reimprimir",
    text: "Castellano, euskara, català, galego, English, français, Deutsch e italiano. El turista elige su idioma en el móvil y tú no vuelves a imprimir cartas.",
  },
  {
    icon: WheatIcon,
    title: "Alérgenos claros y correctos",
    text: "Marca en cada plato cuáles de los 14 alérgenos oficiales lleva. Se muestran con icono y nombre, ya traducidos a todos los idiomas.",
  },
  {
    icon: ToggleRightIcon,
    title: "¿Se ha acabado? Un toque",
    text: "Quita un plato de la carta desde el móvil en un segundo y vuelve a ponerlo cuando quieras. El cambio se ve al momento.",
  },
  {
    icon: MonitorCheckIcon,
    title: "Con tu caja de siempre",
    text: "Funciona con cualquier TPV porque no se mete en él. No cambias de caja ni de forma de facturar: esto es solo tu carta.",
  },
  {
    icon: TimerIcon,
    title: "Alta en minutos y gratis",
    text: "Pon el nombre de tu local, añade tus platos y descarga tu QR. Sin instalar nada y sin pedirte la tarjeta.",
  },
];

/** Beneficios (design/landing.md §2): cuadrícula de Cards con iconos de lucide. */
export function Benefits() {
  return (
    <section aria-labelledby="beneficios-title" className="px-4 py-16 md:px-6 md:py-24">
      <div className="mx-auto max-w-6xl">
        <div className="mx-auto max-w-2xl text-center">
          <p className="text-sm font-medium text-muted-foreground">Características</p>
          <h2
            id="beneficios-title"
            className="mt-2 text-3xl font-semibold tracking-tight text-balance md:text-4xl"
          >
            Todo lo que necesita la carta de un bar. Nada más.
          </h2>
        </div>
        <ul className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {BENEFITS.map(({ icon: Icon, title, text }) => (
            <li key={title} className="flex">
              <Card className="w-full gap-0">
                <CardHeader className="gap-0">
                  <span className="flex size-10 items-center justify-center rounded-lg border bg-muted">
                    <Icon aria-hidden="true" className="size-5" />
                  </span>
                  <CardTitle className="mt-5 text-base">
                    <h3>{title}</h3>
                  </CardTitle>
                  <CardDescription className="mt-2 leading-6">{text}</CardDescription>
                </CardHeader>
              </Card>
            </li>
          ))}
          <li className="flex">
            <Card className="w-full gap-0 border-dashed bg-muted/40 shadow-none">
              <CardHeader className="gap-0">
                <span className="flex size-10 items-center justify-center rounded-lg border bg-background">
                  <UsersIcon aria-hidden="true" className="size-5" />
                </span>
                <CardTitle className="mt-5 text-base">
                  <h3>Tu equipo también puede</h3>
                </CardTitle>
                <CardDescription className="mt-2 leading-6">
                  Invita a tus camareros para que marquen lo que se acaba. Tú decides quién entra.
                </CardDescription>
              </CardHeader>
            </Card>
          </li>
        </ul>
      </div>
    </section>
  );
}

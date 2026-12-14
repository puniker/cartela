import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { COOKIES } from "@/components/marketing/legal";
import { MENU_LANG_COOKIE } from "@/lib/cookies";
import { HolderField, LegalPage } from "@/components/marketing/legal-page";
import {
  Table,
  TableBody,
  TableCaption,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";

export const metadata: Metadata = {
  title: { absolute: `Política de cookies · ${PRODUCT_NAME}` },
  description: `Qué cookies usa ${PRODUCT_NAME}: solo técnicas y de preferencia, sin analítica ni publicidad.`,
  alternates: { canonical: "/cookies" },
};

export default function CookiesPage() {
  return (
    <LegalPage
      title="Política de cookies"
      current="/cookies"
      summary="Solo usamos cookies propias y necesarias, como la de tu sesión o la del idioma de la carta. Nada de analítica, publicidad ni seguimiento."
    >
      <h2>1. Qué son las cookies</h2>
      <p>
        Las cookies son pequeños archivos que una web guarda en tu navegador
        para recordar información entre visitas, por ejemplo que has iniciado
        sesión o el idioma que prefieres.
      </p>

      <h2>2. Qué cookies usamos</h2>
      <p>
        {PRODUCT_NAME} usa únicamente cookies propias, técnicas o de
        preferencia, necesarias para prestar el servicio que solicitas.{" "}
        <strong>
          No usamos cookies de analítica, de publicidad ni de seguimiento, ni de
          terceros.
        </strong>
      </p>

      <p>
        Las estadísticas de visitas de la carta (cuántas veces se abre, en qué
        idioma tiene el móvil quien la abre y si llega por el QR o por un
        enlace) se cuentan{" "}
        <strong>
          sin cookies, sin almacenamiento del navegador (como{" "}
          <code>localStorage</code>) y sin datos personales
        </strong>
        : no guardamos la dirección IP ni ningún identificador de quien la
        abre, y el negocio solo ve cifras agregadas. Más detalles en la{" "}
        <Link href="/privacidad">política de privacidad</Link>.
      </p>

      <div className="mt-5 overflow-hidden rounded-lg border bg-card text-foreground">
        <Table className="min-w-xl">
          <TableCaption className="sr-only">Cookies que usa {PRODUCT_NAME}</TableCaption>
          <TableHeader className="bg-muted">
            <TableRow>
              <TableHead scope="col" className="px-3">Cookie</TableHead>
              <TableHead scope="col" className="px-3">Titular</TableHead>
              <TableHead scope="col" className="px-3">Finalidad</TableHead>
              <TableHead scope="col" className="px-3">Duración</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {COOKIES.map((cookie) => (
              <TableRow key={cookie.name} className="align-top hover:bg-transparent">
                <TableHead
                  scope="row"
                  className="h-auto p-3 align-top font-mono text-xs font-medium break-words whitespace-normal"
                >
                  {cookie.name}
                </TableHead>
                <TableCell className="p-3 align-top whitespace-normal">{cookie.owner}</TableCell>
                <TableCell className="p-3 align-top whitespace-normal">{cookie.purpose}</TableCell>
                <TableCell className="p-3 align-top whitespace-normal">{cookie.duration}</TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>

      <h2>3. Por qué no mostramos un aviso de consentimiento</h2>
      <p>
        El artículo 22.2 de la LSSI-CE y la guía de la Agencia Española de
        Protección de Datos sobre el uso de cookies eximen del consentimiento a
        las cookies estrictamente necesarias para prestar un servicio que el
        usuario ha solicitado expresamente, como mantener la sesión o recordar
        el idioma que ha elegido. Como solo usamos cookies de este tipo, no
        mostramos un banner de consentimiento. Si en el futuro añadimos otras
        cookies, te pediremos permiso antes de instalarlas y actualizaremos
        esta política.
      </p>

      <h2>4. Cómo gestionarlas o eliminarlas</h2>
      <p>
        Puedes borrar o bloquear las cookies desde la configuración de tu
        navegador. Si bloqueas las cookies de sesión no podrás entrar en el
        panel; si bloqueas <code>{MENU_LANG_COOKIE}</code>, la carta se mostrará en
        el idioma de tu navegador cada vez que la abras.
      </p>

      <h2>5. Más información</h2>
      <p>
        Para saber cómo tratamos tus datos personales, consulta la{" "}
        <Link href="/privacidad">política de privacidad</Link>. Para cualquier
        duda, escríbenos a <HolderField field="email" />.
      </p>
    </LegalPage>
  );
}

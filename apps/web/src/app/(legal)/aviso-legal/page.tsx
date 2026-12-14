import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { HolderField, LegalPage, Pending } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: { absolute: `Aviso legal · ${PRODUCT_NAME}` },
  description: `Aviso legal de ${PRODUCT_NAME}: titular, condiciones de uso, propiedad intelectual y responsabilidad.`,
  alternates: { canonical: "/aviso-legal" },
};

export default function AvisoLegalPage() {
  return (
    <LegalPage
      title="Aviso legal"
      current="/aviso-legal"
      summary={`${PRODUCT_NAME} sirve para publicar la carta digital de tu local. Lo que publicas es tuyo y respondes de ello, en especial de los precios, las traducciones y los alérgenos.`}
    >
      <h2>1. Titular del sitio web</h2>
      <p>
        En cumplimiento del artículo 10 de la Ley 34/2002, de 11 de julio, de
        servicios de la sociedad de la información y de comercio electrónico
        (LSSI-CE), se informa de los datos del titular de este sitio web y del
        servicio {PRODUCT_NAME}:
      </p>
      <ul>
        <li>
          <strong>Titular:</strong> <HolderField field="razonSocial" />
        </li>
        <li>
          <strong>NIF:</strong> <HolderField field="nif" />
        </li>
        <li>
          <strong>Domicilio:</strong> <HolderField field="domicilio" />
        </li>
        <li>
          <strong>Email de contacto:</strong> <HolderField field="email" />
        </li>
        <li>
          <strong>Datos registrales:</strong>{" "}
          <Pending>datos de inscripción en el Registro Mercantil, si aplica</Pending>
        </li>
      </ul>

      <h2>2. Objeto</h2>
      <p>
        {PRODUCT_NAME} es una plataforma web que permite a bares y restaurantes
        crear, mantener y publicar su carta digital en varios idiomas, indicar
        los alérgenos de cada plato y generar un código QR para que sus clientes
        la consulten desde el móvil sin instalar ninguna aplicación.
      </p>
      <p>
        {PRODUCT_NAME} no emite tickets ni facturas, no procesa cobros ni pagos
        y no sustituye ni se conecta al TPV del local. La facturación y el cobro
        siguen siendo responsabilidad exclusiva de cada negocio con sus propios
        medios.
      </p>

      <h2>3. Condiciones de uso</h2>
      <p>
        El acceso a la landing y a las cartas públicas es libre. Para gestionar
        una carta es necesario crear una cuenta. Al usar el servicio te
        comprometes a:
      </p>
      <ul>
        <li>Facilitar datos veraces y mantener tus credenciales en secreto.</li>
        <li>
          Publicar únicamente contenidos sobre los que tengas derechos (textos,
          logotipos, fotografías) y que no sean ilícitos, engañosos u ofensivos.
        </li>
        <li>
          Revisar que la información de tu carta es correcta, en particular los
          precios, las traducciones y los alérgenos que marcas en cada plato.
        </li>
        <li>
          No intentar acceder a datos de otros negocios ni comprometer la
          seguridad o el funcionamiento del servicio.
        </li>
      </ul>
      <p>
        El titular puede suspender o cancelar las cuentas que incumplan estas
        condiciones.
      </p>

      <h2>4. Propiedad intelectual e industrial</h2>
      <p>
        El software, el diseño, la marca {PRODUCT_NAME} y los textos propios del
        sitio pertenecen al titular o a sus licenciantes. Queda prohibida su
        reproducción, distribución o transformación sin autorización, salvo
        para el uso normal del servicio.
      </p>
      <p>
        Los contenidos que cada negocio publica en su carta (nombre, logotipo,
        platos, descripciones, fotografías y traducciones) son de ese negocio,
        que concede al titular la licencia necesaria para alojarlos y mostrarlos
        mientras use el servicio. Los textos de los 14 alérgenos los proporciona
        el sistema y no son editables.
      </p>

      <h2>5. Responsabilidad</h2>
      <p>
        Cada negocio es responsable de la exactitud de su carta, incluidos los
        precios, la disponibilidad de los platos, las traducciones y los
        alérgenos que declara, conforme al Reglamento (UE) 1169/2011 sobre la
        información alimentaria facilitada al consumidor.
      </p>
      <p>
        El titular trabaja para que el servicio esté disponible y funcione
        correctamente, pero no garantiza la ausencia de interrupciones o errores
        y no responde de los daños derivados de un uso indebido del servicio ni
        de los contenidos publicados por los negocios. Los enlaces a sitios de
        terceros se ofrecen solo a título informativo.
      </p>

      <h2>6. Protección de datos y cookies</h2>
      <p>
        El tratamiento de datos personales se explica en la{" "}
        <Link href="/privacidad">política de privacidad</Link> y el uso de
        cookies, en la <Link href="/cookies">política de cookies</Link>.
      </p>

      <h2>7. Ley aplicable y jurisdicción</h2>
      <p>
        Este aviso legal se rige por la legislación española. Para cualquier
        controversia, las partes se someten a los juzgados y tribunales que
        correspondan conforme a la ley; cuando el usuario sea un profesional,
        a los del domicilio del titular, salvo que la norma aplicable disponga
        otra cosa.
      </p>
    </LegalPage>
  );
}

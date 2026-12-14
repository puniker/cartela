import type { Metadata } from "next";
import Link from "next/link";
import { PRODUCT_NAME } from "@/components/marketing/brand";
import { HolderField, LegalPage, Pending } from "@/components/marketing/legal-page";

export const metadata: Metadata = {
  title: { absolute: `Política de privacidad · ${PRODUCT_NAME}` },
  description: `Cómo trata ${PRODUCT_NAME} los datos personales de los negocios, de su personal y de quienes consultan una carta.`,
  alternates: { canonical: "/privacidad" },
};

export default function PrivacidadPage() {
  return (
    <LegalPage
      title="Política de privacidad"
      current="/privacidad"
      summary="Guardamos lo justo para que tu cuenta y tu carta funcionen. No vendemos datos. Tus clientes no se registran ni nos dan datos personales al leer la carta."
    >
      <p>
        Esta política explica qué datos personales tratamos en {PRODUCT_NAME},
        para qué, con qué base jurídica y cómo puedes ejercer tus derechos,
        conforme al Reglamento (UE) 2016/679 (RGPD) y a la Ley Orgánica 3/2018
        (LOPDGDD).
      </p>

      <h2>1. Responsable del tratamiento</h2>
      <ul>
        <li>
          <strong>Responsable:</strong> <HolderField field="razonSocial" />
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
      </ul>

      <h2>2. Qué datos tratamos y para qué</h2>

      <h3>2.1 Cuenta del negocio (dueño)</h3>
      <p>
        Email, contraseña (guardada con un algoritmo de hash irreversible, nunca
        en claro) o, si entras con Google, el email y el identificador de cuenta
        que Google nos facilita. También los datos del local: nombre, dirección web de la carta,
        logotipo, ubicación si la indicas y el contenido de la carta.
      </p>
      <p>
        <strong>Finalidad:</strong> crear y gestionar tu cuenta, permitirte
        editar la carta, generar el código QR y enviarte comunicaciones del
        servicio (verificación de email, recuperación de contraseña).
      </p>

      <h3>2.2 Cuentas del personal</h3>
      <p>
        Email del miembro del personal al que el dueño invita y, cuando acepta,
        los datos de su cuenta (como en el punto anterior) y su rol en el
        negocio.
      </p>
      <p>
        <strong>Finalidad:</strong> enviar la invitación, dar acceso al panel con
        los permisos de su rol y permitir al dueño revocar ese acceso.
      </p>

      <h3>2.3 Carta pública</h3>
      <p>
        Quien consulta una carta escaneando el QR no necesita cuenta ni nos da
        datos personales. Solo se guarda en su navegador el idioma elegido (ver
        la <Link href="/cookies">política de cookies</Link>) y, como en cualquier
        web, nuestros proveedores de alojamiento registran datos técnicos de
        las peticiones (dirección IP, navegador, fecha y hora) para servir la
        página y protegerla frente a abusos.
      </p>
      <p>
        <strong>Estadísticas de visitas.</strong> Cada vez que alguien abre una
        carta contamos la apertura, para que el negocio sepa cuántas veces se
        consulta. De cada apertura solo guardamos el negocio, la fecha y la
        hora, el idioma principal del móvil (por ejemplo, «en») y si se ha
        llegado escaneando el QR o desde un enlace. No guardamos la dirección
        IP, el navegador ni ningún identificador de quien la abre, no usamos
        cookies ni almacenamiento del navegador para contar y no seguimos a
        nadie entre visitas: el negocio solo ve cifras agregadas. La dirección
        IP se usa únicamente en memoria, en el momento, para limitar abusos, y
        no se conserva.
      </p>
      <p>
        Los contenidos de la carta (nombre del local, platos, precios, fotos y
        logotipo) son públicos por decisión del negocio, que puede modificarlos
        o retirarlos en cualquier momento.
      </p>

      <h3>2.4 Seguridad del servicio</h3>
      <p>
        Registros técnicos de acceso y uso del panel para detectar y evitar
        accesos no autorizados, fraudes o fallos.
      </p>

      <h2>3. Base jurídica</h2>
      <ul>
        <li>
          <strong>Ejecución del contrato</strong> (art. 6.1.b RGPD): cuenta del
          negocio, cuentas del personal y publicación de la carta, que son
          necesarias para prestar el servicio que el negocio ha solicitado.
        </li>
        <li>
          <strong>Interés legítimo</strong> (art. 6.1.f RGPD): envío de la
          invitación al personal a petición del dueño, registros técnicos y
          seguridad del servicio.
        </li>
        <li>
          <strong>Cumplimiento de obligaciones legales</strong> (art. 6.1.c
          RGPD): atender requerimientos de autoridades cuando proceda.
        </li>
      </ul>
      <p>
        No usamos tus datos para publicidad, no hacemos perfiles y no los
        vendemos ni cedemos a terceros, salvo obligación legal.
      </p>

      <h2>4. Dónde se guardan los datos y encargados del tratamiento</h2>
      <p>
        Los datos de las cuentas, de los negocios y de las cartas (incluidas
        las imágenes) y la autenticación se gestionan en un servidor propio del
        responsable (servidor de aplicación y base de datos), ubicado en España.{" "}
        <Pending>confirmar ubicación y medidas de copia de seguridad</Pending>
      </p>
      <p>
        Además, para prestar el servicio usamos proveedores que tratan datos por
        cuenta nuestra, con contrato de encargo conforme al artículo 28 del RGPD:
      </p>
      <ul>
        <li>
          <strong>Vercel</strong> (alojamiento de la aplicación web), con las
          funciones de servidor desplegadas en una región de la Unión Europea.
        </li>
        <li>
          <strong>Resend</strong> (envío de los emails transaccionales de la
          cuenta: verificación del email y recuperación de la contraseña).
        </li>
      </ul>
      <p>
        Algunos de estos proveedores pertenecen a grupos con sede en Estados
        Unidos o usan redes de distribución global, por lo que podría haber
        accesos desde fuera del Espacio Económico Europeo. En ese caso, las
        transferencias se amparan en el Marco de Privacidad de Datos UE-EE. UU.
        o en las cláusulas contractuales tipo de la Comisión Europea.{" "}
        <Pending>confirmar con cada proveedor la garantía aplicable</Pending>
      </p>
      <p>
        El acceso con Google es opcional. Si inicias sesión con Google, Google
        trata tus datos como responsable independiente según su propia política
        de privacidad.
      </p>

      <h2>5. Conservación</h2>
      <ul>
        <li>
          Datos de la cuenta y del negocio: mientras la cuenta esté activa. Si
          la eliminas, se borran en un plazo máximo de{" "}
          <Pending>plazo de borrado tras la baja</Pending>, salvo lo que deba
          conservarse bloqueado para atender posibles responsabilidades legales.
        </li>
        <li>
          Invitaciones al personal: hasta que se aceptan, caducan o el dueño las
          revoca.
        </li>
        <li>
          Registros técnicos: el tiempo imprescindible para la seguridad del
          servicio <Pending>plazo de conservación de registros</Pending>.
        </li>
      </ul>

      <h2>6. Tus derechos</h2>
      <p>
        Puedes ejercer los derechos de acceso, rectificación, supresión,
        oposición, limitación del tratamiento y portabilidad escribiendo a{" "}
        <HolderField field="email" />, indicando qué derecho quieres ejercer.
        Si es necesario para verificar tu identidad, te pediremos información
        adicional. Muchos datos (los del local y la carta) los puedes corregir
        directamente desde el panel.
      </p>
      <p>
        Si un miembro del personal quiere ejercer sus derechos sobre los datos
        que gestiona el negocio para el que trabaja, también puede dirigirse a
        ese negocio.
      </p>
      <p>
        Si consideras que no hemos atendido correctamente tu solicitud, puedes
        presentar una reclamación ante la Agencia Española de Protección de
        Datos (AEPD) en{" "}
        <a href="https://www.aepd.es" rel="noopener noreferrer">
          www.aepd.es
        </a>
        .
      </p>

      <h2>7. Seguridad</h2>
      <p>
        Aplicamos medidas técnicas y organizativas adecuadas: conexiones
        cifradas, contraseñas cifradas, sesión en cookies protegidas y
        aislamiento de los datos de cada negocio en la base de datos, de forma
        que ningún negocio puede ver ni modificar los datos de otro.
      </p>

      <h2>8. Menores</h2>
      <p>
        El panel está dirigido a profesionales de la hostelería mayores de
        edad. No recogemos de forma consciente datos de menores.
      </p>

      <h2>9. Cambios en esta política</h2>
      <p>
        Si cambiamos esta política, actualizaremos la fecha que aparece al
        principio y, si el cambio es relevante, lo comunicaremos a los
        usuarios con cuenta.
      </p>
    </LegalPage>
  );
}

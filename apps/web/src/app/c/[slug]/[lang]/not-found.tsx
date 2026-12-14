import { SearchXIcon } from "lucide-react";

import { MenuStatusPage } from "@/components/public-menu/menu-status-page";

import { UnpublishedMenuOr } from "./_components/unpublished-slot";

/**
 * 404 de la carta pública:
 * - carta oculta desde Ajustes (`unpublished`): «Carta no disponible» (Lc0Uc) con el nombre, el
 *   logo y el color del local, que prepara `layout.tsx` (este fichero no recibe `params`);
 * - en otro caso (estado «Dirección no existe», ozeHl): slug inexistente, slug antiguo sin
 *   redirección o URL inválida.
 */
export default function PublicMenuNotFound() {
  return (
    <UnpublishedMenuOr
      fallback={
        <MenuStatusPage
          icon={<SearchXIcon strokeWidth={1.75} />}
          title="Esta carta no existe"
          description="Revisa el código QR o pregunta al personal. Puede que el local haya cambiado de dirección."
          english="This menu doesn't exist. Check the QR code or ask the staff."
        />
      }
    />
  );
}

import Link from "next/link";
import { SearchXIcon } from "lucide-react";

import { MenuStatusPage } from "@/components/public-menu/menu-status-page";
import { Button } from "@/components/ui/button";

/** 404 de la carta pública (slug inexistente, negocio no publicado o URL inválida). */
export default function PublicMenuNotFound() {
  return (
    <MenuStatusPage
      icon={<SearchXIcon />}
      title="Esta carta no existe o ya no está disponible."
      titleEn="This menu doesn't exist or is no longer available."
    >
      <Button asChild variant="outline">
        <Link href="/" prefetch={false}>
          Ir al inicio <span lang="en">· Home</span>
        </Link>
      </Button>
    </MenuStatusPage>
  );
}

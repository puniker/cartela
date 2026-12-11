import { cookies } from "next/headers";

import { Separator } from "@/components/ui/separator";
import { SidebarInset, SidebarProvider, SidebarTrigger } from "@/components/ui/sidebar";
import { isAdminRole } from "@/lib/auth/roles";
import { requireCurrentBusiness } from "@/lib/auth/session";

import { AppSidebar } from "./_components/app-sidebar";
import { navItemsFor } from "./_components/nav-items";
import { PanelBreadcrumb } from "./_components/panel-breadcrumb";

// Panel: siempre por petición (sesión en cookies). Ruta bloqueante a propósito.
export const instant = false;

/** Cookie que escribe el Sidebar de shadcn al plegarlo o desplegarlo en escritorio. */
const SIDEBAR_COOKIE = "sidebar_state";

export default async function PanelLayout({ children }: LayoutProps<"/panel">) {
  const current = await requireCurrentBusiness("/panel");
  const defaultOpen = (await cookies()).get(SIDEBAR_COOKIE)?.value !== "false";
  const items = navItemsFor(current.isAdmin);
  const businesses = current.memberships.map((m) => ({
    id: m.business.id,
    name: m.business.name,
    logoPath: m.business.logo_path,
    isAdmin: isAdminRole(m.role),
  }));

  return (
    <>
      <a
        href="#contenido"
        className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-md focus:bg-background focus:p-3 focus:text-foreground focus:ring-[3px] focus:ring-ring"
      >
        Saltar al contenido
      </a>
      <SidebarProvider defaultOpen={defaultOpen} className="print:[&_[data-slot=sidebar-gap]]:hidden">
        <AppSidebar
          items={items}
          businesses={businesses}
          currentBusinessId={current.business.id}
          email={current.user.email}
          isAdmin={current.isAdmin}
        />
        <SidebarInset>
          <header className="sticky top-0 z-10 flex h-14 shrink-0 items-center gap-2 border-b bg-background px-4 print:hidden">
            <SidebarTrigger className="-ml-1 size-11 md:size-7" />
            <Separator orientation="vertical" className="mr-2 data-[orientation=vertical]:h-4" />
            <PanelBreadcrumb />
          </header>
          <div id="contenido" tabIndex={-1} className="flex flex-1 flex-col p-4 outline-none md:p-6 print:p-0">
            <div className="mx-auto w-full max-w-6xl">{children}</div>
          </div>
        </SidebarInset>
      </SidebarProvider>
    </>
  );
}

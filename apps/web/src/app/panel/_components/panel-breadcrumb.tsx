"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Fragment } from "react";

import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";

import { isNavItemActive, PANEL_NAV } from "./nav-items";

/** Ruta del panel en la cabecera: «Inicio › Sección». En móvil solo la sección. */
export function PanelBreadcrumb() {
  const pathname = usePathname();
  const home = PANEL_NAV[0]!;
  const section = PANEL_NAV.find((item) => item.href !== home.href && isNavItemActive(pathname, item.href));
  const isSectionRoot = section ? pathname === section.href : false;

  return (
    <Breadcrumb>
      <BreadcrumbList>
        {section ? (
          <Fragment>
            <BreadcrumbItem className="hidden md:inline-flex">
              <BreadcrumbLink asChild>
                <Link href={home.href}>{home.label}</Link>
              </BreadcrumbLink>
            </BreadcrumbItem>
            <BreadcrumbSeparator className="hidden md:block" />
            <BreadcrumbItem>
              {isSectionRoot ? (
                <BreadcrumbPage>{section.label}</BreadcrumbPage>
              ) : (
                <BreadcrumbLink asChild>
                  <Link href={section.href} className="inline-flex min-h-11 items-center md:min-h-0">
                    {section.label}
                  </Link>
                </BreadcrumbLink>
              )}
            </BreadcrumbItem>
          </Fragment>
        ) : (
          <BreadcrumbItem>
            <BreadcrumbPage>{home.label}</BreadcrumbPage>
          </BreadcrumbItem>
        )}
      </BreadcrumbList>
    </Breadcrumb>
  );
}

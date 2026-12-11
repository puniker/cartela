import type { ReactNode } from "react";

import { AuthShell } from "@/app/(auth)/_components/auth-shell";

export default function InvitationLayout({ children }: { children: ReactNode }) {
  return <AuthShell>{children}</AuthShell>;
}

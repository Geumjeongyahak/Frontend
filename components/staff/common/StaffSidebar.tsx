"use client";

import { StaffSidebar as StaffSidebarWidget } from "@fsd/widgets/navigation/staff-sidebar";
import { canAccessAdmin } from "@fsd/entities/organization/user";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function StaffSidebar({ mode = "accordion" }: { mode?: "accordion" | "expanded" }) {
  const { status, user } = useAuthSession();
  return <StaffSidebarWidget mode={mode} hasAdminAccess={canAccessAdmin(status, user?.role)} />;
}

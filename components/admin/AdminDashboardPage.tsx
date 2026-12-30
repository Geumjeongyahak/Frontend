"use client";

import { AdminDashboardContent } from "@fsd/_pages/admin/dashboard";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function AdminDashboardPage() {
  const session = useAuthSession();
  return <AdminDashboardContent session={session} />;
}

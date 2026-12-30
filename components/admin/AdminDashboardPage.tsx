"use client";

import { AdminDashboardContent } from "@fsd/_pages/admin/dashboard";
import { useAuthSession } from "@fsd/_app/session";

export default function AdminDashboardPage() {
  const session = useAuthSession();
  return <AdminDashboardContent session={session} />;
}

"use client";

import { AdminDashboardContent } from "@fsd/_pages/admin/dashboard";
import { useAuthSession } from "../../session";

export default function AdminDashboardPage() {
  const session = useAuthSession();
  return <AdminDashboardContent session={session} />;
}

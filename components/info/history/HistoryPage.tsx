"use client";

import { SchoolHistoryPage } from "@fsd/_pages/public/school-history";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function HistoryPage() {
  const { status, user } = useAuthSession();
  return <SchoolHistoryPage isAdmin={status === "authenticated" && user?.role === "ADMIN"} />;
}

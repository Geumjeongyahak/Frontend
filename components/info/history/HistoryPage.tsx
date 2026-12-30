"use client";

import { SchoolHistoryPage } from "@fsd/_pages/public/school-history";
import { useAuthSession } from "@fsd/_app/session";

export default function HistoryPage() {
  const { status, user } = useAuthSession();
  return <SchoolHistoryPage isAdmin={status === "authenticated" && user?.role === "ADMIN"} />;
}

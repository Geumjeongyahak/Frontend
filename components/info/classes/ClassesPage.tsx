"use client";

import { SchoolClassesPage } from "@fsd/_pages/public/school-classes";
import { useAuthSession } from "@/hooks/useAuthSession";

export default function ClassesPage() {
  const { status, user } = useAuthSession();
  return <SchoolClassesPage isAdmin={status === "authenticated" && user?.role === "ADMIN"} />;
}

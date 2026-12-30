"use client";

import { SchoolDepartmentsPage } from "@fsd/_pages/public/school-departments";
import { useAuthSession } from "@fsd/_app/session";

export default function DepartmentsPage() {
  const { status, user } = useAuthSession();
  return <SchoolDepartmentsPage isAdmin={status === "authenticated" && user?.role === "ADMIN"} />;
}

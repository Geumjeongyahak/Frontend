"use client";

import { SchoolDepartmentsPage } from "@fsd/_pages/public/school-departments";
import { useAuthSession } from "../../session";

export default function DepartmentsPage() {
  const { status, user } = useAuthSession();
  return <SchoolDepartmentsPage isAdmin={status === "authenticated" && user?.role === "ADMIN"} />;
}

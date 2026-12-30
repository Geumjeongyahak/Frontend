"use client";

import { AdminLessonExchangeRequestsListPanel } from "./AdminLessonExchangeRequestsListPanel";
import { useAdminLessonExchangeRequests } from "../model/useAdminLessonExchangeRequests";

export function AdminLessonExchangeSection() {
  const viewModel = useAdminLessonExchangeRequests();

  return <AdminLessonExchangeRequestsListPanel viewModel={viewModel} />;
}

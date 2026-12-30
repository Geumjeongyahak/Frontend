"use client";

import type { ComponentProps } from "react";
import { DeleteConfirmDialog } from "@fsd/shared/ui/admin-controls";

type Props = Omit<ComponentProps<typeof DeleteConfirmDialog>, "title" | "titleId"> & {
  title?: string;
};

export function AdminLessonDeleteConfirmModal({ title = "수업 삭제", ...props }: Props) {
  return <DeleteConfirmDialog {...props} title={title} titleId="lesson-delete-title" />;
}

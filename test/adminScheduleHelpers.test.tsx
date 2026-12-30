import { cleanup, render, screen, fireEvent } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { getLessonMonthRange } from "@fsd/widgets/admin/timetable-management";
import { normalizeLessonTimeForApi } from "@fsd/entities/learning/lesson";
import { DeleteConfirmDialog } from "@fsd/shared/ui/admin-controls";

afterEach(cleanup);
it("uses inclusive calendar month limits", () => {
  expect(getLessonMonthRange(2024, 2)).toEqual({ from: "2024-02-01", to: "2024-02-29" });
  expect(getLessonMonthRange(2026, 12)).toEqual({ from: "2026-12-01", to: "2026-12-31" });
});
it.each([
  [" 19:00 ", "19:00:00"],
  ["19:00:12", "19:00:12"],
  [" ", ""],
  [" 8:10 ", "8:10"],
])("preserves the lesson time contract for %s", (source, want) =>
  expect(normalizeLessonTimeForApi(source)).toBe(want),
);
it("focuses cancel and blocks the buttons while deleting", () => {
  const props = {
    open: true,
    title: "시간표 칸 초기화",
    titleId: "lesson-delete-title",
    isPending: false,
    onConfirm: vi.fn(),
    onCancel: vi.fn(),
    message: "테스트 수업",
  };
  const { rerender } = render(<DeleteConfirmDialog {...props} />);
  const cancel = screen.getByRole("button", { name: "취소" });
  expect(document.activeElement).toBe(cancel);
  fireEvent.click(cancel);
  fireEvent.click(screen.getByRole("button", { name: "삭제" }));
  rerender(<DeleteConfirmDialog {...props} isPending />);
  fireEvent.click(cancel);
  fireEvent.click(screen.getByRole("button", { name: "삭제 중..." }));
  expect(props.onCancel).toHaveBeenCalledTimes(1);
  expect(props.onConfirm).toHaveBeenCalledTimes(1);
  rerender(<DeleteConfirmDialog {...props} open={false} />);
  expect(screen.queryByRole("dialog")).toBeNull();
});

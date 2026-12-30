import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { MobileStudentAttendanceList } from "@fsd/features/attendance/record-student-attendance";

afterEach(cleanup);

function createProps() {
  return {
    entries: [
      { key: "1", studentId: 1, name: "김학생", status: "PRESENT" as const },
      { key: "2", name: "", status: "ABSENT" as const },
    ],
    isEditing: false,
    onChangeName: vi.fn(),
    onChangeStatus: vi.fn(),
    onDelete: vi.fn(),
    onAdd: vi.fn(),
  };
}

describe("MobileStudentAttendanceList", () => {
  it("shows names, fallback names and statuses without editing controls", () => {
    const props = createProps();
    render(<MobileStudentAttendanceList {...props} disabled />);
    const list = screen.getByRole("list", { name: "학생 출석 목록" });
    expect(within(list).getByText("김학생")).toBeTruthy();
    expect(within(list).getByText("학생 2")).toBeTruthy();
    expect(screen.getByLabelText("김학생 출석 상태")).toHaveProperty("value", "PRESENT");
    expect(screen.getByLabelText("학생 2 출석 상태")).toHaveProperty("disabled", true);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("forwards editing changes and add/delete indices", () => {
    const props = createProps();
    render(<MobileStudentAttendanceList {...props} isEditing />);
    fireEvent.change(screen.getByLabelText("2번 학생 이름"), { target: { value: "이학생" } });
    fireEvent.change(screen.getByLabelText("김학생 출석 상태"), { target: { value: "LATE" } });
    fireEvent.click(screen.getByLabelText("학생 2 삭제"));
    fireEvent.click(screen.getByLabelText("학생 항목 추가"));
    expect(props.onChangeName).toHaveBeenCalledWith(1, "이학생");
    expect(props.onChangeStatus).toHaveBeenCalledWith(0, "LATE");
    expect(props.onDelete).toHaveBeenCalledWith(1);
    expect(props.onAdd).toHaveBeenCalledOnce();
  });

  it("shows the empty state and only offers add in editing mode", () => {
    const props = { ...createProps(), entries: [] };
    const { rerender } = render(<MobileStudentAttendanceList {...props} />);
    expect(screen.getByText("출석을 기록할 학생이 없습니다.")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    rerender(<MobileStudentAttendanceList {...props} isEditing disabled />);
    expect(screen.getByLabelText("학생 항목 추가")).toHaveProperty("disabled", true);
  });
});

import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import PhoneBookPage from "@/components/staff/archive/phone-book/PhoneBookPage";

const api = vi.hoisted(() => ({
  classrooms: vi.fn(),
  students: vi.fn(),
  teachers: vi.fn(),
}));
vi.mock("@fsd/entities/organization/classroom", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/classroom")>()),
  getClassrooms: api.classrooms,
}));
vi.mock("@fsd/entities/organization/student", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/student")>()),
  getStudents: api.students,
}));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  getTeacherContacts: api.teachers,
}));

let client: QueryClient;
beforeEach(() => {
  vi.resetAllMocks();
  api.classrooms.mockResolvedValue({
    content: [{ id: 2, name: "해반" }, { id: 1, name: "가반" }, { name: "미지정반" }],
  });
  api.students.mockImplementation(async ({ classroomId }: { classroomId: number }) =>
    classroomId === 1
      ? [
          { id: 12, name: "나학생", phoneNumber: "222" },
          { id: 11, name: "가학생", phoneNumber: "111" },
        ]
      : [],
  );
  api.teachers.mockResolvedValue([
    { id: 21, name: "나교사", classroomName: " 가반 ", phoneNumber: "333" },
    { id: 22, name: "가교사", classroomName: "가반", phoneNumber: "444" },
    { name: "미지정교사", classroomName: " " },
  ]);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
});
afterEach(() => {
  cleanup();
  client.clear();
});
function openPage() {
  return render(
    <QueryClientProvider client={client}>
      <PhoneBookPage />
    </QueryClientProvider>,
  );
}

it("반별 교원과 재학생을 조회하고 각각 펼치거나 접는다", async () => {
  openPage();
  const teachers = within(screen.getByRole("region", { name: "교사 연락망" }));
  const students = within(screen.getByRole("region", { name: "학생 연락망" }));
  const teacherClass = await teachers.findByRole("button", { name: "가반" });
  const studentClass = await students.findByRole("button", { name: "가반" });
  expect(teacherClass.getAttribute("aria-expanded")).toBe("false");
  expect(studentClass.getAttribute("aria-expanded")).toBe("false");
  expect(api.classrooms).toHaveBeenCalledWith({ page: 0, size: 100 });
  expect(api.students.mock.calls).toEqual([
    [{ classroomId: 2, status: "ENROLLED" }],
    [{ classroomId: 1, status: "ENROLLED" }],
  ]);
  expect(api.teachers).toHaveBeenCalledTimes(1);
  fireEvent.click(teacherClass);
  expect(teachers.getByText("가교사")).toBeTruthy();
  expect(teachers.getByText("444")).toBeTruthy();
  expect(students.queryByText("가학생")).toBeNull();
  fireEvent.click(studentClass);
  expect(students.getByText("가학생")).toBeTruthy();
  expect(students.getByText("111")).toBeTruthy();
  fireEvent.click(studentClass);
  expect(students.queryByText("가학생")).toBeNull();
  expect(teacherClass.getAttribute("aria-expanded")).toBe("true");
  fireEvent.click(await teachers.findByRole("button", { name: "미지정" }));
  expect(teachers.getByText("미지정교사")).toBeTruthy();
});

it("빈 조회 결과는 빈 연락망으로 표시한다", async () => {
  api.classrooms.mockResolvedValue({ content: [] });
  api.teachers.mockResolvedValue([]);
  openPage();
  await waitFor(() => expect(api.teachers).toHaveBeenCalled());
  await waitFor(() => expect(api.classrooms).toHaveBeenCalled());
  await waitFor(() => expect(client.isFetching()).toBe(0));
  expect(
    screen.getByRole("region", { name: "교사 연락망" }).querySelectorAll("button"),
  ).toHaveLength(0);
  expect(
    screen.getByRole("region", { name: "학생 연락망" }).querySelectorAll("button"),
  ).toHaveLength(0);
  expect(api.students).not.toHaveBeenCalled();
});

import "./setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { toast } from "react-toastify";
import { afterEach, beforeEach, expect, it, vi } from "vitest";

import { setAccessToken } from "@/api/client/tokenStorage";
import { AdminTeacherApplicationsSection } from "@/components/admin/teacher-applications/AdminTeacherApplicationsSection";
import TeacherApplyFormPage from "@/components/apply/TeacherApplyFormPage";
import TeacherApplyStatusPage from "@/components/apply/TeacherApplyStatusPage";
import { useAuthSession } from "@/hooks/useAuthSession";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: vi.fn() }));
vi.mock("react-toastify", () => ({ toast: { error: vi.fn() } }));

const endpoint = API_BASE_URL + "/api/v1/teacher-applications";
const admin = API_BASE_URL + "/api/v1/admin/teacher-applications";
const application = {
  id: 12,
  applicantId: 34,
  applicantName: "합성 지원자",
  preferredSubjectId: 7,
  preferredSubjectName: "국어",
  status: "PENDING",
};
let client: QueryClient;

beforeEach(() => {
  navigation.replace.mockClear();
  vi.mocked(toast.error).mockClear();
  setAccessToken(VALID_ACCESS_TOKEN);
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user: {
      name: "합성 지원자",
      birthDate: "1990-01-01",
      phoneNumber: "010-0000-0000",
      email: "applicant@example.test",
    },
  } as ReturnType<typeof useAuthSession>);
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

function mount(page: React.ReactNode) {
  render(<QueryClientProvider client={client}>{page}</QueryClientProvider>);
}

it("redirects unauthenticated applicants without fetching their application", async () => {
  const fetchMy = vi.fn();
  server.use(
    http.get(endpoint + "/me", () => {
      fetchMy();
      return HttpResponse.json({ exists: false });
    }),
  );
  vi.mocked(useAuthSession).mockReturnValue({
    status: "unauthenticated",
    user: null,
  } as ReturnType<typeof useAuthSession>);
  mount(<TeacherApplyStatusPage />);
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
  expect(fetchMy).not.toHaveBeenCalled();
});

it("blocks another application while pending or approved", async () => {
  server.use(
    http.get(endpoint + "/me", () => HttpResponse.json({ exists: true, application })),
    http.get(endpoint + "/available-schedules", () => HttpResponse.json([])),
  );
  mount(<TeacherApplyFormPage />);
  expect(await screen.findByRole("status", { name: "" })).toBeTruthy();
  expect((screen.getByRole("button", { name: "제출" }) as HTMLButtonElement).disabled).toBe(true);
});

it("keeps the application draft and reports a failed submission", async () => {
  const submitted = vi.fn();
  server.use(
    http.get(endpoint + "/me", () => HttpResponse.json({ exists: false })),
    http.get(endpoint + "/available-schedules", () =>
      HttpResponse.json([{ scheduleKey: "fixture", subjectIds: [7], dayOfWeek: "MONDAY" }]),
    ),
    http.post(endpoint, async ({ request }) => {
      submitted(await request.json());
      return HttpResponse.json({ message: "실패" }, { status: 500 });
    }),
  );
  mount(<TeacherApplyFormPage />);
  await screen.findByRole("combobox", { name: "지원 희망하는 과목과 요일" });
  const change = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change("주소", " 합성 주소 ");
  change("최종 학력 및 전공", " 합성 학력 ");
  change(/관심을 가지게 된 동기/, " 합성 동기 ");
  change(/어떠한 선생님/, " 합성 목표 ");
  change(/나눔.*의미/, " 합성 답변 ");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(toast.error).toHaveBeenCalled());
  expect(submitted).toHaveBeenCalledWith(
    expect.objectContaining({
      address: "합성 주소",
      preferredSubjectId: 7,
      meaningOfSharing: "합성 답변",
    }),
  );
  expect((screen.getByLabelText("주소") as HTMLInputElement).value).toBe(" 합성 주소 ");
  expect(navigation.replace).not.toHaveBeenCalled();
});

it("only offers cancellation for pending applications and retains detail on failure", async () => {
  const cancel = vi.fn();
  server.use(
    http.get(endpoint + "/me", () => HttpResponse.json({ exists: true, application })),
    http.delete(endpoint + "/12", () => {
      cancel();
      return HttpResponse.json({}, { status: 500 });
    }),
  );
  mount(<TeacherApplyStatusPage />);
  fireEvent.click(await screen.findByRole("button", { name: /국어 수업/ }));
  fireEvent.click(screen.getByRole("button", { name: "교원 신청 취소" }));
  await waitFor(() => expect(cancel).toHaveBeenCalledTimes(1));
  await waitFor(() =>
    expect(
      (screen.getByRole("button", { name: "교원 신청 취소" }) as HTMLButtonElement).disabled,
    ).toBe(false),
  );
  expect(screen.getByText("신청일")).toBeTruthy();
});

it("does not offer cancellation for an approved application", async () => {
  server.use(
    http.get(endpoint + "/me", () =>
      HttpResponse.json({ exists: true, application: { ...application, status: "APPROVED" } }),
    ),
  );
  mount(<TeacherApplyStatusPage />);
  fireEvent.click(await screen.findByRole("button", { name: /국어 수업/ }));
  expect(screen.queryByRole("button", { name: "교원 신청 취소" })).toBeNull();
});

function mockAdmin(detail = application) {
  server.use(
    http.get(admin, () => HttpResponse.json({ content: [detail] })),
    http.get(admin + "/12", () => HttpResponse.json(detail)),
  );
}

it("approves before changing the applicant role", async () => {
  const calls: unknown[] = [];
  mockAdmin();
  server.use(
    http.patch(admin + "/12/approve", async ({ request }) => {
      calls.push(["approve", await request.json()]);
      return HttpResponse.json({ ...application, status: "APPROVED" });
    }),
    http.patch(API_BASE_URL + "/api/v1/users/34", async ({ request }) => {
      calls.push(["user", await request.json()]);
      return HttpResponse.json({ id: 34, role: "VOLUNTEER" });
    }),
  );
  mount(<AdminTeacherApplicationsSection />);
  fireEvent.click(await screen.findByText("합성 지원자"));
  fireEvent.click(await screen.findByRole("button", { name: "승인" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "확인" }), {
    clientX: 100,
  });
  await waitFor(() => expect(calls).toHaveLength(2));
  expect(calls).toEqual([
    ["approve", expect.objectContaining({ assignedSubjectIds: [7], note: "관리자 승인" })],
    ["user", { role: "VOLUNTEER" }],
  ]);
});

it("requires a rejection note and retains it when the request fails", async () => {
  const reject = vi.fn();
  mockAdmin();
  server.use(
    http.patch(admin + "/12/reject", async ({ request }) => {
      reject(await request.json());
      return HttpResponse.json({}, { status: 403 });
    }),
  );
  mount(<AdminTeacherApplicationsSection />);
  fireEvent.click(await screen.findByText("합성 지원자"));
  fireEvent.click(await screen.findByRole("button", { name: "반려" }));
  expect((screen.getByRole("button", { name: "확인" }) as HTMLButtonElement).disabled).toBe(true);
  fireEvent.change(screen.getByPlaceholderText("검토 메모를 입력해 주세요."), {
    target: { value: " 합성 사유 " },
  });
  fireEvent.click(screen.getByRole("button", { name: "확인" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "확인" }), {
    clientX: 100,
  });
  await waitFor(() => expect(reject).toHaveBeenCalledWith({ note: "합성 사유" }));
  await waitFor(() =>
    expect(
      (
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "확인",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  expect(
    (screen.getByPlaceholderText("검토 메모를 입력해 주세요.") as HTMLTextAreaElement).value,
  ).toBe(" 합성 사유 ");
});

it("hides review actions for completed applications", async () => {
  mockAdmin({ ...application, status: "APPROVED" });
  mount(<AdminTeacherApplicationsSection />);
  fireEvent.click(await screen.findByText("합성 지원자"));
  await screen.findByText("신청 정보");
  await waitFor(() => expect(screen.getAllByText("승인").length).toBeGreaterThan(0));
  expect(screen.queryByRole("button", { name: "승인" })).toBeNull();
  expect(screen.queryByRole("button", { name: "반려" })).toBeNull();
});

it("refreshes the status and closes the detail after cancellation", async () => {
  let cancelled = false;
  server.use(
    http.get(endpoint + "/me", () =>
      HttpResponse.json({
        exists: true,
        application: { ...application, status: cancelled ? "CANCELLED" : "PENDING" },
      }),
    ),
    http.delete(endpoint + "/12", () => {
      cancelled = true;
      return new HttpResponse(null, { status: 204 });
    }),
  );
  mount(<TeacherApplyStatusPage />);
  fireEvent.click(await screen.findByRole("button", { name: /국어 수업/ }));
  fireEvent.click(screen.getByRole("button", { name: "교원 신청 취소" }));
  expect(await screen.findByRole("button", { name: /국어 수업.*취소/ })).toBeTruthy();
  expect(screen.queryByRole("button", { name: "교원 신청 취소" })).toBeNull();
});

it("does not change the user role when approval is denied", async () => {
  const approve = vi.fn();
  const update = vi.fn();
  mockAdmin();
  server.use(
    http.patch(admin + "/12/approve", () => {
      approve();
      return HttpResponse.json({}, { status: 403 });
    }),
    http.patch(API_BASE_URL + "/api/v1/users/34", () => {
      update();
      return HttpResponse.json({ id: 34 });
    }),
  );
  mount(<AdminTeacherApplicationsSection />);
  fireEvent.click(await screen.findByText("합성 지원자"));
  fireEvent.click(await screen.findByRole("button", { name: "승인" }));
  fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "확인" }), {
    clientX: 100,
  });
  await waitFor(() => expect(approve).toHaveBeenCalledTimes(1));
  await waitFor(() =>
    expect(
      (
        within(screen.getByRole("dialog")).getByRole("button", {
          name: "확인",
        }) as HTMLButtonElement
      ).disabled,
    ).toBe(false),
  );
  expect(update).not.toHaveBeenCalled();
});

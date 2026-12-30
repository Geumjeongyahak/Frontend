import "@/test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@fsd/_app/session";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import TeacherApplyFormPage from "@/components/apply/TeacherApplyFormPage";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@fsd/_app/session", () => ({ useAuthSession: vi.fn() }));

let client: QueryClient;
const submitted = vi.fn();
const endpoint = API_BASE_URL + "/api/v1/teacher-applications";

beforeEach(() => {
  navigation.replace.mockClear();
  submitted.mockReset();
  setAccessToken(VALID_ACCESS_TOKEN);
  vi.mocked(useAuthSession).mockReturnValue({
    status: "authenticated",
    user: {
      name: "합성 지원자",
      birthDate: "1990-01-01",
      phoneNumber: "010-0000-0000",
      email: "applicant@example.test",
    },
    refreshSession: vi.fn(),
    signOut: vi.fn(),
  } as ReturnType<typeof useAuthSession>);
  server.use(
    http.get(endpoint + "/me", () => HttpResponse.json({ exists: false, application: null })),
    http.get(endpoint + "/available-schedules", () =>
      HttpResponse.json([
        { scheduleKey: "fixture", classroomName: "가상반", dayOfWeek: "MONDAY", subjectIds: [7] },
      ]),
    ),
    http.post(endpoint, async ({ request }) => {
      submitted(await request.json());
      return HttpResponse.json({ id: 1, status: "PENDING" }, { status: 201 });
    }),
  );
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});

afterEach(() => {
  cleanup();
  client.clear();
});

async function openForm() {
  render(
    <QueryClientProvider client={client}>
      <TeacherApplyFormPage />
    </QueryClientProvider>,
  );
  await waitFor(() =>
    expect((screen.getByRole("button", { name: "제출" }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  await screen.findByRole("combobox", { name: "지원 희망하는 과목과 요일" });
}

it("prevents an incomplete application and submits the completed form once", async () => {
  await openForm();
  const change = (label: string | RegExp, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });
  change("주소", "가상 주소");
  change("최종 학력 및 전공", "합성 학력");
  change(/관심을 가지게 된 동기/, "합성 동기");
  change(/어떠한 선생님/, "합성 목표");
  const sharing = screen.getByLabelText(/나눔.*의미/);
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  expect((sharing as HTMLTextAreaElement).validity.valueMissing).toBe(true);
  expect(submitted).not.toHaveBeenCalled();
  change(/나눔.*의미/, "합성 답변");
  fireEvent.click(screen.getByRole("button", { name: "제출" }));
  await waitFor(() => expect(submitted).toHaveBeenCalledTimes(1));
  expect(submitted).toHaveBeenCalledWith({
    birthDate: "1990-01-01",
    phoneNumber: "010-0000-0000",
    email: "applicant@example.test",
    address: "가상 주소",
    educationAndMajor: "합성 학력",
    preferredSubjectId: 7,
    motivation: "합성 동기",
    desiredTeacherImage: "합성 목표",
    meaningOfSharing: "합성 답변",
  });
  await waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/apply/status"));
});

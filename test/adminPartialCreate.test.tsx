import "./setup";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { AdminLessonScheduleTables } from "@/components/admin/lesson-management/AdminLessonScheduleTables";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import type {
  CreateSubjectRequestDto,
  SubjectDetailResponseDto,
} from "@fsd/entities/learning/subject";

const clients: QueryClient[] = [];
afterEach(() => {
  cleanup();
  for (const client of clients.splice(0)) client.clear();
  vi.useRealTimers();
});

it("does not recreate a saved first period when the second creation fails and is retried", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2026-12-14T12:00:00+09:00"));
  setAccessToken(VALID_ACCESS_TOKEN);
  const subjects: SubjectDetailResponseDto[] = [];
  const posts: CreateSubjectRequestDto[] = [];
  let subjectReads = 0;
  const api = API_BASE_URL + "/api/v1/";
  server.use(
    http.get(api + "classrooms", () =>
      HttpResponse.json({ content: [{ id: 1, name: "중등반", type: "WEEKDAY" }] }),
    ),
    http.get(api + "users", () => HttpResponse.json({ content: [] })),
    http.get(api + "subjects", () => {
      subjectReads++;
      return HttpResponse.json(subjects);
    }),
    http.post(api + "subjects", async ({ request }) => {
      const body = (await request.json()) as CreateSubjectRequestDto;
      posts.push(body);
      if (posts.length === 2) return HttpResponse.json({ message: "생성 실패" }, { status: 500 });
      const subject = { ...body, id: 100 + body.period, isActive: true };
      subjects.push(subject);
      return HttpResponse.json(subject);
    }),
  );

  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  clients.push(client);
  render(
    <QueryClientProvider client={client}>
      <AdminLessonScheduleTables />
    </QueryClientProvider>,
  );
  const cells = await screen.findAllByRole("button", { name: /등록된 수업 없음/ });
  fireEvent.click(cells[0]);
  const dialog = within(screen.getByRole("dialog"));
  const names = dialog.getAllByPlaceholderText("과목명을 입력하면 항목이 저장됩니다.");
  fireEvent.change(names[0], { target: { value: "국어" } });
  fireEvent.change(names[1], { target: { value: "수학" } });
  const starts = dialog.getAllByLabelText("시작 시간");
  const ends = dialog.getAllByLabelText("종료 시간");
  fireEvent.change(starts[0], { target: { value: "19:00" } });
  fireEvent.change(ends[0], { target: { value: "19:40" } });
  fireEvent.change(starts[1], { target: { value: "19:45" } });
  fireEvent.change(ends[1], { target: { value: "20:25" } });
  fireEvent.click(dialog.getByRole("button", { name: "저장" }));
  const alert = await screen.findByRole("alert");
  expect(alert.textContent).toContain("1교시는 저장됐고 2교시에서 멈췄습니다.");
  expect(subjectReads).toBeGreaterThanOrEqual(2);
  expect(posts.map(({ period }) => period)).toEqual([1, 2]);
  await waitFor(() =>
    expect((dialog.getByRole("button", { name: "저장" }) as HTMLButtonElement).disabled).toBe(
      false,
    ),
  );
  fireEvent.click(dialog.getByRole("button", { name: "저장" }));
  await waitFor(() => expect(screen.queryByRole("dialog")).toBeNull());
  expect(posts.map(({ period }) => period)).toEqual([1, 2, 2]);
  expect(subjects.map(({ id }) => id)).toEqual([101, 102]);
});

import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { afterEach, describe, expect, it, vi } from "vitest";

import HistoryPage from "@/components/info/history/HistoryPage";
import DepartmentsPage from "@/components/info/departments/DepartmentsPage";
import ClassesPage from "@/components/info/classes/ClassesPage";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const session = vi.hoisted(() => ({ status: "authenticated", user: { role: "TEACHER" } }));
vi.mock("@/hooks/useAuthSession", () => ({ useAuthSession: () => session }));

const sections = [
  {
    path: "history",
    Page: HistoryPage,
    data: { history: [{ id: 1, title: "개교", historyDate: "2020-03-01", detail: "첫 역사" }] },
    text: "첫 역사",
    error: "연혁 정보를 불러오지 못했습니다.",
  },
  {
    path: "departments",
    Page: DepartmentsPage,
    data: {
      principal: { id: 1, title: "교장", name: "교장선생님" },
      departments: [{ id: 2, title: "교무부", name: "김교사", responsibilities: ["학사"] }],
    },
    text: "교무부",
    error: "부서 정보를 불러오지 못했습니다.",
  },
  {
    path: "classes",
    Page: ClassesPage,
    data: {
      weekday: [{ id: 3, name: "벚꽃반", description: ["한글"] }],
      weekendMorning: [],
      weekendAfternoon: [],
    },
    text: "벚꽃반",
    error: "반 정보를 불러오지 못했습니다.",
  },
];

function mount(Page: (props: object) => React.JSX.Element) {
  const client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
  render(
    <QueryClientProvider client={client}>
      <Page />
    </QueryClientProvider>,
  );
  return client;
}

afterEach(() => {
  cleanup();
  session.status = "authenticated";
  session.user.role = "TEACHER";
});

describe("기관 정보 화면", () => {
  it.each(sections)("$path 공개 내용과 비관리자 편집 제한", async ({ path, Page, data, text }) => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/${path}`, () => HttpResponse.json(data)),
    );
    mount(Page);
    expect(await screen.findByText(text)).toBeTruthy();
    expect(
      screen
        .getByRole("link", {
          name: path === "history" ? "연혁" : path === "classes" ? "반 정보" : "부서 정보",
        })
        .getAttribute("aria-current"),
    ).toBe("page");
    expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  });

  it.each(sections)("$path 조회 실패 표시", async ({ path, Page, error }) => {
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/${path}`, () =>
        HttpResponse.json({}, { status: 500 }),
      ),
    );
    mount(Page);
    expect(await screen.findByText(error)).toBeTruthy();
  });

  it("연혁 관리자 수정은 날짜 제목과 링크를 변환하고 다시 조회한다", async () => {
    session.user.role = "ADMIN";
    let saved: unknown;
    let reads = 0;
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/history`, () => {
        reads++;
        return HttpResponse.json({
          history: [{ id: 1, title: "개교", historyDate: "2020-03-01", detail: "첫 역사" }],
        });
      }),
      http.put(`${API_BASE_URL}/api/v1/site-contents/history/1`, async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ id: 1 });
      }),
    );
    mount(HistoryPage);
    await screen.findByText("첫 역사");
    fireEvent.click(screen.getByRole("button", { name: "수정" }));
    const edit = screen.getAllByRole("button", { name: "수정" });
    fireEvent.click(edit[edit.length - 1]);
    fireEvent.change(screen.getByLabelText("날짜"), { target: { value: "2021-04-02" } });
    fireEvent.change(screen.getByLabelText("세부 내용"), { target: { value: " 변경 " } });
    fireEvent.change(screen.getByLabelText("링크 이름"), { target: { value: " 자료 " } });
    fireEvent.change(screen.getByLabelText("링크 URL"), { target: { value: "example.com" } });
    fireEvent.click(screen.getAllByRole("button", { name: "수정 완료" }).at(-1)!);
    await waitFor(() =>
      expect(saved).toEqual({
        title: "2021.04.02",
        historyDate: "2021-04-02",
        detail: "변경",
        links: [{ label: "자료", href: "https://example.com" }],
      }),
    );
    await waitFor(() => expect(reads).toBeGreaterThan(1));
  });

  it("부서 관리자는 교장 삭제를 볼 수 없고 부서 업무 줄을 정리한다", async () => {
    session.user.role = "ADMIN";
    let saved: unknown;
    const data = sections[1].data;
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/departments`, () => HttpResponse.json(data)),
      http.put(`${API_BASE_URL}/api/v1/site-contents/departments/2`, async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ id: 2 });
      }),
    );
    mount(DepartmentsPage);
    await screen.findByText("교무부");
    fireEvent.click(screen.getByRole("button", { name: "수정" }));
    fireEvent.click(screen.getAllByRole("button", { name: "수정" })[0]);
    expect(screen.queryByRole("button", { name: "삭제" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "취소" }));
    fireEvent.click(screen.getAllByRole("button", { name: "수정" }).at(-1)!);
    fireEvent.change(screen.getByLabelText("조직명"), { target: { value: " 교무부 " } });
    fireEvent.change(screen.getByLabelText("주요 업무"), { target: { value: " 학사 \n\n 운영 " } });
    fireEvent.click(screen.getAllByRole("button", { name: "수정 완료" }).at(-1)!);
    await waitFor(() =>
      expect(saved).toEqual({
        title: "교무부",
        name: "김교사",
        responsibilities: ["학사", "운영"],
      }),
    );
  });

  it("반 관리자 생성은 구분과 줄별 학습 내용을 전송한다", async () => {
    session.user.role = "ADMIN";
    let saved: unknown;
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/classes`, () =>
        HttpResponse.json(sections[2].data),
      ),
      http.post(`${API_BASE_URL}/api/v1/site-contents/classes`, async ({ request }) => {
        saved = await request.json();
        return HttpResponse.json({ id: 4 });
      }),
    );
    mount(ClassesPage);
    await screen.findByText("벚꽃반");
    fireEvent.click(screen.getByRole("button", { name: "수정" }));
    fireEvent.click(screen.getByRole("button", { name: "추가" }));
    fireEvent.change(screen.getByLabelText("구분"), { target: { value: "weekendAfternoon" } });
    fireEvent.change(screen.getByLabelText("반 이름"), { target: { value: " 새 반 " } });
    fireEvent.change(screen.getByLabelText("학습 내용"), { target: { value: " 읽기 \n\n 쓰기 " } });
    fireEvent.click(screen.getByRole("button", { name: "추가 완료" }));
    await waitFor(() =>
      expect(saved).toEqual({
        groupId: "weekendAfternoon",
        name: "새 반",
        description: ["읽기", "쓰기"],
      }),
    );
  });
});

it.each(sections)(
  "$path 인증 확인 전 관리자 편집을 표시하지 않는다",
  async ({ path, Page, data, text }) => {
    session.status = "loading";
    session.user.role = "ADMIN";
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/${path}`, () => HttpResponse.json(data)),
    );
    mount(Page);
    expect(await screen.findByText(text)).toBeTruthy();
    expect(screen.queryByRole("button", { name: "수정" })).toBeNull();
  },
);

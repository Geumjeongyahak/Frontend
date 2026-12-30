import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { ArchiveDocumentFormPage } from "@fsd/_pages/archive/documents";
import { ArchiveDocumentListPage } from "@fsd/_pages/archive/documents";
import { archiveDocumentConfigs } from "@fsd/entities/content/channel";

const api = vi.hoisted(() => ({
  channels: vi.fn(),
  classrooms: vi.fn(),
  departments: vi.fn(),
  posts: vi.fn(),
  post: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: api.push, replace: vi.fn() }) }));
vi.mock("../src/entities/content/channel/api/channel.api", () => ({ getChannels: api.channels }));
vi.mock("../src/entities/organization/classroom/api/classroom.api", () => ({
  getClassrooms: api.classrooms,
}));
vi.mock("../src/entities/organization/department/api/department.api", () => ({
  getDepartments: api.departments,
}));
vi.mock("../src/entities/content/post/api/post.api", () => ({
  getPosts: api.posts,
  getPost: api.post,
  deletePost: vi.fn(),
  updatePost: vi.fn(),
  pinPost: vi.fn(),
}));
vi.mock("@fsd/shared/ui/rich-text", () => ({ ToastEditorField: () => null }));

let client: QueryClient;
const session = { status: "authenticated" as const, user: { id: 7, name: "교원" } };
const classrooms = [
  { id: 1, name: "개나리반" },
  { id: 2, name: "민들레반" },
];
beforeEach(() => {
  vi.resetAllMocks();
  api.channels.mockResolvedValue([
    { id: 11, name: "개나리반 인수인계서", channelType: "CUSTOM" },
    { id: 12, name: "민들레반 인수인계서", channelType: "CUSTOM" },
    { id: 13, name: "총무부 인수인계서", channelType: "RESOURCE" },
  ]);
  api.classrooms.mockResolvedValue({ content: classrooms });
  api.departments.mockResolvedValue({ departments: [{ id: 3, name: "총무부" }] });
  api.posts.mockResolvedValue({ content: [], totalPages: 1 });
  api.post.mockResolvedValue({
    id: 8,
    channelName: "총무부 인수인계서",
    authorId: 7,
    title: "기존 제목",
    contentHtml: "본문",
  });
  client = new QueryClient({
    defaultOptions: { queries: { retry: false }, mutations: { retry: false } },
  });
});
afterEach(() => {
  cleanup();
  client.clear();
});

it.each(["form", "list"] as const)(
  "%s 범위가 사라지면 대체하고 이전 선택을 복원하지 않는다",
  async (kind) => {
    render(
      <QueryClientProvider client={client}>
        {kind === "form" ? (
          <ArchiveDocumentFormPage session={session} config={archiveDocumentConfigs.handover} />
        ) : (
          <ArchiveDocumentListPage
            session={session}
            config={archiveDocumentConfigs.handover}
            initialPage={1}
          />
        )}
      </QueryClientProvider>,
    );
    fireEvent.click(await screen.findByRole("button", { name: /개나리반/ }));
    fireEvent.click(screen.getByRole("option", { name: "민들레반" }));
    expect(await screen.findByRole("button", { name: /민들레반/ })).toBeTruthy();
    await act(async () => {
      client.setQueryData(["staff", "archive", "handover", "classrooms"], {
        content: [classrooms[0]],
      });
    });
    expect(await screen.findByRole("button", { name: /개나리반/ })).toBeTruthy();
    await act(async () => {
      client.setQueryData(["staff", "archive", "handover", "classrooms"], { content: classrooms });
    });
    await waitFor(() => expect(screen.getByRole("button", { name: /개나리반/ })).toBeTruthy());
    fireEvent.click(screen.getByRole("button", { name: /반별/ }));
    fireEvent.click(screen.getByRole("option", { name: "부서별" }));
    expect(await screen.findByRole("button", { name: /총무부/ })).toBeTruthy();
  },
);

it("수정은 기존 채널의 부서 범위를 표시하고 범위 변경을 막는다", async () => {
  render(
    <QueryClientProvider client={client}>
      <ArchiveDocumentFormPage
        session={session}
        config={archiveDocumentConfigs.handover}
        editPostId={8}
        editChannelId={13}
      />
    </QueryClientProvider>,
  );
  await screen.findByDisplayValue("기존 제목");
  const type = await screen.findByRole("button", { name: /부서별/ });
  expect(type.hasAttribute("disabled")).toBe(true);
  expect(screen.getByRole("button", { name: /총무부/ }).hasAttribute("disabled")).toBe(true);
  expect(screen.queryByText("이 글을 수정할 권한이 없습니다.")).toBeNull();
});

it("다른 작성자의 인수인계서는 수정 완료를 막는다", async () => {
  api.post.mockResolvedValue({
    id: 8,
    channelName: "총무부 인수인계서",
    authorId: 99,
    title: "기존 제목",
    contentHtml: "본문",
  });
  render(
    <QueryClientProvider client={client}>
      <ArchiveDocumentFormPage
        session={session}
        config={archiveDocumentConfigs.handover}
        editPostId={8}
        editChannelId={13}
      />
    </QueryClientProvider>,
  );
  expect(await screen.findByText("이 글을 수정할 권한이 없습니다.")).toBeTruthy();
  expect(screen.getByRole("button", { name: "수정 완료" }).hasAttribute("disabled")).toBe(true);
});

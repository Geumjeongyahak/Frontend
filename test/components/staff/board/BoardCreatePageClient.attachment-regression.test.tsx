import "@/test/setup";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { HttpResponse, http } from "msw";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { setAccessToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@fsd/_app/session";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import BoardCreatePageClient from "@/components/staff/board/BoardCreatePageClient";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => "/staff/board",
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock("@fsd/_app/session", () => ({ useAuthSession: vi.fn() }));
vi.mock("@/components/admin/posts/ToastEditorField", () => ({ default: () => null }));

const channelId = 5;
const postId = 9;
const url = `${API_BASE_URL}/api/v1/channels/${channelId}/posts/${postId}`;
const files = [
  { fileId: "file-1", originalName: "first.pdf", downloadUrl: "" },
  { fileId: "file-2", originalName: "second.pdf", downloadUrl: "" },
];
let attachments: typeof files;
let writes: string[];
let root: Root;
let client: QueryClient;
let container: HTMLDivElement;

beforeEach(() => {
  setAccessToken(VALID_ACCESS_TOKEN);
  navigation.push.mockClear();
  attachments = files.map((file) => ({ ...file }));
  writes = [];
  server.use(
    http.get(`${API_BASE_URL}/api/v1/channels`, () =>
      HttpResponse.json([{ id: channelId, name: "공지사항", channelType: "NOTICE" }]),
    ),
    http.get(url, () =>
      HttpResponse.json({
        id: postId,
        channelId,
        channelType: "NOTICE",
        title: "합성 게시글",
        contentHtml: "<p>합성 본문</p>",
        authorId: 7,
        status: "PUBLISHED",
        allowComment: true,
        attachments,
      }),
    ),
    http.put(url, async ({ request }) => {
      const body = (await request.json()) as { status: string };
      writes.push("PUT " + body.status);
      return HttpResponse.json({ id: postId, channelId, status: body.status });
    }),
    http.delete(url + "/attachments/:fileId", ({ params }) => {
      const id = String(params.fileId);
      writes.push("DELETE " + id);
      attachments = attachments.filter((file) => file.fileId !== id);
      return new HttpResponse(null, { status: 204 });
    }),
    http.put(url + "/publish", () => {
      writes.push("PUBLISH");
      return HttpResponse.json({ id: postId, channelId, status: "PUBLISHED" });
    }),
    http.all("*", ({ request }) => {
      if (request.method === "GET") return undefined;
      writes.push("Unexpected " + request.method + " " + new URL(request.url).pathname);
      return HttpResponse.json({}, { status: 500 });
    }),
  );
  vi.mocked(useAuthSession).mockReturnValue({
    user: { id: 7, role: "VOLUNTEER" },
    status: "authenticated",
  } as ReturnType<typeof useAuthSession>);
  container = document.createElement("div");
  document.body.append(container);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(container);
});

afterEach(() => {
  flushSync(() => root.unmount());
  client.clear();
  container.remove();
});

function removeButton(name: string) {
  return container.querySelector<HTMLButtonElement>(`button[aria-label="${name} 삭제"]`);
}
function render() {
  flushSync(() =>
    root.render(
      <QueryClientProvider client={client}>
        <BoardCreatePageClient editPostId={postId} editChannelId={channelId} />
      </QueryClientProvider>,
    ),
  );
}
async function ready() {
  await vi.waitFor(() => expect(removeButton("first.pdf")).not.toBeNull());
}

it("keeps the server attachments after cancel and a fresh edit load", async () => {
  render();
  await ready();
  flushSync(() => removeButton("first.pdf")?.click());
  expect(removeButton("first.pdf")).toBeNull();
  expect(removeButton("second.pdf")).not.toBeNull();
  const cancel = Array.from(container.querySelectorAll<HTMLAnchorElement>("a")).find(
    (a) => a.textContent?.trim() === "취소",
  );
  expect(cancel?.getAttribute("href")).toBe(`/staff/board/${postId}?channelId=${channelId}`);
  expect(cancel).toBeDefined();
  // Prevent jsdom navigation while exercising the actual cancel link.
  cancel?.addEventListener("click", (event) => event.preventDefault(), { once: true });
  flushSync(() => cancel?.click());
  expect(writes).toEqual([]);

  // Simulate leaving the edit route, then loading it again without a cached response.
  flushSync(() => root.unmount());
  client.clear();
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  root = createRoot(container);
  render();
  await ready();
  expect(removeButton("second.pdf")).not.toBeNull();
  expect(attachments.map((f) => f.fileId)).toEqual(["file-1", "file-2"]);
  expect(writes).toEqual([]);
});

it("detaches only the removed file on save and republishes", async () => {
  render();
  await ready();
  flushSync(() => removeButton("first.pdf")?.click());
  expect(writes).toEqual([]);
  const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]');
  await vi.waitFor(() => expect(submit?.disabled).toBe(false));
  flushSync(() => submit?.click());
  await vi.waitFor(() =>
    expect(navigation.push).toHaveBeenCalledWith(`/staff/board/${postId}?channelId=${channelId}`),
  );
  expect(writes).toEqual(["PUT DRAFT", "DELETE file-1", "PUBLISH"]);
  expect(attachments.map((f) => f.fileId)).toEqual(["file-2"]);
});

it("does not submit attachment changes to another author's post", async () => {
  vi.mocked(useAuthSession).mockReturnValue({
    user: { id: 1, role: "ADMIN" },
    status: "authenticated",
  } as ReturnType<typeof useAuthSession>);
  render();
  await ready();
  flushSync(() => removeButton("first.pdf")?.click());
  const submit = container.querySelector<HTMLButtonElement>('button[type="submit"]');
  await vi.waitFor(() => expect(submit?.disabled).toBe(false));
  flushSync(() => submit?.click());
  await vi.waitFor(() =>
    expect(container.textContent).toContain(
      "다른 사람이 작성한 글의 첨부파일은 변경할 수 없습니다.",
    ),
  );
  expect(writes).toEqual([]);
  expect(attachments.map((f) => f.fileId)).toEqual(["file-1", "file-2"]);
});

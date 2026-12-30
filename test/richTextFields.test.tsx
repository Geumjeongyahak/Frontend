import "./setup";
import { act, cleanup, render, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import ToastEditorField from "@/components/admin/posts/ToastEditorField";
import ToastViewerField from "@/components/admin/posts/ToastViewerField";
import { setAccessToken } from "@/api/client/tokenStorage";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

type EditorOptions = {
  el: HTMLElement;
  initialValue: string;
  events: { change: () => void };
  hooks: {
    addImageBlobHook: (blob: Blob, callback: (url: string, name: string) => void) => Promise<void>;
  };
};

const state = vi.hoisted(() => ({
  editor: undefined as EditorOptions | undefined,
  viewer: undefined as { el: HTMLElement; initialValue: string } | undefined,
  html: "<p>변경</p>",
  destroyEditor: vi.fn(),
  destroyViewer: vi.fn(),
}));

vi.mock("@toast-ui/editor", () => ({
  default: class {
    constructor(options: EditorOptions) {
      state.editor = options;
    }
    getHTML() {
      return state.html;
    }
    destroy() {
      state.destroyEditor();
    }
  },
}));
vi.mock("@toast-ui/editor/dist/toastui-editor-viewer", () => ({
  default: class {
    constructor(options: { el: HTMLElement; initialValue: string }) {
      state.viewer = options;
    }
    destroy() {
      state.destroyViewer();
    }
  },
}));

afterEach(() => {
  cleanup();
  state.editor = undefined;
  state.viewer = undefined;
  vi.clearAllMocks();
});

it("편집기는 본문 변경과 이미지 업로드 후 정리를 유지한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  let authorization: string | null = null;
  let body = "";
  server.use(
    http.post(API_BASE_URL + "/api/v1/files/images/posts", async ({ request }) => {
      authorization = request.headers.get("authorization");
      body = await request.text();
      return HttpResponse.json({ url: "/synthetic.png" });
    }),
  );
  const onChange = vi.fn();
  const { container, unmount } = render(
    <ToastEditorField initialValue="<p>기존</p>" onChange={onChange} />,
  );
  await waitFor(() => expect(state.editor).toBeDefined());
  const editor = state.editor!;
  expect(editor.el).toBe(container.firstChild);
  expect(editor.initialValue).toBe("<p>기존</p>");
  act(() => editor.events.change());
  expect(onChange).toHaveBeenCalledWith("<p>변경</p>");
  const callback = vi.fn();
  await act(async () => {
    await editor.hooks.addImageBlobHook(
      new File(["image"], "sample.png", { type: "image/png" }),
      callback,
    );
  });
  expect(authorization).toBe("Bearer " + VALID_ACCESS_TOKEN);
  expect(body).toContain('name="file"');
  expect(body).toContain("image");
  expect(callback).toHaveBeenCalledWith("/synthetic.png", "sample.png");
  unmount();
  expect(state.destroyEditor).toHaveBeenCalledOnce();
});

it("뷰어는 본문 변경 시 기존 인스턴스를 정리하고 다시 표시한다", async () => {
  const { container, rerender, unmount } = render(<ToastViewerField value="<p>기존</p>" />);
  await waitFor(() => expect(state.viewer?.initialValue).toBe("<p>기존</p>"));
  expect(state.viewer?.el).toBe(container.firstChild);
  rerender(<ToastViewerField value="<p>변경</p>" />);
  await waitFor(() => expect(state.viewer?.initialValue).toBe("<p>변경</p>"));
  expect(state.destroyViewer).toHaveBeenCalledOnce();
  unmount();
  expect(state.destroyViewer).toHaveBeenCalledTimes(2);
});

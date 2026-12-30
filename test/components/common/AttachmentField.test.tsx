import "@/test/setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import { server } from "@/mocks/server";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { clearTokens, setAccessToken } from "@/api/client/tokenStorage";
import { AttachmentDownloadList, AttachmentEditorPanel } from "@/components/common/AttachmentField";

const toastError = vi.hoisted(() => vi.fn());
vi.mock("react-toastify", () => ({ toast: { error: toastError } }));

afterEach(() => {
  cleanup();
  clearTokens();
  vi.restoreAllMocks();
  toastError.mockClear();
});

it("downloads with the current token and falls back to a provided link", async () => {
  setAccessToken("attachment-token");
  let authorization: string | null = null;
  server.use(
    http.get(API_BASE_URL + "/api/v1/files/attachments/file-1/download-url", ({ request }) => {
      authorization = request.headers.get("authorization");
      return HttpResponse.json({ downloadUrl: " https://example.test/signed " });
    }),
  );
  const opened: string[] = [];
  vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(function (
    this: HTMLAnchorElement,
  ) {
    opened.push(this.href);
    expect(this.target).toBe("_blank");
    expect(this.rel).toBe("noopener noreferrer");
  });
  render(
    <AttachmentDownloadList
      attachments={[
        { id: "1", label: "파일", fileId: "file-1" },
        { id: "2", label: "링크", href: " https://example.test/fallback " },
        { id: "3", label: "없음", href: "#" },
      ]}
    />,
  );
  fireEvent.click(screen.getByRole("link", { name: "파일 다운로드" }));
  await waitFor(() => expect(opened).toEqual(["https://example.test/signed"]));
  expect(authorization).toBe("Bearer attachment-token");
  fireEvent.click(screen.getByRole("link", { name: "링크 다운로드" }));
  fireEvent.click(screen.getByRole("link", { name: "없음 다운로드" }));
  expect(opened).toEqual(["https://example.test/signed", "https://example.test/fallback"]);
});

it("shows an error on forbidden download and permits retry", async () => {
  setAccessToken("attachment-token");
  server.use(
    http.get(
      API_BASE_URL + "/api/v1/files/attachments/file-1/download-url",
      () => new HttpResponse(null, { status: 403 }),
    ),
  );
  const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
  render(<AttachmentDownloadList attachments={[{ id: "1", label: "파일", fileId: "file-1" }]} />);
  const link = screen.getByRole("link", { name: "파일 다운로드" });
  fireEvent.click(link);
  await waitFor(() =>
    expect(toastError).toHaveBeenCalledWith("첨부파일을 다운로드하지 못했습니다."),
  );
  expect(link.getAttribute("aria-disabled")).toBe("false");
  expect(click).not.toHaveBeenCalled();
  fireEvent.click(link);
  await waitFor(() => expect(toastError).toHaveBeenCalledTimes(2));
});

it("reports selected and removed files and disables editor controls", () => {
  const onSelectFiles = vi.fn();
  const onRemoveExisting = vi.fn();
  const onRemoveSelected = vi.fn();
  const file = new File(["data"], "new.pdf");
  const props = {
    existingAttachments: [{ id: "old", label: "기존.pdf" }],
    selectedFiles: [file],
    onSelectFiles,
    onRemoveExisting,
    onRemoveSelected,
  };
  const { rerender } = render(<AttachmentEditorPanel {...props} />);
  const input = document.querySelector<HTMLInputElement>('input[type="file"]')!;
  fireEvent.change(input, { target: { files: [file] } });
  expect(onSelectFiles).toHaveBeenCalledWith([file]);
  expect(input.value).toBe("");
  fireEvent.click(screen.getByRole("button", { name: "기존.pdf 삭제" }));
  fireEvent.click(screen.getByRole("button", { name: "new.pdf 선택 취소" }));
  expect(onRemoveExisting).toHaveBeenCalledWith("old");
  expect(onRemoveSelected).toHaveBeenCalledWith(file);
  rerender(<AttachmentEditorPanel {...props} disabled />);
  expect(input.disabled).toBe(true);
  expect(
    (screen.getByRole("button", { name: "기존.pdf 삭제" }) as HTMLButtonElement).disabled,
  ).toBe(true);
  expect(
    (screen.getByRole("button", { name: "new.pdf 선택 취소" }) as HTMLButtonElement).disabled,
  ).toBe(true);
});

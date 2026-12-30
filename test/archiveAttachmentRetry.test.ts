import { expect, it, vi } from "vitest";
import { publishArchivePostWithNewFiles } from "@/components/staff/archive/archive-document-section/archiveDocumentUpload";

const api = vi.hoisted(() => ({
  create: vi.fn(),
  update: vi.fn(),
  upload: vi.fn(),
  detach: vi.fn(),
  publish: vi.fn(),
  pin: vi.fn(),
}));
vi.mock("@fsd/entities/content/post", () => ({
  createPost: api.create,
  updatePost: api.update,
  attachPostAttachment: api.upload,
  detachPostAttachment: api.detach,
  publishPost: api.publish,
  pinPost: api.pin,
}));

it("자료 해제 중 실패 후 다시 저장하면 초안과 파일 업로드부터 다시 실행한다", async () => {
  api.update.mockResolvedValue({ id: 8 });
  api.upload.mockResolvedValue({ fileId: "new" });
  api.detach.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("해제 실패"));
  api.publish.mockResolvedValue({ id: 8, status: "PUBLISHED" });
  const file = new File(["합성"], "new.pdf");
  const params = {
    mode: "update" as const,
    channelId: 20,
    postId: 8,
    initialPinned: false,
    title: "제목",
    contentHtml: "본문",
    allowComment: true,
    isPinned: true,
    files: [file],
    removedFileIds: ["old-a", "old-b"],
    errorLabel: "자료",
  };
  await expect(publishArchivePostWithNewFiles(params)).rejects.toThrow("해제 실패");
  expect(api.publish).not.toHaveBeenCalled();
  expect(api.pin).not.toHaveBeenCalled();
  await expect(publishArchivePostWithNewFiles(params)).resolves.toMatchObject({
    status: "PUBLISHED",
  });
  expect(api.update).toHaveBeenCalledTimes(2);
  expect(api.upload).toHaveBeenCalledTimes(2);
  expect(api.detach.mock.calls.map(([path]) => path.fileId)).toEqual([
    "old-a",
    "old-b",
    "old-a",
    "old-b",
  ]);
  expect(api.publish).toHaveBeenCalledTimes(1);
  expect(api.pin).toHaveBeenCalledWith({ channelId: 20, postId: 8 }, { isPinned: true });
  expect(api.publish.mock.invocationCallOrder[0]).toBeLessThan(api.pin.mock.invocationCallOrder[0]);
});

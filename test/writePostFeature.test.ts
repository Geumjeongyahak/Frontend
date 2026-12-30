import { beforeEach, expect, it, vi } from "vitest";
import { writePost } from "@fsd/features/content/write-post";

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

const body = { title: "제목", contentHtml: "본문", allowComment: true };
const common = {
  channelId: 2,
  body,
  files: [],
  removedFileIds: [],
  isAuthor: true,
  errorLabel: "게시글",
};

beforeEach(() => {
  vi.resetAllMocks();
  api.create.mockResolvedValue({ id: 5 });
  api.update.mockResolvedValue({ id: 5 });
  api.upload.mockResolvedValue({ fileId: "new" });
  api.publish.mockResolvedValue({ id: 5, status: "PUBLISHED" });
});

it("첨부 변경이 없으면 바로 발행 상태로 생성·수정한다", async () => {
  await writePost({ ...common, mode: "create", createPinned: true });
  expect(api.create).toHaveBeenCalledWith(
    { channelId: 2 },
    { ...body, status: "PUBLISHED", isPinned: true },
  );
  await writePost({ ...common, mode: "update", postId: 5, pinChange: true, pinned: false });
  expect(api.update).toHaveBeenCalledWith(
    { channelId: 2, postId: 5 },
    { ...body, status: "PUBLISHED" },
  );
  expect(api.pin).toHaveBeenCalledWith({ channelId: 2, postId: 5 }, { isPinned: false });
  expect(api.upload).not.toHaveBeenCalled();
});

it("다른 작성자의 첨부 변경은 초안 요청 전 차단한다", async () => {
  await expect(
    writePost({ ...common, mode: "update", postId: 5, isAuthor: false, removedFileIds: ["old"] }),
  ).rejects.toThrow("다른 사람이 작성한 글");
  expect(api.update).not.toHaveBeenCalled();
});

it("자료실만 업로드 ID를 요구하고 실패 후 재시도는 초안부터 시작한다", async () => {
  const file = new File(["합성"], "a.pdf");
  const params = {
    ...common,
    mode: "update" as const,
    postId: 5,
    files: [file],
    removedFileIds: ["old"],
    requireUploadedFileId: true,
  };
  api.upload.mockResolvedValueOnce({});
  await expect(writePost(params)).rejects.toThrow("게시글 파일 업로드에 실패했습니다.");
  expect(api.detach).not.toHaveBeenCalled();
  expect(api.publish).not.toHaveBeenCalled();
  await writePost(params);
  expect(api.update).toHaveBeenCalledTimes(2);
  expect(api.upload.mock.invocationCallOrder[1]).toBeLessThan(
    api.detach.mock.invocationCallOrder[0],
  );
  expect(api.detach.mock.invocationCallOrder[0]).toBeLessThan(
    api.publish.mock.invocationCallOrder[0],
  );
  api.upload.mockResolvedValueOnce({});
  await expect(writePost({ ...params, requireUploadedFileId: false })).resolves.toMatchObject({
    status: "PUBLISHED",
  });
});

it("초안 ID가 없으면 첨부와 발행을 중단한다", async () => {
  api.create.mockResolvedValueOnce({});
  await expect(
    writePost({ ...common, mode: "create", files: [new File(["a"], "a.pdf")] }),
  ).rejects.toThrow("게시글 초안을 저장하지 못했습니다.");
  expect(api.upload).not.toHaveBeenCalled();
  expect(api.publish).not.toHaveBeenCalled();
});

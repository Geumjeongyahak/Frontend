import { beforeEach, expect, it, vi } from "vitest";
import {
  isArchiveDocumentPost,
  resolveArchiveChannel,
  resolveArchiveChannelByName,
} from "@/components/staff/archive/archive-document-section/archiveDocumentChannels";
import { publishArchivePostWithNewFiles } from "@/components/staff/archive/archive-document-section/archiveDocumentUpload";
import { archiveDocumentConfigs } from "@/config/archiveDocuments";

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
beforeEach(() => {
  vi.resetAllMocks();
  api.create.mockResolvedValue({ id: 8 });
  api.update.mockResolvedValue({ id: 8 });
  api.upload.mockResolvedValue({ fileId: "new-file" });
  api.publish.mockResolvedValue({ id: 8, status: "PUBLISHED" });
});

it.each(Object.values(archiveDocumentConfigs))(
  "$title 채널은 유형을 제한하고 정확한 이름·포함 이름·ID 순서로 찾는다",
  (config) => {
    const channels = [
      { id: config.channelId, name: "다른 이름", channelType: "CUSTOM" },
      { id: 101, name: config.title + " 자료", channelType: "RESOURCE" },
      { id: 102, name: " " + config.title + " ", channelType: "CUSTOM" },
      { id: 103, name: config.title, channelType: "NOTICE" },
    ];
    expect(resolveArchiveChannel(channels, config)?.id).toBe(102);
    expect(
      resolveArchiveChannel(
        channels.filter((c) => c.id !== 102),
        config,
      )?.id,
    ).toBe(101);
    expect(resolveArchiveChannel([channels[0], channels[3]], config)?.id).toBe(config.channelId);
    expect(resolveArchiveChannelByName(channels, " " + config.title + " ")?.id).toBe(102);
    expect(resolveArchiveChannelByName([channels[0], channels[3]], config.title)).toBeUndefined();
    expect(isArchiveDocumentPost({ channelType: "NOTICE" })).toBe(false);
    expect(isArchiveDocumentPost({ channelType: "RESOURCE" })).toBe(true);
  },
);

const common = {
  channelId: 20,
  title: "제목",
  contentHtml: "내용",
  allowComment: true,
  isPinned: false,
  errorLabel: "인수인계서",
};
it("첨부 실패 시 발행과 기존 파일 해제를 중단하고 초안은 유지한다", async () => {
  const failure = new Error("업로드 실패");
  api.upload.mockResolvedValueOnce({ fileId: "first" }).mockRejectedValueOnce(failure);
  const files = [new File(["a"], "a.pdf"), new File(["b"], "b.pdf")];
  await expect(
    publishArchivePostWithNewFiles({
      ...common,
      mode: "update",
      postId: 8,
      initialPinned: false,
      files,
      removedFileIds: ["old"],
    }),
  ).rejects.toBe(failure);
  expect(api.update).toHaveBeenCalledWith(
    { channelId: 20, postId: 8 },
    {
      title: "제목",
      contentHtml: "내용",
      status: "DRAFT",
      allowComment: true,
    },
  );
  expect(api.upload).toHaveBeenCalledTimes(2);
  expect(api.detach).not.toHaveBeenCalled();
  expect(api.publish).not.toHaveBeenCalled();
});

it("첨부 ID 누락은 발행하지 않고 성공 시에는 업로드·해제·발행 순서를 지킨다", async () => {
  const file = new File(["a"], "a.pdf");
  api.upload.mockResolvedValueOnce({});
  const params = {
    ...common,
    mode: "update" as const,
    postId: 8,
    initialPinned: false,
    files: [file],
    removedFileIds: ["old"],
  };
  await expect(publishArchivePostWithNewFiles(params)).rejects.toThrow(
    "파일 업로드에 실패했습니다.",
  );
  expect(api.publish).not.toHaveBeenCalled();
  await expect(publishArchivePostWithNewFiles(params)).resolves.toMatchObject({
    status: "PUBLISHED",
  });
  expect(api.detach).toHaveBeenCalledWith({ channelId: 20, postId: 8, fileId: "old" });
  expect(api.upload.mock.invocationCallOrder[1]).toBeLessThan(
    api.detach.mock.invocationCallOrder[0],
  );
  expect(api.detach.mock.invocationCallOrder[0]).toBeLessThan(
    api.publish.mock.invocationCallOrder[0],
  );
});

it("기존 자료실 발행 진입점은 파일 배열이 비어도 초안으로 발행한다", async () => {
  await publishArchivePostWithNewFiles({ ...common, mode: "create", files: [] });
  expect(api.create).toHaveBeenCalledWith(
    { channelId: 20 },
    { title: "제목", contentHtml: "내용", status: "DRAFT", allowComment: true },
  );
  expect(api.publish).toHaveBeenCalledWith(
    { channelId: 20, postId: 8 },
    { title: "제목", contentHtml: "내용", allowComment: true },
  );
});

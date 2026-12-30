import { expect, it } from "vitest";
import { channelQueryKeys } from "@fsd/entities/content/channel";
import { postQueryKeys, commentQueryKeys } from "@fsd/entities/content/post";

it("콘텐츠 조회 키의 배열 계약을 유지한다", () => {
  const filters = { page: 2, channelType: "GUIDE", boardScope: "3", searchKeyword: "교칙" };
  expect(postQueryKeys.noticeTop12()).toEqual(["posts", "notice", "top12"]);
  expect(postQueryKeys.eventChannels()).toEqual(["posts", "event", "channels"]);
  expect(postQueryKeys.eventHomePhotos()).toEqual(["posts", "event", "homePhotos", undefined]);
  expect(postQueryKeys.boardList(filters)).toEqual(["posts", "board", filters]);
  expect(postQueryKeys.boardDetail(3, 8)).toEqual([
    "posts",
    "board",
    "detail",
    { channelId: 3, postId: 8 },
  ]);
  expect(commentQueryKeys.boardDetail(3, 8)).toEqual([
    "comments",
    "board",
    "detail",
    { channelId: 3, postId: 8 },
  ]);
  expect(channelQueryKeys.admin.list()).toEqual(["admin", "channels"]);
  expect(channelQueryKeys.admin.detail(3)).toEqual(["admin", "channels", "detail", 3]);
  expect(postQueryKeys.admin.list()).toEqual(["admin", "posts", { page: 0, size: 20 }]);
  expect(postQueryKeys.admin.detail(3, 8)).toEqual([
    "admin",
    "posts",
    "detail",
    { channelId: 3, postId: 8 },
  ]);
  expect(postQueryKeys.admin.list(4, 10)).toEqual(["admin", "posts", { page: 4, size: 10 }]);
});

import { expect, it } from "vitest";
import {
  canManageEventPost,
  extractFirstImageUrl,
  sortEventPosts,
  EVENTS_PER_PAGE,
} from "@fsd/entities/content/post";
import { findEventChannel } from "@fsd/entities/content/channel";

it("prefers the default event channel and falls back to type then name", () => {
  const named = { id: 1, name: "행사 정보" },
    typed = { id: 2, channelType: "EVENT" },
    preferred = { ...typed, id: 3, isDefault: true };
  expect(findEventChannel([named, typed, preferred])).toBe(preferred);
  expect(findEventChannel([named, typed])).toBe(typed);
  expect(findEventChannel([named])).toBe(named);
  expect(findEventChannel([])).toBeUndefined();
  expect(EVENTS_PER_PAGE).toBe(6);
});
it("sorts copies by creation then fallback date and reads the first image source", () => {
  const items = [
    { id: 1, createdAt: "invalid" },
    { id: 2, updatedAt: "2025-01-02" },
    { id: 3, createdAt: "2025-01-01", updatedAt: "2025-01-03" },
  ];
  expect(sortEventPosts(items).map((p) => p.id)).toEqual([2, 3, 1]);
  expect(items[0].id).toBe(1);
  expect(extractFirstImageUrl('<img><img src=" /photo.png "><img src="/second.png">')).toBe(
    "/photo.png",
  );
});
it("preserves event controls for administrators and existing author matches", () => {
  const post = { authorId: 12, authorName: "합성작성자" };
  expect(canManageEventPost(null, post)).toBe(false);
  expect(canManageEventPost({ role: "ADMIN" }, post)).toBe(true);
  expect(canManageEventPost({ id: 12 }, post)).toBe(true);
  expect(canManageEventPost({ nickname: post.authorName }, post)).toBe(true);
  expect(canManageEventPost({ id: 13, name: "다른계정" }, post)).toBe(false);
});

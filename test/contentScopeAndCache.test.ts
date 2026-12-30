import { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import {
  getBoardScopeOptions,
  getBoardWriteScopeOptions,
} from "@/components/staff/board/boardOptions";
import { handlePostDeleteSuccess } from "@/lib/post/postDeleteCache";
import { queryKeys } from "@/lib/queryKeys";

it.each(["CLASSROOM", "DEPARTMENT"] as const)(
  "목록에서 선택 가능한 전체를 %s 작성 범위에서 제외한다",
  (kind) => {
    const options = getBoardScopeOptions(kind);
    expect(options[0].value).toBe("all");
    expect(getBoardWriteScopeOptions(kind)).toEqual(options.slice(1));
    expect(getBoardWriteScopeOptions("NOTICE")).toEqual([{ value: "all", label: "전체" }]);
  },
);
it("삭제 시 이동 후 상세만 제거하고 목록과 추가 키는 즉시 재조회하지 않는다", () => {
  const client = new QueryClient();
  const detail = queryKeys.posts.boardDetail(3, 7),
    other = queryKeys.posts.boardDetail(4, 7),
    list = ["posts", "board", { page: 1 }],
    extra = ["staff", "board", "notices"];
  for (const key of [detail, other, extra]) client.setQueryData(key, { id: 7 });
  client.setQueryData(list, { content: [{ id: 7 }, { id: 8 }], totalElements: 2 });
  const cancel = vi.spyOn(client, "cancelQueries"),
    invalidate = vi.spyOn(client, "invalidateQueries");
  const redirect = vi.fn(() => expect(client.getQueryData(detail)).toEqual({ id: 7 }));
  handlePostDeleteSuccess(client, {
    channelId: 3,
    postId: 7,
    redirect,
    extraInvalidateKeys: [extra],
  });
  expect(cancel).toHaveBeenCalledWith({ queryKey: detail });
  expect(cancel.mock.invocationCallOrder[0]).toBeLessThan(redirect.mock.invocationCallOrder[0]);
  expect(client.getQueryData(detail)).toBeUndefined();
  expect(client.getQueryData(other)).toEqual({ id: 7 });
  expect(client.getQueryData(list)).toEqual({ content: [{ id: 8 }], totalElements: 1 });
  expect(invalidate.mock.calls.map(([filter]) => filter)).toEqual([
    { queryKey: ["posts"], refetchType: "none" },
    { queryKey: extra, refetchType: "none" },
  ]);
  client.clear();
});

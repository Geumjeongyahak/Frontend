import "./setup";
import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "../mocks/handlers/auth.handlers";
import { server } from "../mocks/server";
import { setAccessToken } from "@fsd/shared/api/http";
import { deleteChannel } from "@fsd/entities/content/channel";
import { updateComment } from "@fsd/entities/content/post";
import {
  getPublicPosts,
  getPublicPost,
  getPost,
  createDraft,
  getMyDrafts,
  saveDraft,
  publishPost,
  pinPost,
  detachPostAttachment,
  deletePost,
} from "@fsd/entities/content/post";

const root = API_BASE_URL + "/api/v1";
const channel = root + "/channels/17";
const path = { channelId: 17, postId: 23 };
const post = channel + "/posts/23";
const auth = "Bearer " + VALID_ACCESS_TOKEN;

it("토큰이 있어도 공개 목록과 상세는 인증 헤더 없이 조회한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const headers: (string | null)[] = [];
  server.use(
    http.get(root + "/posts", ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({
        content: [{ title: new URL(request.url).searchParams.get("title") }],
      });
    }),
    http.get(post, ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({ id: 23 });
    }),
  );
  expect(await getPublicPosts({ title: "교칙" })).toEqual({ content: [{ title: "교칙" }] });
  expect(await getPublicPost(path)).toEqual({ id: 23 });
  expect(await getPost(path)).toEqual({ id: 23 });
  expect(headers).toEqual([null, null, auth]);
});

it("초안 생성·목록·저장과 발행·고정·댓글 수정은 같은 채널의 인증 경로를 쓴다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const headers: (string | null)[] = [];
  const echo = async ({ request }: { request: Request }) => {
    headers.push(request.headers.get("authorization"));
    return HttpResponse.json({ body: await request.json(), path: new URL(request.url).pathname });
  };
  server.use(
    http.post(channel + "/posts/drafts", ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({ id: 23 });
    }),
    http.get(channel + "/posts/me/drafts", ({ request }) => {
      headers.push(request.headers.get("authorization"));
      return HttpResponse.json({ content: [{ id: 23 }] });
    }),
    http.put(post + "/draft", echo),
    http.put(post + "/publish", echo),
    http.put(post + "/pin", echo),
    http.put(post + "/comments/8", echo),
  );
  const body = { title: "회의 자료", contentHtml: "<p>본문</p>", allowComment: false };
  const base = "/api/v1/channels/17/posts/23";
  expect(await createDraft(path)).toEqual({ id: 23 });
  expect(await getMyDrafts(path)).toEqual({ content: [{ id: 23 }] });
  expect(await saveDraft(path, { title: body.title })).toEqual({
    body: { title: body.title },
    path: base + "/draft",
  });
  expect(await publishPost(path, body)).toEqual({ body, path: base + "/publish" });
  expect(await pinPost(path, { isPinned: false })).toEqual({
    body: { isPinned: false },
    path: base + "/pin",
  });
  expect(await updateComment({ ...path, commentId: 8 }, { content: "수정" })).toEqual({
    body: { content: "수정" },
    path: base + "/comments/8",
  });
  expect(headers).toEqual(Array(6).fill(auth));
});

it("첨부 해제 거절을 그대로 전달하고 게시글이나 채널을 자동 삭제하지 않는다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const calls: string[] = [];
  server.use(
    http.delete(post + "/attachments/sample", ({ request }) => {
      calls.push("attachment " + request.headers.get("authorization"));
      return HttpResponse.json({ message: "접근 거부" }, { status: 403 });
    }),
    http.delete(post, ({ request }) => {
      calls.push("post " + request.headers.get("authorization"));
      return new HttpResponse(null, { status: 204 });
    }),
    http.delete(channel, ({ request }) => {
      calls.push("channel " + request.headers.get("authorization"));
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await expect(detachPostAttachment({ ...path, fileId: "sample" })).rejects.toMatchObject({
    response: { status: 403 },
  });
  expect(calls).toEqual(["attachment " + auth]);
  await deletePost(path);
  await deleteChannel({ id: 17 });
  expect(calls).toEqual(["attachment " + auth, "post " + auth, "channel " + auth]);
});

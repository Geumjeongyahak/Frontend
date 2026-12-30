import "@/test/setup";
import { HttpResponse, http } from "msw";
import { describe, expect, expectTypeOf, it } from "vitest";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { setAccessToken } from "@/api/client/tokenStorage";
import {
  approveLessonExchangeRequest,
  createLessonExchangeRequest,
  getLessonExchangeRequestDetail,
  getLessonExchangeRequests,
  rejectLessonExchangeRequest,
} from "@fsd/entities/requests/lesson-exchange";
import type {
  ApproveLessonExchangeRequestDto,
  LessonExchangeRequestListItemDto,
  LessonExchangeRequestListResponseDto,
  LessonExchangeRequestDetailDto,
} from "@fsd/entities/requests/lesson-exchange";

describe("legacy lesson exchange contract", () => {
  it("preserves the response and forwards the list filters and request bodies", async () => {
    setAccessToken("test-access-token");
    const calls: {
      method: string;
      path: string;
      query: string;
      body: unknown;
      auth: string | null;
    }[] = [];
    const response = {
      id: 12,
      title: "교환",
      status: "PENDING",
      approvalAt: "2026-06-01",
      note: "메모",
    };
    const list = { content: [response], page: 0, size: 10, totalElements: 1, totalPages: 1 };
    const base = API_BASE_URL + "/api/v1/lesson-exchange-requests";
    async function record(request: Request) {
      const url = new URL(request.url);
      const text = await request.text();
      calls.push({
        method: request.method,
        path: url.pathname,
        query: url.search,
        body: text ? JSON.parse(text) : null,
        auth: request.headers.get("authorization"),
      });
    }
    server.use(
      http.get(base, async ({ request }) => {
        await record(request);
        return HttpResponse.json(list);
      }),
      http.post(base, async ({ request }) => {
        await record(request);
        return HttpResponse.json(response);
      }),
      http.get(base + "/12", async ({ request }) => {
        await record(request);
        return HttpResponse.json(response);
      }),
      http.patch(base + "/12/approve", async ({ request }) => {
        await record(request);
        return HttpResponse.json(response);
      }),
      http.patch(base + "/12/reject", async ({ request }) => {
        await record(request);
        return HttpResponse.json(response);
      }),
    );
    const listResult = getLessonExchangeRequests({
      status: "PENDING",
      mine: true,
      keyword: "교환",
    });
    expectTypeOf(listResult).toEqualTypeOf<Promise<LessonExchangeRequestListResponseDto>>();
    expect(await listResult).toEqual(list);
    const body = { lessonDate: "2026-06-01", title: "교환", content: "사유" };
    const createResult = createLessonExchangeRequest(body);
    expectTypeOf(createResult).toEqualTypeOf<Promise<LessonExchangeRequestDetailDto>>();
    expect(await createResult).toEqual(response);
    const detailResult = getLessonExchangeRequestDetail({ requestId: 12 });
    expectTypeOf(detailResult).toEqualTypeOf<Promise<LessonExchangeRequestDetailDto>>();
    expect(await detailResult).toEqual(response);
    const approveResult = approveLessonExchangeRequest(
      { requestId: 12 },
      { exchangeWithUserId: 7 },
    );
    expectTypeOf(approveResult).toEqualTypeOf<Promise<LessonExchangeRequestDetailDto>>();
    expect(await approveResult).toEqual(response);
    const rejectResult = rejectLessonExchangeRequest({ requestId: 12 }, { note: "반려" });
    expectTypeOf(rejectResult).toEqualTypeOf<Promise<LessonExchangeRequestDetailDto>>();
    expect(await rejectResult).toEqual(response);
    expect(calls.map(({ method, path, body }) => ({ method, path, body }))).toEqual([
      { method: "GET", path: "/api/v1/lesson-exchange-requests", body: null },
      { method: "POST", path: "/api/v1/lesson-exchange-requests", body },
      { method: "GET", path: "/api/v1/lesson-exchange-requests/12", body: null },
      {
        method: "PATCH",
        path: "/api/v1/lesson-exchange-requests/12/approve",
        body: { exchangeWithUserId: 7 },
      },
      {
        method: "PATCH",
        path: "/api/v1/lesson-exchange-requests/12/reject",
        body: { note: "반려" },
      },
    ]);
    expect(new URLSearchParams(calls[0].query).get("keyword")).toBe("교환");
    expect(new URLSearchParams(calls[0].query).get("mine")).toBe("true");
    expect(calls.every((call) => call.auth === "Bearer test-access-token")).toBe(true);
  });
});

it("preserves the approval body and propagates request failures", async () => {
  expectTypeOf<typeof approveLessonExchangeRequest>()
    .parameter(1)
    .toEqualTypeOf<ApproveLessonExchangeRequestDto | undefined>();
  expectTypeOf<{ exchangeWithUserId: number }>().toMatchTypeOf<ApproveLessonExchangeRequestDto>();
  expectTypeOf<{ proposalId: number }>().toMatchTypeOf<ApproveLessonExchangeRequestDto>();
  expectTypeOf<LessonExchangeRequestListItemDto["id"]>().toEqualTypeOf<number | undefined>();
  expectTypeOf<LessonExchangeRequestDetailDto["approvalAt"]>().toEqualTypeOf<string | undefined>();
  setAccessToken("test-access-token");
  server.use(
    http.get(API_BASE_URL + "/api/v1/lesson-exchange-requests/12", () =>
      HttpResponse.json({ message: "조회 실패" }, { status: 400 }),
    ),
  );
  await expect(getLessonExchangeRequestDetail({ requestId: 12 })).rejects.toMatchObject({
    response: { status: 400 },
  });
});

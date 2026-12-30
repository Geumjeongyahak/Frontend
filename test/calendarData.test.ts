import "./setup";
import { http, HttpResponse } from "msw";
import { it, expect } from "vitest";
import { server } from "@/mocks/server";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { getAllEvents } from "@fsd/entities/learning/event";
import { filterEventsInDateRange } from "@fsd/entities/learning/event";
import { eventQueryKeys } from "@fsd/entities/learning/event";

it("collects public event pages in order and preserves the date range", async () => {
  const startDate = "2097-05-01",
    endDate = "2097-05-31";
  const queries: URLSearchParams[] = [];
  server.use(
    http.get(API_BASE_URL + "/api/v1/events", ({ request }) => {
      const params = new URL(request.url).searchParams;
      queries.push(params);
      const id = Number(params.get("page"));
      return HttpResponse.json({
        content: [{ id, eventDate: [startDate, endDate, "2097-06-01"][id] }],
        totalPages: 3,
      });
    }),
  );
  const result = await getAllEvents({ startDate, endDate, size: 1 });
  expect(result.content?.map((x) => x.id)).toEqual([0, 1, 2]);
  expect(result.totalElements).toBe(3);
  expect(queries).toHaveLength(3);
  for (const q of queries)
    expect(Object.fromEntries(q)).toMatchObject({ startDate, endDate, size: "1" });
  expect(filterEventsInDateRange(result.content, startDate, endDate).map((x) => x.id)).toEqual([
    0, 1,
  ]);
  expect(eventQueryKeys.monthly(startDate, endDate)).toEqual([
    "events",
    "monthly",
    { from: startDate, to: endDate },
  ]);
  expect(eventQueryKeys.weekly(startDate, endDate)).toEqual([
    "events",
    "weekly",
    { from: startDate, to: endDate },
  ]);
});

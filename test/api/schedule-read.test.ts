import "@/test/setup";
import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { getClassrooms } from "@/api/classroom/classroom.api";
import { getLessons } from "@fsd/entities/learning/lesson";
import { setAccessToken } from "@/api/client/tokenStorage";
import { queryKeys } from "@/lib/queryKeys";
import {
  classroomQueryKeys,
  getClassrooms as entityGetClassrooms,
} from "@fsd/entities/organization/classroom";
import { getLessons as entityGetLessons, lessonQueryKeys } from "@fsd/entities/learning/lesson";

it("preserves classroom and lesson read requests, including omitted classroom filters", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const observed: Array<{ path: string; search: string; authorization: string | null }> = [];
  const capture = (request: Request) => {
    const url = new URL(request.url);
    observed.push({
      path: url.pathname,
      search: url.search,
      authorization: request.headers.get("authorization"),
    });
  };
  server.use(
    http.get(API_BASE_URL + "/api/v1/classrooms", ({ request }) => {
      capture(request);
      return HttpResponse.json({ content: [{ id: 7 }] });
    }),
    http.get(API_BASE_URL + "/api/v1/lessons", ({ request }) => {
      capture(request);
      return HttpResponse.json([{ lessonId: 9 }]);
    }),
  );
  await expect(getClassrooms()).resolves.toEqual({ content: [{ id: 7 }] });
  await expect(getClassrooms({ name: "Blue", page: 0 })).resolves.toEqual({ content: [{ id: 7 }] });
  await expect(getLessons({ from: "2026-06-01", to: "2026-06-30" })).resolves.toEqual([
    { lessonId: 9 },
  ]);
  expect(observed).toEqual([
    { path: "/api/v1/classrooms", search: "", authorization: "Bearer " + VALID_ACCESS_TOKEN },
    {
      path: "/api/v1/classrooms",
      search: "?name=Blue&page=0",
      authorization: "Bearer " + VALID_ACCESS_TOKEN,
    },
    {
      path: "/api/v1/lessons",
      search: "?from=2026-06-01&to=2026-06-30",
      authorization: "Bearer " + VALID_ACCESS_TOKEN,
    },
  ]);
});

it("preserves classroom and lesson cache keys for all variants", () => {
  expect(entityGetClassrooms).toBe(getClassrooms);
  expect(entityGetLessons).toBe(getLessons);
  expect(queryKeys.classrooms).toBe(classroomQueryKeys);
  expect(queryKeys.lessons).toBe(lessonQueryKeys);
  expect(queryKeys.classrooms.list()).toEqual(["classrooms", "list"]);
  expect(queryKeys.lessons.monthly("a", "b")).toEqual([
    "lessons",
    "monthly",
    { from: "a", to: "b" },
  ]);
  expect(queryKeys.lessons.weekly("a", "b")).toEqual(["lessons", "weekly", { from: "a", to: "b" }]);
  expect(queryKeys.lessons.myWeekly("a", "b")).toEqual([
    "lessons",
    "me",
    "weekly",
    { from: "a", to: "b" },
  ]);
});

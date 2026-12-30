import "../test/setup";

import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { setAccessToken } from "@/api/client/tokenStorage";
import {
  createClassInfo,
  createDepartmentInfo,
  createHistory,
  deleteClassInfo,
  deleteDepartmentInfo,
  deleteHistory,
  getClassInfos,
  getDepartmentInfos,
  getHistories,
  updateClassInfo,
  updateDepartmentInfo,
  updateHistory,
} from "@/api/siteContent/siteContent.api";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { queryKeys } from "@/lib/queryKeys";
import { siteContentQueryKeys } from "@fsd/entities/content/site-content";

const history = { title: "개교", historyDate: "2026-03-01", detail: "시작" };
const department = { title: "교무부", name: "김교사", responsibilities: ["학사"] };
const classInfo = { name: "벚꽃반", groupId: "weekday", description: ["한글"] };

const sections = [
  {
    path: "history",
    read: getHistories,
    create: () => createHistory(history),
    update: () => updateHistory({ historyId: 7 }, history),
    remove: () => deleteHistory({ historyId: 7 }),
    body: history,
  },
  {
    path: "departments",
    read: getDepartmentInfos,
    create: () => createDepartmentInfo(department),
    update: () => updateDepartmentInfo({ departmentInfoId: 7 }, department),
    remove: () => deleteDepartmentInfo({ departmentInfoId: 7 }),
    body: department,
  },
  {
    path: "classes",
    read: getClassInfos,
    create: () => createClassInfo(classInfo),
    update: () => updateClassInfo({ classInfoId: 7 }, classInfo),
    remove: () => deleteClassInfo({ classInfoId: 7 }),
    body: classInfo,
  },
];

describe("site content HTTP contracts", () => {
  it("retains the legacy site content query keys", () => {
    expect(siteContentQueryKeys.history()).toEqual(["site-content", "history"]);
    expect(siteContentQueryKeys.departments()).toEqual(["site-content", "departments"]);
    expect(siteContentQueryKeys.classes()).toEqual(["site-content", "classes"]);
    expect(queryKeys.siteContent).toBe(siteContentQueryKeys);
  });

  it.each(sections)("$path reads publicly even when a token exists", async ({ path, read }) => {
    setAccessToken(VALID_ACCESS_TOKEN);
    const response = { marker: path };
    let authorization: string | null | undefined;
    server.use(
      http.get(`${API_BASE_URL}/api/v1/site-contents/${path}`, ({ request }) => {
        authorization = request.headers.get("authorization");
        return HttpResponse.json(response);
      }),
    );
    await expect(read()).resolves.toEqual(response);
    expect(authorization).toBeNull();
  });

  it.each(sections)(
    "$path writes through authenticated endpoints",
    async ({ path, create, update, remove, body }) => {
      setAccessToken(VALID_ACCESS_TOKEN);
      const url = `${API_BASE_URL}/api/v1/site-contents/${path}`;
      const seen: unknown[] = [];
      const capture = async (request: Request) => {
        seen.push([
          request.method,
          new URL(request.url).pathname,
          request.headers.get("authorization"),
          request.method === "DELETE" ? null : await request.json(),
        ]);
        return HttpResponse.json({ id: 7 });
      };
      server.use(
        http.post(url, ({ request }) => capture(request)),
        http.put(`${url}/7`, ({ request }) => capture(request)),
        http.delete(`${url}/7`, ({ request }) => capture(request)),
      );
      await expect(create()).resolves.toEqual({ id: 7 });
      await expect(update()).resolves.toEqual({ id: 7 });
      await expect(remove()).resolves.toBeUndefined();
      const pathname = `/api/v1/site-contents/${path}`;
      const token = `Bearer ${VALID_ACCESS_TOKEN}`;
      expect(seen).toEqual([
        ["POST", pathname, token, body],
        ["PUT", `${pathname}/7`, token, body],
        ["DELETE", `${pathname}/7`, token, null],
      ]);
    },
  );

  it.each(sections)(
    "$path propagates read and write failures",
    async ({ path, read, create, update, remove }) => {
      const url = `${API_BASE_URL}/api/v1/site-contents/${path}`;
      const deny = () => HttpResponse.json({ message: "denied" }, { status: 403 });
      server.use(
        http.get(url, deny),
        http.post(url, deny),
        http.put(`${url}/7`, deny),
        http.delete(`${url}/7`, deny),
      );
      for (const operation of [read, create, update, remove]) {
        await expect(operation()).rejects.toMatchObject({ response: { status: 403 } });
      }
    },
  );
});

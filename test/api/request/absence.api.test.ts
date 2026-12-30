import "@/test/setup";
import { expect, it } from "vitest";
import { http, HttpResponse } from "msw";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { setAccessToken } from "@/api/client/tokenStorage";
import { absenceRequestQueryKeys } from "@fsd/entities/requests/absence-request";
import {
  createAbsenceRequest,
  getAbsenceRequestDetail,
  updateAbsenceRequest,
  deleteAbsenceRequest,
  approveAbsenceRequest,
  rejectAbsenceRequest,
} from "@fsd/entities/requests/absence-request";

const path = { requestId: 17 };
const input = { lessonDate: "2099-06-08", title: "결강 신청", reason: "사유" };

it("retains absence list and detail keys independently of other requests", () => {
  expect(absenceRequestQueryKeys.list()).toEqual(["absence-requests"]);
  expect(absenceRequestQueryKeys.detail(17)).toEqual(["absence-request", 17]);
});

it("preserves absence write payloads, approval, rejection and empty deletion responses", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const change = { title: "수정", reason: "새 사유" };
  let auth: string | null = null;
  server.use(
    http.patch(API_BASE_URL + "/api/v1/absence-requests/17", async ({ request }) => {
      auth = request.headers.get("authorization");
      return HttpResponse.json(await request.json());
    }),
  );
  await expect(createAbsenceRequest(input)).resolves.toMatchObject(input);
  await expect(getAbsenceRequestDetail(path)).resolves.toMatchObject({ id: 17 });
  await expect(updateAbsenceRequest(path, change)).resolves.toEqual(change);
  expect(auth).toBe("Bearer " + VALID_ACCESS_TOKEN);
  await expect(approveAbsenceRequest(path)).resolves.toMatchObject({ id: 17, status: "APPROVED" });
  await expect(rejectAbsenceRequest(path, { note: "검토" })).resolves.toMatchObject({
    id: 17,
    status: "REJECTED",
    note: "검토",
  });
  await expect(deleteAbsenceRequest(path)).resolves.toBeUndefined();
});

it("propagates invalid absence request errors", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  await expect(createAbsenceRequest({ ...input, reason: "" })).rejects.toMatchObject({
    response: { status: 400 },
  });
});

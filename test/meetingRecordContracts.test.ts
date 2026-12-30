import "./setup";
import { HttpResponse, http } from "msw";
import { expect, it, vi } from "vitest";
import { authClient } from "@fsd/shared/api";
import { setAccessToken } from "@/api/client/tokenStorage";
import { meetingRecordQueryKeys } from "@fsd/entities/meeting-record";
import { queryKeys } from "@/lib/queryKeys";
import {
  attachMeetingRecordFile,
  deleteAbsenceReport,
  deleteMeetingRecordAttachment,
  getMeetingRecords,
  linkMeetingRecordAttachment,
  updateAbsenceReport,
  updateMeetingRecord,
} from "@/api/meetingRecord/meetingRecord.api";
import { API_BASE_URL, VALID_ACCESS_TOKEN } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const base = API_BASE_URL + "/api/v1/meeting-records";

it("회의록 조회 키는 기존 목록·상세 캐시 형식을 유지한다", () => {
  const params = { page: 0, size: 10, keyword: "교학", mineOnly: true };
  expect(meetingRecordQueryKeys.list(params)).toEqual(["meeting-records", "list", params]);
  expect(meetingRecordQueryKeys.detail(7)).toEqual(["meeting-records", "detail", 7]);
  expect(queryKeys.meetingRecords).toBe(meetingRecordQueryKeys);
});

it("회의록 첨부 multipart는 지정한 파일 이름과 내용을 전달한다", async () => {
  const post = vi.spyOn(authClient, "post").mockResolvedValueOnce({ data: { fileId: "file-1" } });
  try {
    await attachMeetingRecordFile(
      { recordId: 7 },
      new File(["synthetic contents"], "original.pdf", { type: "application/pdf" }),
      "renamed.pdf",
    );
    const [url, body, options] = post.mock.calls[0];
    expect(url).toBe("/api/v1/meeting-records/7/attachments");
    expect(options).toEqual({ headers: { "Content-Type": "multipart/form-data" } });
    const file = (body as FormData).get("file");
    expect(file).toBeInstanceOf(File);
    expect((file as File).name).toBe("renamed.pdf");
    const content = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = reject;
      reader.readAsText(file as File);
    });
    expect(content).toBe("synthetic contents");
  } finally {
    post.mockRestore();
  }
});

it("회의록 조회는 인증과 mineOnly 양쪽 값을 전달한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const requests: { authorization: string | null; mineOnly: string | null }[] = [];
  server.use(
    http.get(base, ({ request }) => {
      requests.push({
        authorization: request.headers.get("authorization"),
        mineOnly: new URL(request.url).searchParams.get("mineOnly"),
      });
      return HttpResponse.json({ content: [] });
    }),
  );
  await getMeetingRecords({ mineOnly: false });
  await getMeetingRecords({ mineOnly: true });
  expect(requests).toEqual([
    { authorization: "Bearer " + VALID_ACCESS_TOKEN, mineOnly: "false" },
    { authorization: "Bearer " + VALID_ACCESS_TOKEN, mineOnly: "true" },
  ]);
});

it("첨부 업로드·연결·삭제는 인증과 파일 식별자를 전달한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const observed: unknown[] = [];
  server.use(
    http.post(base + "/7/attachments", async ({ request }) => {
      const contentType = request.headers.get("content-type") ?? "";
      observed.push({
        authorization: request.headers.get("authorization"),
        value: contentType.includes("multipart/form-data") ? "multipart" : await request.json(),
      });
      return HttpResponse.json({ fileId: "file-1" });
    }),
    http.delete(base + "/7/attachments/file-1", ({ request }) => {
      observed.push({ authorization: request.headers.get("authorization"), deleted: "file-1" });
      return new HttpResponse(null, { status: 204 });
    }),
  );
  await attachMeetingRecordFile(
    { recordId: 7 },
    new File(["test"], "minutes.pdf", { type: "application/pdf" }),
    "minutes.pdf",
  );
  await linkMeetingRecordAttachment({ recordId: 7 }, { fileId: "file-1", sortOrder: 2 });
  await deleteMeetingRecordAttachment({ recordId: 7, fileId: "file-1" });
  const authorization = "Bearer " + VALID_ACCESS_TOKEN;
  expect(observed).toEqual([
    { authorization, value: "multipart" },
    { authorization, value: { fileId: "file-1", sortOrder: 2 } },
    { authorization, deleted: "file-1" },
  ]);
});

it("회의록·불참 사유 변경의 거부 응답을 호출자에게 전달한다", async () => {
  setAccessToken(VALID_ACCESS_TOKEN);
  const bodies: unknown[] = [];
  server.use(
    http.patch(base + "/7", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ message: "변경 거부" }, { status: 403 });
    }),
    http.patch(base + "/7/absence-reports/9", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({ message: "변경 거부" }, { status: 403 });
    }),
    http.delete(base + "/7/absence-reports/9", () =>
      HttpResponse.json({ message: "삭제 거부" }, { status: 403 }),
    ),
  );
  await expect(
    updateMeetingRecord({ recordId: 7 }, { status: "AFTER_MEETING" }),
  ).rejects.toMatchObject({ response: { status: 403 } });
  await expect(
    updateAbsenceReport(
      { recordId: 7, absenceReportId: 9 },
      { reason: "수정 사유", opinion: "수정 의견" },
    ),
  ).rejects.toMatchObject({ response: { status: 403 } });
  await expect(deleteAbsenceReport({ recordId: 7, absenceReportId: 9 })).rejects.toMatchObject({
    response: { status: 403 },
  });
  expect(bodies).toEqual([
    { status: "AFTER_MEETING" },
    { reason: "수정 사유", opinion: "수정 의견" },
  ]);
});

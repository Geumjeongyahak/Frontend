import "./setup";

import { HttpResponse, http } from "msw";
import { expect, it } from "vitest";
import {
  confirmEmailVerification,
  resendEmailVerification,
} from "@fsd/features/auth/auth-by-email";
import {
  connectGoogleToLocalAccount,
  connectLocalAccount,
} from "@fsd/features/auth/auth-by-google";
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from "@/api/client/tokenStorage";
import {
  API_BASE_URL,
  VALID_ACCESS_TOKEN,
  VALID_REFRESH_TOKEN,
} from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

it("이메일 인증과 재발송은 저장된 토큰 없이 공개 요청을 보낸다", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  const requests: unknown[] = [];
  const record = async ({ request }: { request: Request }) => {
    requests.push([
      new URL(request.url).pathname,
      request.headers.get("authorization"),
      await request.json(),
    ]);
    return HttpResponse.json({ message: "완료" });
  };
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/email-verification/confirm", record),
    http.post(API_BASE_URL + "/api/v1/auth/email-verification/resend", record),
  );
  const confirm = { email: "sample@example.test", verificationCode: "123456" };
  const resend = { email: "sample@example.test" };
  expect(await confirmEmailVerification(confirm)).toEqual({ message: "완료" });
  expect(await resendEmailVerification(resend)).toEqual({ message: "완료" });
  expect(requests).toEqual([
    ["/api/v1/auth/email-verification/confirm", null, confirm],
    ["/api/v1/auth/email-verification/resend", null, resend],
  ]);
  expect(getAccessToken()).toBe(VALID_ACCESS_TOKEN);
  clearTokens();
});

it("Google 연결은 로그인 상태에 따라 공개 또는 인증 요청을 사용하고 실패 시 토큰을 유지한다", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  const requests: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/google/connect", async ({ request }) => {
      requests.push([request.headers.get("authorization"), await request.json()]);
      return HttpResponse.json({ message: "거부" }, { status: 403 });
    }),
  );
  const body = { tempToken: "temporary" };
  await expect(connectGoogleToLocalAccount(body)).rejects.toMatchObject({
    response: { status: 403 },
  });
  await expect(connectLocalAccount(body)).rejects.toMatchObject({ response: { status: 403 } });
  expect(requests).toEqual([
    [null, body],
    ["Bearer " + VALID_ACCESS_TOKEN, body],
  ]);
  expect(getAccessToken()).toBe(VALID_ACCESS_TOKEN);
  expect(getRefreshToken()).toBe(VALID_REFRESH_TOKEN);
  clearTokens();
});

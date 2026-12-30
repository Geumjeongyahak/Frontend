import {
  RequestStatusBadge as PublicBadge,
  formatRequestStatus as publicFormat,
  normalizeRequestStatusTone as publicTone,
} from "@fsd/shared/ui/request-status";
import "./setup";
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import RequestStatusBadge from "@/pwa/requests/components/RequestStatusBadge";
import { formatRequestStatus, normalizeRequestStatusTone } from "@fsd/shared/ui/request-status";

afterEach(cleanup);

it.each([
  ["APPROVED", "승인", "APPROVED", "rgb(79, 143, 39)"],
  ["PURCHASED", "구매 완료", "APPROVED", "rgb(79, 143, 39)"],
  ["CONFIRMED", "결재 확인", "APPROVED", "rgb(79, 143, 39)"],
  ["COMPLETED", "완료", "APPROVED", "rgb(79, 143, 39)"],
  ["REJECTED", "거절됨", "REJECTED", "rgb(218, 58, 48)"],
  ["EXPIRED", "만료", "REJECTED", "rgb(218, 58, 48)"],
  ["CANCELLED", "취소됨", "REJECTED", "rgb(218, 58, 48)"],
  ["PENDING", "대기 중", "PENDING", "rgb(93, 93, 93)"],
  ["UNKNOWN", "대기 중", "PENDING", "rgb(93, 93, 93)"],
  [undefined, "대기 중", "PENDING", "rgb(93, 93, 93)"],
] as const)("상태 %s의 문구와 배지 표시", (status, label, tone, color) => {
  expect(formatRequestStatus(status)).toBe(label);
  expect(normalizeRequestStatusTone(status)).toBe(tone);
  render(<RequestStatusBadge label={label} status={status} />);
  const badge = screen.getByText(label);
  if (color) expect(getComputedStyle(badge).color).toBe(color);
  else expect(getComputedStyle(badge).color).toBeTruthy();
});

it("기존 경로는 Shared 공개 API를 재노출한다", () => {
  expect(RequestStatusBadge).toBe(PublicBadge);
  expect(formatRequestStatus).toBe(publicFormat);
  expect(normalizeRequestStatusTone).toBe(publicTone);
});

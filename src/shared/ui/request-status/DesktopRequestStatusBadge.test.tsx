import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { DesktopRequestStatusBadge, RequestStatusBadge } from "./index";

afterEach(cleanup);

it("keeps the desktop detail tones and mobile badge styles distinct", () => {
  render(
    <>
      <DesktopRequestStatusBadge $tone="PENDING">대기</DesktopRequestStatusBadge>
      <DesktopRequestStatusBadge $tone="APPROVED">승인</DesktopRequestStatusBadge>
      <DesktopRequestStatusBadge $tone="REJECTED">거절</DesktopRequestStatusBadge>
      <RequestStatusBadge label="모바일 승인" status="APPROVED" />
    </>,
  );
  expect(getComputedStyle(screen.getByText("대기")).color).toBe("rgb(229, 173, 52)");
  expect(getComputedStyle(screen.getByText("승인")).background).toBe("rgb(220, 244, 234)");
  expect(getComputedStyle(screen.getByText("거절")).color).toBe("rgb(218, 58, 48)");
  expect(getComputedStyle(screen.getByText("승인")).minWidth).toBe("3.5rem");
  expect(getComputedStyle(screen.getByText("모바일 승인")).fontWeight).toBe("700");
});

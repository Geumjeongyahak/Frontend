import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { FileUploadProgressNotice } from "./FileUploadProgressNotice";

afterEach(cleanup);

it("announces the default upload message politely", () => {
  render(<FileUploadProgressNotice />);
  const status = screen.getByRole("status");
  expect(status.textContent).toBe("파일 업로드 중...");
  expect(status.getAttribute("aria-live")).toBe("polite");
  expect(status.querySelector('[aria-hidden="true"]')).toBeTruthy();
});

it("announces a custom message", () => {
  render(<FileUploadProgressNotice message="문서 불러오는 중..." />);
  expect(screen.getByRole("status").textContent).toBe("문서 불러오는 중...");
});

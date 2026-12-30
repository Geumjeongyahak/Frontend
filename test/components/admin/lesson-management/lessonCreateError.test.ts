import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";

import { extractApiErrorMessage } from "@fsd/shared/api";

function axiosErrorWith(status: number, data: unknown) {
  const error = new AxiosError("Request failed");
  error.response = { data, status, statusText: "", headers: {}, config: {} } as AxiosResponse;
  return error;
}

describe("timetable API error messages", () => {
  it("shows the server message for a 409 instead of always claiming a time overlap", () => {
    const error = axiosErrorWith(409, { detail: "이미 같은 교시에 배정된 교사입니다." });

    expect(extractApiErrorMessage(error, "시간표 항목 저장에 실패했습니다.")).toBe(
      "이미 같은 교시에 배정된 교사입니다.",
    );
  });

  it("falls back to the timetable notice when a 409 has no message", () => {
    expect(
      extractApiErrorMessage(axiosErrorWith(409, {}), "시간표 항목 저장에 실패했습니다."),
    ).toBe("시간표 항목 저장에 실패했습니다.");
  });

  it("uses the generic failure message for other errors", () => {
    expect(
      extractApiErrorMessage(axiosErrorWith(500, {}), "시간표 항목 저장에 실패했습니다."),
    ).toBe("시간표 항목 저장에 실패했습니다.");
  });
});

import { describe, expect, it } from "vitest";
import * as userEntity from "@fsd/entities/organization/user";
import {
  formatBirthDate,
  toBirthDateInputValue,
  toResidentRegistrationNumberPrefix,
} from "@/utils/birthDate";

describe("birthDate utils", () => {
  it("formats resident registration number prefix to display birth date", () => {
    expect(formatBirthDate("900101")).toBe("1990.01.01");
    expect(formatBirthDate("250315")).toBe("2025.03.15");
    expect(formatBirthDate("1990-01-01")).toBe("1990.01.01");
  });

  it("maps resident registration number prefix to date input value", () => {
    expect(toBirthDateInputValue("900101")).toBe("1990-01-01");
    expect(toBirthDateInputValue("250315")).toBe("2025-03-15");
    expect(toBirthDateInputValue("1990-01-01")).toBe("1990-01-01");
  });

  it("maps date input value to resident registration number prefix", () => {
    expect(toResidentRegistrationNumberPrefix("1990-01-01")).toBe("900101");
    expect(toResidentRegistrationNumberPrefix("2025-03-15")).toBe("250315");
    expect(toResidentRegistrationNumberPrefix("900101")).toBe("900101");
  });
});

describe("birthDate synthetic boundaries", () => {
  it("keeps the existing two-digit year cutoff", () => {
    expect(toBirthDateInputValue("301231")).toBe("2030-12-31");
    expect(toBirthDateInputValue("310101")).toBe("1931-01-01");
    expect(formatBirthDate("310101")).toBe("1931.01.01");
  });

  it("preserves missing and malformed input results", () => {
    expect(formatBirthDate()).toBe("등록된 생년월일이 없습니다.");
    expect(toBirthDateInputValue("invalid")).toBe("");
    expect(toResidentRegistrationNumberPrefix("2025-03")).toBe("");
  });

  it("preserves format-only handling without calendar validation", () => {
    expect(toBirthDateInputValue("2030-99-99")).toBe("2030-99-99");
    expect(toResidentRegistrationNumberPrefix("2030-99-99")).toBe("309999");
    expect(toResidentRegistrationNumberPrefix("abc-def-ghi")).toBe("bcdefghi");
  });
});

it("re-exports the user entity birth date functions from the legacy path", () => {
  expect(formatBirthDate).toBe(userEntity.formatBirthDate);
  expect(toBirthDateInputValue).toBe(userEntity.toBirthDateInputValue);
  expect(toResidentRegistrationNumberPrefix).toBe(userEntity.toResidentRegistrationNumberPrefix);
});

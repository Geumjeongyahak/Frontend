import "@/test/setup";

import { HttpResponse, http } from "msw";
import { flushSync } from "react-dom";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { LoginPage as LoginForm } from "@fsd/_pages/auth/login";
import { PasswordResetPage as PasswordResetForm } from "@fsd/_pages/auth/password-reset";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
let root: Root;
let container: HTMLDivElement;
let requests: unknown[];

beforeEach(() => {
  navigation.replace.mockClear();
  requests = [];
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});
afterEach(() => {
  flushSync(() => root.unmount());
  container.remove();
});
function input(name: string) {
  const field = container.querySelector<HTMLInputElement>(`input[name="${name}"]`);
  if (!field) throw new Error("Missing field " + name);
  return field;
}
function fill(name: string, value: string) {
  const field = input(name);
  flushSync(() => {
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!.call(field, value);
    field.dispatchEvent(new Event("input", { bubbles: true }));
  });
}
function submit() {
  const form = container.querySelector("form");
  if (!form) throw new Error("Missing form");
  flushSync(() => form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true })));
}

it.each([
  ["/admin", "/admin"],
  ["https://example.invalid/redirect", "/"],
  ["//example.invalid/redirect", "/"],
])("A02 login uses the allowed destination for %s", async (requested, destination) => {
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/login", async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({
        accessToken: "synthetic-access",
        refreshToken: "synthetic-refresh",
      });
    }),
  );
  flushSync(() => root.render(<LoginForm returnTo={requested} />));
  fill("email", "member@example.invalid");
  fill("password", "synthetic-password");
  submit();
  await vi.waitFor(() =>
    expect(navigation.replace).toHaveBeenCalledWith(destination, { scroll: true }),
  );
  expect(requests).toEqual([{ email: "member@example.invalid", password: "synthetic-password" }]);
  expect(getAccessToken()).toBe("synthetic-access");
  expect(getRefreshToken()).toBe("synthetic-refresh");
});

it("A02 rejected login retains the form without storing tokens or navigating", async () => {
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/login", () =>
      HttpResponse.json({ message: "invalid" }, { status: 401 }),
    ),
  );
  flushSync(() => root.render(<LoginForm returnTo="/admin" />));
  fill("email", "member@example.invalid");
  fill("password", "synthetic-password");
  submit();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("입력하신 정보를 다시 확인해주세요."),
  );
  expect(input("email").value).toBe("member@example.invalid");
  expect(getAccessToken()).toBeNull();
  expect(navigation.replace).not.toHaveBeenCalled();
});

it("A02 reset rejects an invalid code and retains the entered password", async () => {
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/password-reset/confirm", async ({ request }) => {
      requests.push(await request.json());
      return HttpResponse.json({ message: "invalid code" }, { status: 400 });
    }),
  );
  flushSync(() =>
    root.render(<PasswordResetForm email="member@example.invalid" resetCode="invalid-code" />),
  );
  fill("password", "synthetic-password");
  fill("confirmPassword", "synthetic-password");
  submit();
  await vi.waitFor(() =>
    expect(container.textContent).toContain("비밀번호 변경 링크가 만료되었거나 올바르지 않습니다."),
  );
  expect(requests).toEqual([
    {
      email: "member@example.invalid",
      resetCode: "invalid-code",
      newPassword: "synthetic-password",
    },
  ]);
  expect(input("password").value).toBe("synthetic-password");
  expect(navigation.replace).not.toHaveBeenCalled();
});

it("A02 reset blocks submission without a link or with mismatched passwords", () => {
  flushSync(() => root.render(<PasswordResetForm email="" resetCode="" />));
  expect(input("password").disabled).toBe(true);
  expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
  flushSync(() =>
    root.render(<PasswordResetForm email="member@example.invalid" resetCode="valid-code" />),
  );
  fill("password", "synthetic-password");
  fill("confirmPassword", "different-password");
  expect(container.querySelector<HTMLButtonElement>('button[type="submit"]')?.disabled).toBe(true);
  expect(container.textContent).toContain("비밀번호와 비밀번호 확인이 일치하지 않습니다.");
  expect(navigation.replace).not.toHaveBeenCalled();
});

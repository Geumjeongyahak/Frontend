import "./setup";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it, vi } from "vitest";
import LoginCard from "@/components/home/LoginCard";
import { API_BASE_URL } from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
afterEach(cleanup);

it("홈 이메일 로그인이 거절되면 기존 입력으로 다시 시도할 수 있다", async () => {
  const bodies: unknown[] = [];
  server.use(
    http.post(API_BASE_URL + "/api/v1/auth/login", async ({ request }) => {
      bodies.push(await request.json());
      return HttpResponse.json({}, { status: 401 });
    }),
  );
  render(<LoginCard />);
  const email = await screen.findByPlaceholderText("이메일");
  const password = screen.getByPlaceholderText("비밀번호");
  const button = screen.getByRole("button", { name: "로그인" });
  expect(button.hasAttribute("disabled")).toBe(true);
  fireEvent.change(email, { target: { value: "home@example.test" } });
  fireEvent.change(password, { target: { value: "example-only" } });
  fireEvent.click(button);
  await screen.findByText("입력하신 정보를 다시 확인해주세요.");
  expect(button.hasAttribute("disabled")).toBe(false);
  fireEvent.click(button);
  await waitFor(() => expect(bodies).toHaveLength(2));
  await waitFor(() => expect(button.hasAttribute("disabled")).toBe(false));
  expect(bodies[0]).toEqual({ email: "home@example.test", password: "example-only" });
  expect(bodies[1]).toEqual(bodies[0]);
});

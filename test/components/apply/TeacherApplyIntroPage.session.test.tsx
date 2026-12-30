import "@/test/setup";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { HttpResponse, http } from "msw";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import TeacherApplyIntroPage from "@/components/apply/TeacherApplyIntroPage";
import { clearTokens, getAccessToken, getRefreshToken, setTokens } from "@/api/client/tokenStorage";
import {
  API_BASE_URL,
  EXPIRED_ACCESS_TOKEN,
  REFRESHED_ACCESS_TOKEN,
  REFRESHED_REFRESH_TOKEN,
  VALID_REFRESH_TOKEN,
} from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";

const navigation = vi.hoisted(() => ({ replace: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => navigation }));
vi.mock("@/components/apply/ApplyLayout", () => ({
  default: ({ children }: { children: React.ReactNode }) => children,
}));
vi.mock("@/components/apply/ApplyAction", () => ({
  ApplyActionLink: ({ children }: { children: React.ReactNode }) => children,
}));

let root: Root;
let container: HTMLDivElement;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  navigation.replace.mockClear();
  setTokens(EXPIRED_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  vi.unstubAllGlobals();
});

async function renderProtectedPages() {
  await act(async () => {
    root.render(
      <>
        <TeacherApplyIntroPage />
        <TeacherApplyIntroPage />
      </>,
    );
  });
}

function deferred() {
  let release!: () => void;
  const promise = new Promise<void>((resolve) => {
    release = resolve;
  });
  return { promise, release };
}

function mockRefresh(outcome: "success" | "failure") {
  const gate = deferred();
  const headers: Array<string | null> = [];
  let refreshCount = 0;
  server.use(
    http.get(`${API_BASE_URL}/api/v1/users/me`, ({ request }) => {
      const header = request.headers.get("authorization");
      headers.push(header);
      return header === `Bearer ${REFRESHED_ACCESS_TOKEN}`
        ? HttpResponse.json({ id: 7, name: "회원" })
        : HttpResponse.json({ message: "expired" }, { status: 401 });
    }),
    http.post(`${API_BASE_URL}/api/v1/auth/refresh`, async () => {
      refreshCount += 1;
      await gate.promise;
      return outcome === "success"
        ? HttpResponse.json({
            accessToken: REFRESHED_ACCESS_TOKEN,
            refreshToken: REFRESHED_REFRESH_TOKEN,
            tokenType: "Bearer",
          })
        : HttpResponse.json({ code: "AUTH004" }, { status: 401 });
    }),
  );
  return { gate, headers, refreshCount: () => refreshCount };
}

describe("SESSION-RETRY-001", () => {
  it("shares one refresh across concurrent protected views and retries with the new token", async () => {
    const { gate, headers, refreshCount } = mockRefresh("success");
    await renderProtectedPages();
    await vi.waitFor(() => expect(headers).toHaveLength(2));
    expect(container.textContent).not.toContain("지원서 작성하기");
    await act(async () => gate.release());
    await vi.waitFor(() =>
      expect(container.textContent?.match(/지원서 작성하기/g)).toHaveLength(2),
    );
    expect(refreshCount()).toBe(1);
    expect(headers.filter((header) => header === `Bearer ${EXPIRED_ACCESS_TOKEN}`)).toHaveLength(2);
    // Token change also refreshes each view session.
    expect(headers.filter((header) => header === `Bearer ${REFRESHED_ACCESS_TOKEN}`)).toHaveLength(
      4,
    );
    expect(navigation.replace).not.toHaveBeenCalled();
  });

  it.each(["logout", "refresh failure"] as const)(
    "hides protected content and redirects when %s occurs during refresh",
    async (reason) => {
      const { gate, headers, refreshCount } = mockRefresh(
        reason === "logout" ? "success" : "failure",
      );
      await renderProtectedPages();
      await vi.waitFor(() => {
        expect(headers).toHaveLength(2);
        expect(refreshCount()).toBe(1);
      });
      if (reason === "logout") {
        await act(async () => clearTokens());
      }
      await act(async () => gate.release());
      await vi.waitFor(() => expect(navigation.replace).toHaveBeenCalledWith("/login"));
      expect(container.textContent).not.toContain("지원서 작성하기");
      expect(getAccessToken()).toBeNull();
      expect(getRefreshToken()).toBeNull();
      expect(headers).toHaveLength(2);
      expect(refreshCount()).toBe(1);
    },
  );
});

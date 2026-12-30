import "./setup";
import { cleanup, render } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import SchedulePage from "@/app/(public)/schedule/page";

const { session, page } = vi.hoisted(() => ({
  session: vi.fn(),
  page: vi.fn<React.FC>(() => null),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push: vi.fn() }) }));
vi.mock("@fsd/entities/organization/user", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@fsd/entities/organization/user")>()),
  useAuthSession: session,
}));
vi.mock("@fsd/_pages/mobile/weekly-schedule", () => ({ MobileWeeklySchedulePage: page }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

it.each([
  ["loading", false, true],
  ["unauthenticated", false, false],
  ["error", false, false],
  ["authenticated", true, false],
] as const)(
  "passes the %s session state to the mobile timetable",
  (status, isAuthenticated, isAuthLoading) => {
    session.mockReturnValue({ status, refreshSession: vi.fn() });
    render(<SchedulePage />);
    expect(page.mock.lastCall?.[0]).toEqual({ isAuthenticated, isAuthLoading });
  },
);

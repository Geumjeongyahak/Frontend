import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import ExchangeAcceptedPage from "./page";

const mocks = vi.hoisted(() => ({
  search: new URLSearchParams(),
  detail: vi.fn(),
  proposals: vi.fn(),
}));

vi.mock("next/navigation", () => ({
  useParams: () => ({ postId: "12" }),
  useRouter: () => ({ push: vi.fn() }),
  useSearchParams: () => mocks.search,
}));
vi.mock("@/hooks/useAuthSession", () => ({
  useAuthSession: () => ({ status: "authenticated", user: { id: 7, name: "신청자" } }),
}));
vi.mock("@/api/lessonExchange/lessonExchange.api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/api/lessonExchange/lessonExchange.api")>()),
  getLessonExchangeRequestDetail: mocks.detail,
  getLessonExchangeProposals: mocks.proposals,
}));

let root: Root;
let container: HTMLDivElement;
let client: QueryClient;

beforeEach(() => {
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  vi.clearAllMocks();
  mocks.search = new URLSearchParams("proposalId=101");
  mocks.detail.mockResolvedValue({
    id: 12,
    title: "교환 신청",
    status: "APPROVED",
    requestedById: 7,
  });
  mocks.proposals.mockResolvedValue([
    {
      id: 101,
      proposedByName: "첫 번째 교원",
      classroomName: "장미반",
      content: "첫 번째 제안 내용",
      status: "ACTIVE",
    },
    {
      id: 102,
      proposedByName: "두 번째 교원",
      classroomName: "목련반",
      content: "두 번째 제안 내용",
      status: "ACTIVE",
    },
  ]);
  client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  container = document.createElement("div");
  document.body.append(container);
  root = createRoot(container);
});

afterEach(() => {
  act(() => root.unmount());
  container.remove();
  client.clear();
  vi.unstubAllGlobals();
});

async function renderPage() {
  await act(async () => {
    root.render(
      <QueryClientProvider client={client}>
        <ExchangeAcceptedPage />
      </QueryClientProvider>,
    );
  });
}

describe("EXCHANGE-ACCEPT-001", () => {
  it("renders only the selected proposal when the query changes and clears invalid selections", async () => {
    await renderPage();
    await vi.waitFor(() => expect(container.textContent).toContain("첫 번째 제안 내용"));
    expect(container.textContent).not.toContain("두 번째 제안 내용");

    mocks.search = new URLSearchParams("proposalId=102");
    await renderPage();
    expect(container.textContent).toContain("두 번째 제안 내용");
    expect(container.textContent).not.toContain("첫 번째 제안 내용");

    for (const query of [
      "proposalId=999",
      "proposalId=bad",
      "proposalId=0",
      "proposalId=-1",
      "proposalId=1.5",
      "",
    ]) {
      mocks.search = new URLSearchParams(query);
      await renderPage();
      expect(container.textContent).not.toContain("첫 번째 제안 내용");
      expect(container.textContent).not.toContain("두 번째 제안 내용");
      expect(container.textContent).toContain("등록된 교환 제안이 없습니다.");
    }
    expect(mocks.proposals).toHaveBeenCalledTimes(1);
    expect(mocks.proposals).toHaveBeenCalledWith({ requestId: 12 });
  });
});

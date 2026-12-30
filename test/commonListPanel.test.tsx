import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import ListPanel, { type ListPanelRow } from "@/components/staff/common/ListPanel";

afterEach(cleanup);

const row: ListPanelRow = {
  id: 12,
  no: "01",
  className: "장미반",
  title: "결강 신청",
  author: "김교원",
  date: "26.06.01",
  status: "승인 대기",
  statusType: "PENDING",
  detailHref: "/requests/12",
};
const props = {
  title: "수업 결강",
  writeLabel: "신청하기",
  writeHref: "/requests/new",
  listPath: "/requests",
  rows: [row],
  currentPage: 2,
  totalPages: 3,
};

it("links to details, writing and pages while preserving query values", () => {
  render(<ListPanel {...props} mineOnly persistentQuery={{ keyword: "국어", flag: true }} />);
  expect(screen.getByRole("link", { name: "결강 신청" }).getAttribute("href")).toBe("/requests/12");
  expect(screen.getByRole("link", { name: "신청하기" }).getAttribute("href")).toBe("/requests/new");
  expect(screen.getByRole("link", { name: "이전 페이지" }).getAttribute("href")).toBe(
    "/requests?keyword=%EA%B5%AD%EC%96%B4&flag=1&mineOnly=1",
  );
  expect(screen.getByRole("link", { name: "다음 페이지" }).getAttribute("href")).toBe(
    "/requests?keyword=%EA%B5%AD%EC%96%B4&flag=1&mineOnly=1&page=3",
  );
  expect(screen.getByRole("link", { name: "2" }).getAttribute("aria-current")).toBe("page");
  expect(screen.getByRole("link", { name: "내 신청서만 보기" }).getAttribute("href")).toBe(
    "/requests",
  );
});

it("shows the empty message and delegates toggle and search actions", () => {
  const toggle = vi.fn();
  const search = vi.fn((event: React.FormEvent) => event.preventDefault());
  render(
    <ListPanel
      {...props}
      rows={[]}
      currentPage={1}
      totalPages={1}
      showWriteButton={false}
      emptyMessage="신청 내역이 없습니다."
      onMineOnlyToggle={toggle}
      searchSlot={
        <form onSubmit={search}>
          <input aria-label="검색어" />
          <button type="submit">검색</button>
        </form>
      }
    />,
  );
  expect(screen.getByText("신청 내역이 없습니다.")).toBeTruthy();
  expect(screen.queryByRole("link", { name: "신청하기" })).toBeNull();
  const button = screen.getByRole("button", { name: "내 신청서만 보기" });
  expect(button.getAttribute("aria-pressed")).toBe("false");
  fireEvent.click(button);
  expect(toggle).toHaveBeenCalledOnce();
  fireEvent.click(screen.getByRole("button", { name: "검색" }));
  expect(search).toHaveBeenCalledOnce();
});

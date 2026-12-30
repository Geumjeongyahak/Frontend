// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, renderHook, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import MobileNotificationPage from "@/pwa/components/MobileNotificationPage";
import { useNotificationInbox } from "@/pwa/hooks/useNotificationInbox";
import {
  addNotificationRecord,
  getNotificationRecords,
  getUnreadNotificationCount,
  markAllNotificationsAsRead,
  type NotificationRecord,
} from "@/pwa/lib/notificationStore";

const navigation = vi.hoisted(() => ({ push: vi.fn(), replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useRouter: () => navigation,
  usePathname: () => "/notifications",
}));

const storageKey = "geumjeongyahak:pwa-notifications";

function record(index: number, overrides: Partial<NotificationRecord> = {}): NotificationRecord {
  return {
    id: String(index),
    title: `제목 ${index}`,
    body: `내용 ${index}`,
    category: "합성 알림",
    targetUrl: `/journal/${index}`,
    receivedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
    read: false,
    ...overrides,
  };
}

beforeEach(() => {
  window.localStorage.clear();
  navigation.push.mockClear();
  navigation.replace.mockClear();
});

afterEach(() => {
  cleanup();
  window.localStorage.clear();
});

describe("notification inbox", () => {
  it("replaces duplicate IDs and retains the newest 50 in date order", () => {
    for (let index = 0; index < 55; index++) {
      addNotificationRecord(record(index));
    }
    addNotificationRecord(record(54, { body: "수정 내용" }));
    const records = getNotificationRecords();
    expect(records).toHaveLength(50);
    expect(records.map(({ id }) => id)).toEqual(
      Array.from({ length: 50 }, (_, index) => String(54 - index)),
    );
    expect(records[0].body).toBe("수정 내용");
    expect(getUnreadNotificationCount()).toBe(50);
    markAllNotificationsAsRead();
    expect(getUnreadNotificationCount()).toBe(0);
    expect(getNotificationRecords().every(({ read }) => read)).toBe(true);
  });

  it("updates mounted inboxes in this tab and on storage events", () => {
    const first = renderHook(useNotificationInbox);
    const second = renderHook(useNotificationInbox);
    act(() => addNotificationRecord(record(1)));
    expect(first.result.current.unreadCount).toBe(1);
    expect(second.result.current.notifications.map(({ id }) => id)).toEqual(["1"]);
    act(() => {
      window.localStorage.setItem(storageKey, JSON.stringify([record(2, { read: true })]));
      window.dispatchEvent(new StorageEvent("storage", { key: storageKey }));
    });
    expect(first.result.current.notifications.map(({ id }) => id)).toEqual(["2"]);
    expect(second.result.current.unreadCount).toBe(0);
    act(() => first.result.current.markAllAsRead());
    expect(getNotificationRecords()[0].read).toBe(true);
  });

  it("marks notifications read on entry and navigates to the selected target", () => {
    addNotificationRecord(record(3));
    render(<MobileNotificationPage />);
    expect(screen.getByText("내용 3")).toBeTruthy();
    expect(getUnreadNotificationCount()).toBe(0);
    fireEvent.click(screen.getByRole("button", { name: /내용 3/ }));
    expect(navigation.push).toHaveBeenCalledWith("/journal/3");
  });

  it("renders the empty state and handles malformed stored JSON", () => {
    window.localStorage.setItem(storageKey, "{");
    expect(getNotificationRecords()).toEqual([]);
    render(<MobileNotificationPage />);
    expect(screen.getByText("아직 수신된 알림이 없습니다.")).toBeTruthy();
  });
});

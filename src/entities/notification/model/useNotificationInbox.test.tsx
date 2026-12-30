// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { renderToString } from "react-dom/server";
import { afterEach, expect, it } from "vitest";
import { restoreNotificationStore } from "./notification.store";
import { useNotificationInbox } from "./useNotificationInbox";

afterEach(() => {
  cleanup();
  window.localStorage.clear();
  restoreNotificationStore();
});

it("restores persisted notifications after mounting with an empty server snapshot", () => {
  window.localStorage.setItem(
    "geumjeongyahak:pwa-notifications",
    JSON.stringify([
      {
        id: "1",
        title: "합성 알림",
        body: "내용",
        category: "일정",
        targetUrl: "/schedule",
        receivedAt: "2026-01-01T00:00:00Z",
        read: false,
      },
    ]),
  );

  function ServerSnapshot() {
    return <span>{useNotificationInbox().unreadCount}</span>;
  }

  expect(renderToString(<ServerSnapshot />)).toContain(">0<");
  const { result, unmount } = renderHook(useNotificationInbox);
  expect(result.current.unreadCount).toBe(1);
  act(() => result.current.markAllAsRead());
  expect(result.current.unreadCount).toBe(0);
  unmount();
  expect(renderHook(useNotificationInbox).result.current.notifications[0].read).toBe(true);
});

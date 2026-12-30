import { cleanup, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { MobileBootstrap } from "@fsd/_app/bootstrap/mobile";

const mocks = vi.hoisted(() => ({
  status: "unauthenticated",
  addNotificationRecord: vi.fn(),
  syncPushSubscription: vi.fn(),
}));
vi.mock("@fsd/entities/organization/user", () => ({
  useAuthSession: () => ({ status: mocks.status }),
  refreshSession: vi.fn(),
}));
vi.mock("@fsd/entities/notification", () => ({
  addNotificationRecord: mocks.addNotificationRecord,
}));
vi.mock("@fsd/features/notifications/subscribe-push", () => ({
  syncPushSubscription: mocks.syncPushSubscription,
}));

let worker: EventTarget & { register: ReturnType<typeof vi.fn> };
let registration: EventTarget & { update: ReturnType<typeof vi.fn> };
const original = Object.getOwnPropertyDescriptor(navigator, "serviceWorker");

beforeEach(() => {
  vi.resetAllMocks();
  mocks.status = "unauthenticated";
  registration = Object.assign(new EventTarget(), { update: vi.fn(async () => undefined) });
  worker = Object.assign(new EventTarget(), { register: vi.fn(async () => registration) });
  Object.defineProperty(navigator, "serviceWorker", { configurable: true, value: worker });
});

afterEach(() => {
  cleanup();
  if (original) Object.defineProperty(navigator, "serviceWorker", original);
  else Reflect.deleteProperty(navigator, "serviceWorker");
});

it("registers the worker, tolerates registration failure and removes its message listener", async () => {
  worker.register.mockRejectedValueOnce(new Error("synthetic registration failure"));
  const view = render(<MobileBootstrap />);
  expect(worker.register).toHaveBeenCalledExactlyOnceWith("/sw.js");
  expect(mocks.syncPushSubscription).not.toHaveBeenCalled();
  worker.dispatchEvent(new MessageEvent("message", { data: { type: "OTHER", payload: {} } }));
  worker.dispatchEvent(
    new MessageEvent("message", { data: { type: "PWA_NOTIFICATION_RECEIVED" } }),
  );
  expect(mocks.addNotificationRecord).not.toHaveBeenCalled();
  const data = {
    type: "PWA_NOTIFICATION_RECEIVED",
    payload: {
      notification: { title: "합성 제목", body: "내용" },
      data: {
        notificationId: "n-1",
        category: "게시판",
        targetUrl: "/staff/board",
        receivedAt: "2026-01-01",
      },
    },
  };
  worker.dispatchEvent(new MessageEvent("message", { data }));
  expect(mocks.addNotificationRecord).toHaveBeenCalledExactlyOnceWith({
    id: "n-1",
    title: "합성 제목",
    body: "내용",
    category: "게시판",
    targetUrl: "/staff/board",
    receivedAt: "2026-01-01",
    read: false,
  });
  view.unmount();
  worker.dispatchEvent(new MessageEvent("message", { data }));
  expect(mocks.addNotificationRecord).toHaveBeenCalledTimes(1);
});

it("syncs on authentication and cleans up even when synchronization resolves after unmount", async () => {
  const unsubscribe = vi.fn();
  let resolveSync!: (cleanup: () => void) => void;
  mocks.syncPushSubscription.mockReturnValue(
    new Promise<() => void>((resolve) => {
      resolveSync = resolve;
    }),
  );
  const view = render(<MobileBootstrap />);
  mocks.status = "authenticated";
  view.rerender(<MobileBootstrap />);
  expect(mocks.syncPushSubscription).toHaveBeenCalledOnce();
  const options = mocks.syncPushSubscription.mock.calls[0][0] as {
    onMessageReceived: (payload: unknown) => void;
  };
  options.onMessageReceived({
    data: {
      messageId: "m-1",
      title: "제목",
      body: "본문",
      url: "/notifications",
      receivedAt: "2026-01-01",
    },
  });
  expect(mocks.addNotificationRecord).toHaveBeenCalledWith({
    id: "m-1",
    title: "제목",
    body: "본문",
    category: "알림",
    targetUrl: "/notifications",
    receivedAt: "2026-01-01",
    read: false,
  });
  view.unmount();
  resolveSync(unsubscribe);
  await waitFor(() => expect(unsubscribe).toHaveBeenCalledOnce());
  expect(worker.register).toHaveBeenCalledOnce();
  registration.dispatchEvent(new Event("updatefound"));
  expect(registration.update).not.toHaveBeenCalled();
});

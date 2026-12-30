import "@/test/setup";

import { beforeEach, describe, expect, it, vi } from "vitest";
import { getToken, isSupported, onMessage } from "firebase/messaging";

import { getAdminPushConfig, subscribePush } from "@fsd/features/notifications/subscribe-push";

import {
  PUSH_TOKEN_STORAGE_KEY,
  syncPushSubscription,
} from "@fsd/features/notifications/subscribe-push";

vi.mock("@fsd/features/notifications/subscribe-push/api/push.api", () => ({
  getAdminPushConfig: vi.fn(async () => ({
    enabled: true,
    apiKey: "api-key",
    authDomain: "auth.example.com",
    projectId: "project-id",
    storageBucket: "bucket",
    messagingSenderId: "sender-id",
    appId: "app-id",
    vapidKey: "vapid-key",
  })),
  subscribePush: vi.fn(async () => ({ id: 1, active: true, deviceType: "WEB" })),
}));

vi.mock("firebase/app", () => ({
  getApps: vi.fn(() => []),
  initializeApp: vi.fn(() => ({ name: "firebase-app" })),
}));

vi.mock("firebase/messaging", () => ({
  getMessaging: vi.fn(() => ({ name: "messaging" })),
  getToken: vi.fn(async () => "fcm-token"),
  isSupported: vi.fn(async () => true),
  onMessage: vi.fn(() => vi.fn()),
}));

function setNotification(permission: NotificationPermission, requestPermission = vi.fn()) {
  Object.defineProperty(window, "Notification", {
    configurable: true,
    value: {
      permission,
      requestPermission,
    },
  });
}

function setServiceWorker() {
  Object.defineProperty(navigator, "serviceWorker", {
    configurable: true,
    value: {
      ready: Promise.resolve({
        active: {
          postMessage: vi.fn(),
        },
      }),
    },
  });
}

describe("syncPushSubscription", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setServiceWorker();
  });

  it("does not request browser permission during silent sync", async () => {
    const requestPermission = vi.fn();
    setNotification("default", requestPermission);

    await syncPushSubscription();

    expect(requestPermission).not.toHaveBeenCalled();
    expect(subscribePush).not.toHaveBeenCalled();
  });

  it("requests permission only when asked and subscribes a new token", async () => {
    const requestPermission = vi.fn(async () => "granted" as NotificationPermission);
    setNotification("default", requestPermission);

    await syncPushSubscription({ requestPermission: true });

    expect(requestPermission).toHaveBeenCalledTimes(1);
    expect(subscribePush).toHaveBeenCalledWith({ token: "fcm-token", deviceType: "WEB" });
    expect(window.localStorage.getItem(PUSH_TOKEN_STORAGE_KEY)).toBe("fcm-token");
  });

  it("does not subscribe when backend push config is disabled", async () => {
    vi.mocked(getAdminPushConfig).mockResolvedValueOnce({
      enabled: false,
      apiKey: "api-key",
      projectId: "project-id",
      messagingSenderId: "sender-id",
      appId: "app-id",
      vapidKey: "vapid-key",
    });
    setNotification("granted");

    await syncPushSubscription();

    expect(subscribePush).not.toHaveBeenCalled();
  });
});

describe("push subscription lifecycle", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    setServiceWorker();
    setNotification("granted");
    localStorage.clear();
  });

  it("skips permission and configuration when messaging is unsupported", async () => {
    const requestPermission = vi.fn();
    setNotification("default", requestPermission);
    vi.mocked(isSupported).mockResolvedValueOnce(false);

    await expect(syncPushSubscription({ requestPermission: true })).resolves.toBeUndefined();
    expect(requestPermission).not.toHaveBeenCalled();
    expect(getAdminPushConfig).not.toHaveBeenCalled();
  });

  it("does not subscribe after permission is denied", async () => {
    const requestPermission = vi.fn(async () => "denied" as NotificationPermission);
    setNotification("default", requestPermission);

    await syncPushSubscription({ requestPermission: true });
    expect(requestPermission).toHaveBeenCalledOnce();
    expect(getAdminPushConfig).not.toHaveBeenCalled();
    expect(subscribePush).not.toHaveBeenCalled();
  });

  it("posts configuration to the worker and keeps the foreground unsubscribe", async () => {
    const postMessage = vi.fn();
    Object.defineProperty(navigator, "serviceWorker", {
      configurable: true,
      value: { ready: Promise.resolve({ active: { postMessage } }) },
    });
    const onMessageReceived = vi.fn();
    const cleanup = await syncPushSubscription({ onMessageReceived });

    expect(postMessage).toHaveBeenCalledWith({
      type: "SET_FIREBASE_CONFIG",
      payload: {
        apiKey: "api-key",
        authDomain: "auth.example.com",
        projectId: "project-id",
        storageBucket: "bucket",
        messagingSenderId: "sender-id",
        appId: "app-id",
      },
    });
    expect(onMessage).toHaveBeenCalledWith(expect.anything(), onMessageReceived);
    expect(getToken).toHaveBeenCalledWith(expect.anything(), {
      vapidKey: "vapid-key",
      serviceWorkerRegistration: await navigator.serviceWorker.ready,
    });
    expect(cleanup).toEqual(expect.any(Function));
    cleanup?.();
  });

  it("does not register an unchanged or missing token", async () => {
    localStorage.setItem(PUSH_TOKEN_STORAGE_KEY, "fcm-token");
    await syncPushSubscription();
    vi.mocked(getToken).mockResolvedValueOnce("");
    await syncPushSubscription();
    expect(subscribePush).not.toHaveBeenCalled();
    expect(localStorage.getItem(PUSH_TOKEN_STORAGE_KEY)).toBe("fcm-token");
  });

  it("does not save a token when subscription fails", async () => {
    vi.mocked(subscribePush).mockRejectedValueOnce(new Error("offline"));
    await expect(syncPushSubscription()).rejects.toThrow("offline");
    expect(localStorage.getItem(PUSH_TOKEN_STORAGE_KEY)).toBeNull();
  });
});

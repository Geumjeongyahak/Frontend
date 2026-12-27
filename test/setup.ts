import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

import { clearTokens } from "../api/client/tokenStorage";
import { server } from "../mocks/server";

process.env.NEXT_PUBLIC_API_BASE_URL = "http://localhost:8080";

beforeAll(() => {
  server.listen({ onUnhandledRequest: "error" });
});

beforeEach(() => {
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearTokens();
});

afterEach(() => {
  server.resetHandlers();
  window.localStorage.clear();
  window.sessionStorage.clear();
  clearTokens();
});

afterAll(() => {
  server.close();
});

// Node 22 fetch reads MSW's jsdom XMLHttpRequest response via Blob.stream().
// Keep the jsdom Blob identity and bytes intact for browser-facing assertions.
if (typeof Blob.prototype.stream !== "function") {
  Object.defineProperty(Blob.prototype, "stream", {
    configurable: true,
    value(this: Blob) {
      const blob = this;
      return new ReadableStream({
        start(controller) {
          const reader = new FileReader();
          reader.onload = () => {
            controller.enqueue(new Uint8Array(reader.result as ArrayBuffer));
            controller.close();
          };
          reader.onerror = () => controller.error(reader.error);
          reader.readAsArrayBuffer(blob);
        },
      });
    },
  });
}

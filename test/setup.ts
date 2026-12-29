import "./apiEnvironment";
import { afterAll, afterEach, beforeAll, beforeEach } from "vitest";

import { clearTokens } from "../api/client/tokenStorage";
import { server } from "../mocks/server";
import { configureAuth } from "../src/_app/bootstrap";

configureAuth();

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
      return new ReadableStream({
        start: (controller) => {
          const reader = new FileReader();
          reader.onload = () => {
            controller.enqueue(new Uint8Array(reader.result as ArrayBuffer));
            controller.close();
          };
          reader.onerror = () => controller.error(reader.error);
          reader.readAsArrayBuffer(this);
        },
      });
    },
  });
}

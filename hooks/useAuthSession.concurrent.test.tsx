import "../test/setup";

import { act, cleanup, renderHook, waitFor } from "@testing-library/react";
import { HttpResponse, http } from "msw";
import { afterEach, expect, it } from "vitest";
import { setTokens } from "@/api/client/tokenStorage";
import {
  API_BASE_URL,
  VALID_ACCESS_TOKEN,
  VALID_REFRESH_TOKEN,
} from "@/mocks/handlers/auth.handlers";
import { server } from "@/mocks/server";
import { useAuthSession } from "./useAuthSession";

afterEach(cleanup);

it("동시 저장소 이벤트와 수동 갱신을 각각 조회한다", async () => {
  setTokens(VALID_ACCESS_TOKEN, VALID_REFRESH_TOKEN);
  let requests = 0;
  let release: (() => void) | undefined;
  const gate = new Promise<void>((resolve) => {
    release = resolve;
  });
  const user = { id: 7, name: "합성 사용자", role: "TEACHER" };
  server.use(
    http.get(API_BASE_URL + "/api/v1/users/me", async () => {
      requests += 1;
      if (requests > 1) await gate;
      return HttpResponse.json(user);
    }),
  );

  const session = renderHook(() => useAuthSession());
  await waitFor(() => expect(session.result.current.status).toBe("authenticated"));
  let manual: Promise<void> | undefined;
  act(() => {
    window.dispatchEvent(new StorageEvent("storage"));
    window.dispatchEvent(new StorageEvent("storage"));
    manual = session.result.current.refreshSession();
  });
  await waitFor(() => expect(requests).toBe(4));
  expect(session.result.current.status).toBe("authenticated");
  await act(async () => {
    release?.();
    await manual;
  });
  await waitFor(() => expect(session.result.current.user?.id).toBe(7));
  session.unmount();
});

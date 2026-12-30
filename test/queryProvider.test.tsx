import { cleanup, renderHook } from "@testing-library/react";
import { useQueryClient } from "@tanstack/react-query";
import { afterEach, expect, it } from "vitest";
import { QueryProvider } from "@fsd/_app/providers";

afterEach(cleanup);

it("retains cache across renders but never shares cache between app roots", () => {
  const first = renderHook(() => useQueryClient(), { wrapper: QueryProvider });
  const client = first.result.current;
  expect(client.getDefaultOptions().queries).toMatchObject({
    staleTime: 60_000,
    retry: 1,
    refetchOnWindowFocus: false,
  });
  client.setQueryData(["sample"], "first");
  first.rerender();
  expect(first.result.current).toBe(client);
  expect(first.result.current.getQueryData(["sample"])).toBe("first");
  const second = renderHook(() => useQueryClient(), { wrapper: QueryProvider });
  expect(second.result.current.getQueryData(["sample"])).toBeUndefined();
  client.clear();
});

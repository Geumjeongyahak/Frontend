import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, expect, it } from "vitest";
import { useUserSelection } from "./useUserSelection";

afterEach(cleanup);

it("isolates dashboard instances and restores the initial selection on reset or remount", () => {
  const first = renderHook(useUserSelection);
  const other = renderHook(useUserSelection);
  const initial = { selectedUserId: null, isUserEditing: false, isUserDeleteConfirmOpen: false };
  act(() => {
    first.result.current.setSelectedUserId(7);
    first.result.current.setIsUserEditing(true);
  });
  expect(first.result.current).toMatchObject({ selectedUserId: 7, isUserEditing: true });
  expect(other.result.current).toMatchObject(initial);
  act(() => {
    first.result.current.setIsUserEditing(false);
    first.result.current.setIsUserDeleteConfirmOpen(true);
  });
  expect(first.result.current.isUserDeleteConfirmOpen).toBe(true);
  act(() => first.result.current.resetSelection());
  expect(first.result.current).toMatchObject(initial);
  act(() => first.result.current.setSelectedUserId(9));
  first.unmount();
  expect(renderHook(useUserSelection).result.current).toMatchObject(initial);
});

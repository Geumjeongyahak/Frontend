import { QueryClient } from "@tanstack/react-query";
import { expect, it, vi } from "vitest";
import {
  canManageExchangeProposal,
  invalidateAcceptedExchangeProposal,
  invalidateExchangeProposals,
} from "./manageExchangeProposal";

it("limits management to the authenticated owner of an active or legacy proposal", () => {
  expect(canManageExchangeProposal(true, 7, { proposedById: 7, status: "ACTIVE" })).toBe(true);
  expect(canManageExchangeProposal(true, 7, { proposedById: 7 })).toBe(true);
  expect(canManageExchangeProposal(false, 7, { proposedById: 7 })).toBe(false);
  expect(canManageExchangeProposal(true, 8, { proposedById: 7 })).toBe(false);
  expect(canManageExchangeProposal(true, 7, { proposedById: 7, status: "ACCEPTED" })).toBe(false);
  expect(canManageExchangeProposal(true, undefined, {})).toBe(false);
});

it("refreshes accepted request, proposals and list in sequence", async () => {
  const client = new QueryClient();
  const invalidate = vi.spyOn(client, "invalidateQueries").mockResolvedValue(undefined);
  await invalidateExchangeProposals(client, 12);
  await invalidateAcceptedExchangeProposal(client, 12);
  expect(invalidate.mock.calls.map(([options]) => options?.queryKey)).toEqual([
    ["lesson-exchange-request-proposals", 12],
    ["lesson-exchange-request", 12],
    ["lesson-exchange-request-proposals", 12],
    ["lesson-exchange-requests"],
  ]);
});

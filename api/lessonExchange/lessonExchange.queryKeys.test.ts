import { expect, it } from "vitest";
import { queryKeys } from "@/lib/queryKeys";
it("retains separate keys for exchange requests and proposals", () => {
  expect(queryKeys.requests.lessonExchangeList()).toEqual(["lesson-exchange-requests"]);
  expect(queryKeys.requests.lessonExchangeDetail(3)).toEqual(["lesson-exchange-request", 3]);
  expect(queryKeys.requests.lessonExchangeProposals(3)).toEqual([
    "lesson-exchange-request-proposals",
    3,
  ]);
});

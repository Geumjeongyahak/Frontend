import { expect, it } from "vitest";
import { lessonExchangeQueryKeys } from "@fsd/entities/requests/lesson-exchange";
it("retains separate keys for exchange requests and proposals", () => {
  expect(lessonExchangeQueryKeys.list()).toEqual(["lesson-exchange-requests"]);
  expect(lessonExchangeQueryKeys.detail(3)).toEqual(["lesson-exchange-request", 3]);
  expect(lessonExchangeQueryKeys.proposals(3)).toEqual(["lesson-exchange-request-proposals", 3]);
});

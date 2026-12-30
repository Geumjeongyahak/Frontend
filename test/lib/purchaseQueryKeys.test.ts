import { describe, expect, it } from "vitest";
import { purchaseRequestQueryKeys } from "@fsd/entities/requests/purchase-request";

describe("purchase query keys", () => {
  it("preserves ordinary list and detail keys", () => {
    expect(purchaseRequestQueryKeys.list()).toEqual(["purchase-requests"]);
    expect(purchaseRequestQueryKeys.list({})).toEqual(["purchase-requests", {}]);
    expect(purchaseRequestQueryKeys.list({ mine: true, page: 2 })).toEqual([
      "purchase-requests",
      { mine: true, page: 2 },
    ]);
    expect(purchaseRequestQueryKeys.detail(12)).toEqual(["purchase-request", 12]);
  });
  it("normalizes admin list status and preserves detail keys", () => {
    expect(purchaseRequestQueryKeys.admin.list()).toEqual(["admin", "purchase-requests"]);
    expect(purchaseRequestQueryKeys.admin.list({})).toEqual(["admin", "purchase-requests"]);
    expect(purchaseRequestQueryKeys.admin.list("APPROVED")).toEqual([
      "admin",
      "purchase-requests",
      { status: "APPROVED" },
    ]);
    expect(purchaseRequestQueryKeys.admin.detail(12)).toEqual([
      "admin",
      "purchase-requests",
      "detail",
      12,
    ]);
  });
});

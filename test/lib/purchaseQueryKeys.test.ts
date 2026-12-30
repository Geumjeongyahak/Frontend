import { describe, expect, it } from "vitest";
import { queryKeys } from "@/lib/queryKeys";

describe("purchase query keys", () => {
  it("preserves ordinary list and detail keys", () => {
    expect(queryKeys.requests.purchaseList()).toEqual(["purchase-requests"]);
    expect(queryKeys.requests.purchaseList({})).toEqual(["purchase-requests", {}]);
    expect(queryKeys.requests.purchaseList({ mine: true, page: 2 })).toEqual([
      "purchase-requests",
      { mine: true, page: 2 },
    ]);
    expect(queryKeys.requests.purchaseDetail(12)).toEqual(["purchase-request", 12]);
  });
  it("normalizes admin list status and preserves detail keys", () => {
    expect(queryKeys.admin.purchaseRequests()).toEqual(["admin", "purchase-requests"]);
    expect(queryKeys.admin.purchaseRequests({})).toEqual(["admin", "purchase-requests"]);
    expect(queryKeys.admin.purchaseRequests("APPROVED")).toEqual([
      "admin",
      "purchase-requests",
      { status: "APPROVED" },
    ]);
    expect(queryKeys.admin.purchaseRequestDetail(12)).toEqual([
      "admin",
      "purchase-requests",
      "detail",
      12,
    ]);
  });
});

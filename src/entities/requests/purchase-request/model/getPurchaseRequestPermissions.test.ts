import { describe, expect, it } from "vitest";
import { getPurchaseRequestPermissions } from "./getPurchaseRequestPermissions";

describe("purchase request permissions", () => {
  const request = { requestedById: 7, status: "APPROVED" as const };
  it.each([
    [7, "STAFF", true, true, true],
    [9, "ADMIN", true, false, true],
    [9, "MANAGER", true, false, false],
    [9, "STAFF", false, false, false],
  ])("keeps approved report and print permissions for %s %s", (id, role, print, report, manage) => {
    const result = getPurchaseRequestPermissions({
      authStatus: "authenticated",
      user: { id, role },
      request,
      paymentType: "PREPAID",
      isReportEditing: false,
    });
    expect(result).toMatchObject({
      canPrintDocuments: print,
      canShowReportForm: report,
      canManageRequest: manage,
      canEditPurchaseReport: false,
      canPrintApprovalForm: true,
      canPrintResolutionForm: false,
    });
  });

  it.each(["PURCHASED", "CONFIRMED"] as const)("keeps %s report editing restricted", (status) => {
    const base = {
      authStatus: "authenticated" as const,
      request: { ...request, status },
      paymentType: "PREPAID" as const,
      isReportEditing: false,
    };
    for (const user of [
      { id: 7, role: "STAFF" },
      { id: 9, role: "ADMIN" },
    ]) {
      expect(getPurchaseRequestPermissions({ ...base, user })).toMatchObject({
        canEditPurchaseReport: true,
        isPrepaidReportReadOnly: true,
        canPrintResolutionForm: status === "CONFIRMED",
      });
    }
    for (const role of ["MANAGER", "STAFF"]) {
      expect(
        getPurchaseRequestPermissions({ ...base, user: { id: 9, role } }).canEditPurchaseReport,
      ).toBe(false);
    }
  });

  it("does not grant access before authentication", () => {
    expect(
      getPurchaseRequestPermissions({
        authStatus: "loading",
        user: { id: 7, role: "ADMIN" },
        request,
        paymentType: "PREPAID",
        isReportEditing: false,
      }),
    ).toMatchObject({
      canPrintDocuments: false,
      canManageRequest: false,
      canShowReportForm: false,
    });
  });
});

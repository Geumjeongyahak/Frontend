import type { PaymentType, PurchaseRequestResponseDto } from "../api/request.dto";

interface PurchaseRequestPermissionInput {
  authStatus: "loading" | "authenticated" | "unauthenticated" | "error";
  user: { id?: number; role?: string } | null;
  request?: Pick<PurchaseRequestResponseDto, "requestedById" | "status">;
  paymentType: PaymentType;
  isReportEditing: boolean;
}

export function getPurchaseRequestPermissions({
  authStatus,
  user,
  request,
  paymentType,
  isReportEditing,
}: PurchaseRequestPermissionInput) {
  const isRequester =
    authStatus === "authenticated" &&
    typeof user?.id === "number" &&
    typeof request?.requestedById === "number" &&
    user.id === request.requestedById;
  const isAdmin = authStatus === "authenticated" && user?.role === "ADMIN";
  const isManager = authStatus === "authenticated" && user?.role === "MANAGER";
  const canPrintDocuments = isRequester || isAdmin || isManager;
  const canManageRequest = isAdmin || isRequester;
  const canManagePurchaseReport = authStatus === "authenticated" && canManageRequest;
  const canEditProposal =
    paymentType === "PREPAID" &&
    canManageRequest &&
    (request?.status === "PENDING" ||
      request?.status === "APPROVED" ||
      request?.status === "PURCHASED");
  const areRequiredFieldsLocked =
    request?.status === "APPROVED" ||
    request?.status === "PURCHASED" ||
    request?.status === "CONFIRMED";
  const canDeleteRequest = request?.status === "PENDING" && canManageRequest;
  const canShowReportForm = request?.status === "APPROVED" && isRequester;
  const canEditPurchaseReport =
    (request?.status === "PURCHASED" || request?.status === "CONFIRMED") && canManagePurchaseReport;
  const canShowReportSection =
    paymentType === "PREPAID"
      ? canShowReportForm || canEditPurchaseReport || isReportEditing
      : canShowReportForm || isReportEditing;
  const isPrepaidReportReadOnly =
    paymentType === "PREPAID" && canEditPurchaseReport && !isReportEditing;
  const canPrintApprovalForm =
    request?.status === "APPROVED" ||
    request?.status === "PURCHASED" ||
    request?.status === "CONFIRMED";
  const canPrintResolutionForm = request?.status === "CONFIRMED";
  return {
    isAdmin,
    canPrintDocuments,
    canManageRequest,
    canEditProposal,
    areRequiredFieldsLocked,
    canDeleteRequest,
    canShowReportForm,
    canEditPurchaseReport,
    canShowReportSection,
    isPrepaidReportReadOnly,
    canPrintApprovalForm,
    canPrintResolutionForm,
  };
}

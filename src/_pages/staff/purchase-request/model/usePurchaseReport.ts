"use client";
import type { Dispatch, SetStateAction } from "react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  attachAdminPurchaseRequestProposalReceipt,
  attachPurchaseRequestProposalReceipt,
  deleteAdminPurchaseRequestProposalReceipt,
  deletePurchaseRequestProposalReceipt,
  reportPurchase,
  purchaseRequestQueryKeys,
  type PurchaseRequestResponseDto,
} from "@fsd/entities/requests/purchase-request";
import {
  updatePurchaseReceipts,
  uploadReceiptFiles,
} from "@fsd/features/purchasing/submit-receipts";
import { buildPurchaseReport } from "@fsd/features/purchasing/report-purchase";
import { vendorQueryKeys } from "@fsd/entities/vendor";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { replaceProposalReceipts } from "./replaceProposalReceipts";
import {
  cloneReportItems,
  paymentMethodOptions,
  paymentMethodValueMap,
  type PaymentType,
  type ReportItem,
} from "./purchaseRequestDetail";

type PurchaseReportInput = {
  requestId: number;
  request: PurchaseRequestResponseDto | undefined;
  requestPaymentType: PaymentType;
  activeReportItems: ReportItem[];
  isReportEditing: boolean;
  isAdmin: boolean;
  setSavedPrepaidReportItems: Dispatch<SetStateAction<ReportItem[]>>;
  setIsReportEditing: Dispatch<SetStateAction<boolean>>;
  setReportItems: Dispatch<SetStateAction<ReportItem[]>>;
};

export function usePurchaseReport({
  requestId,
  request,
  requestPaymentType,
  activeReportItems,
  isReportEditing,
  isAdmin,
  setSavedPrepaidReportItems,
  setIsReportEditing,
  setReportItems,
}: PurchaseReportInput) {
  const queryClient = useQueryClient();
  const reportMutation = useMutation({
    mutationFn: async () => {
      const uploadedReceiptIds = await uploadReceiptFiles(
        activeReportItems.map((item) => item.receiptFile),
        "staff",
      );

      const body = buildPurchaseReport({
        source: "staff",
        prepaid: requestPaymentType === "PREPAID",
        editing: isReportEditing,
        requestedItemNames: (request?.items ?? []).map((item) => item.name ?? ""),
        items: activeReportItems.map((item) => ({
          name: item.name,
          vendorId: item.vendorId,
          price: item.price,
          receiptFileId: item.receiptFileId,
          paymentMethod:
            paymentMethodValueMap[item.paymentMethod as (typeof paymentMethodOptions)[number]],
        })),
        uploadedReceiptIds,
      });

      const report = isReportEditing
        ? updatePurchaseReceipts({ requestId, body, isAdmin })
        : reportPurchase({ requestId }, body);

      const response = await report;
      const currentProposalReceiptFileIds = [
        ...new Set(
          body.transactions
            .map((transaction) => transaction.receiptFileId)
            .filter((fileId): fileId is string => Boolean(fileId?.trim())),
        ),
      ];

      if (uploadedReceiptIds.some((fileId) => Boolean(fileId?.trim()))) {
        const deleteProposalReceipt = isAdmin
          ? deleteAdminPurchaseRequestProposalReceipt
          : deletePurchaseRequestProposalReceipt;
        const attachProposalReceipt = isAdmin
          ? attachAdminPurchaseRequestProposalReceipt
          : attachPurchaseRequestProposalReceipt;

        await replaceProposalReceipts({
          existingReceipts: request?.proposal?.receipts ?? [],
          nextFileIds: currentProposalReceiptFileIds,
          attach: (fileId) => attachProposalReceipt({ requestId }, { fileId }),
          remove: (receiptId) => deleteProposalReceipt({ requestId, receiptId }),
        });
      }

      return response;
    },
    onSuccess: () => {
      if (requestPaymentType === "PREPAID") {
        setSavedPrepaidReportItems(cloneReportItems(activeReportItems));
      }
      setIsReportEditing(false);
      setReportItems([]);
      queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.detail(requestId) });
      queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.list() });
      queryClient.invalidateQueries({ queryKey: vendorQueryKeys.list() });
    },
    onError: (error) => {
      // 일부만 반영됐을 수 있으므로 화면을 서버 상태와 맞춘다.
      void queryClient.invalidateQueries({
        queryKey: purchaseRequestQueryKeys.detail(requestId),
      });
      toast.error(
        extractApiErrorMessage(
          error,
          isReportEditing
            ? "구매 완료 보고 수정에 실패했습니다."
            : "구매 완료 보고에 실패했습니다.",
        ),
      );
    },
  });

  return reportMutation;
}

"use client";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-toastify";
import {
  attachAdminPurchaseRequestProposalReceipt,
  attachPurchaseRequestProposalReceipt,
  deleteAdminPurchaseRequestProposalReceipt,
  deletePurchaseRequestProposalReceipt,
  generateAdminPurchaseRequestProposalDocument,
  generateAdminPurchaseRequestResolutionDocument,
  generatePurchaseRequestProposalDocument,
  generatePurchaseRequestResolutionDocument,
  saveAdminPurchaseRequestProposal,
  savePurchaseRequestProposal,
  updateAdminPurchaseRequest,
  uploadPurchaseItemImage,
  purchaseRequestQueryKeys,
  type PurchaseRequestResponseDto,
} from "@fsd/entities/requests/purchase-request";
import type { DepartmentResponseDto } from "@fsd/entities/organization/department";
import { extractApiErrorMessage } from "@fsd/shared/api";
import { replaceProposalReceipts } from "./replaceProposalReceipts";
import {
  downloadDocument,
  parseNumericValue,
  paymentAccountValueMap,
  unitBusinessLabel,
  type AffiliationOption,
  type ParsedPrepaidContent,
  type PaymentType,
} from "./purchaseRequestDetail";

type ProposalInput = {
  requestId: number;
  request: PurchaseRequestResponseDto | undefined;
  editPrepaidContent: ParsedPrepaidContent | null;
  departments: DepartmentResponseDto[];
  editPrepaidDepartmentId: string;
  isAdmin: boolean;
  editAffiliationValue: string;
  requestAffiliationValue: string;
  affiliationOptions: AffiliationOption[];
  areRequiredFieldsLocked: boolean;
  editTitle: string;
  requestPaymentType: PaymentType;
  editReceiptFiles: File[];
  cancelEditing: () => void;
};

export function useProposal({
  requestId,
  request,
  editPrepaidContent,
  departments,
  editPrepaidDepartmentId,
  isAdmin,
  editAffiliationValue,
  requestAffiliationValue,
  affiliationOptions,
  areRequiredFieldsLocked,
  editTitle,
  requestPaymentType,
  editReceiptFiles,
  cancelEditing,
}: ProposalInput) {
  const queryClient = useQueryClient();
  const proposalMutation = useMutation({
    mutationFn: async () => {
      if (!request || !editPrepaidContent) {
        throw new Error("수정할 품의 정보를 찾을 수 없습니다.");
      }

      const selectedDepartment = departments.find(
        (department) => String(department.id) === editPrepaidDepartmentId,
      );
      const requestDepartmentId = selectedDepartment?.id ?? request.proposal?.requestDepartmentId;
      if (requestDepartmentId == null) {
        throw new Error("요구 부서를 선택해 주세요.");
      }
      const selectedAffiliation = affiliationOptions.find(
        (option) => option.value === editAffiliationValue,
      );
      if (
        isAdmin &&
        request.status === "PENDING" &&
        editAffiliationValue !== requestAffiliationValue
      ) {
        if (!selectedAffiliation) {
          throw new Error("소속을 선택해 주세요.");
        }
      }
      const firstBudgetItem = editPrepaidContent.budgetItems[0];
      const saveProposal = isAdmin ? saveAdminPurchaseRequestProposal : savePurchaseRequestProposal;
      const proposal = await saveProposal(
        { requestId },
        {
          ...(!areRequiredFieldsLocked
            ? {
                proposalTitle: editTitle,
                resolutionTitle: editTitle,
              }
            : {}),
          completionDate: editPrepaidContent.approvalDate,
          draftApprovals: editPrepaidContent.approvalEntries,
          resolutionApprovals: editPrepaidContent.approvalEntries,
          draftCooperations: editPrepaidContent.cooperationEntries,
          overview: editPrepaidContent.summary.trim(),
          policyProject: editPrepaidContent.policyProject,
          unitProject: unitBusinessLabel,
          detailProject: editPrepaidContent.detailBusiness,
          requestDepartmentId,
          proposalDate: editPrepaidContent.approvalDate,
          proposalAmount: parseNumericValue(editPrepaidContent.approvalAmount),
          ...(paymentAccountValueMap[
            editPrepaidContent.paymentAccount as keyof typeof paymentAccountValueMap
          ]
            ? {
                paymentAccount:
                  paymentAccountValueMap[
                    editPrepaidContent.paymentAccount as keyof typeof paymentAccountValueMap
                  ],
              }
            : {}),
          budget: !areRequiredFieldsLocked
            ? firstBudgetItem
              ? {
                  itemCategory: "DIRECT_INPUT",
                  customItemCategory: firstBudgetItem.reason,
                  calculationDetail: "DIRECT_INPUT",
                  customCalculationDetail: firstBudgetItem.name,
                }
              : null
            : (request.proposal?.budget ?? null),
          items: editPrepaidContent.products.map((item) => ({
            content: item.description,
            specification: item.specification,
            quantity: parseNumericValue(item.quantity),
            estimatedUnitPrice: parseNumericValue(item.unitPrice),
            expectedAmountWithinRange:
              parseNumericValue(item.amount) <=
              parseNumericValue(editPrepaidContent.approvalAmount),
          })),
        },
      );

      if (
        isAdmin &&
        request.status === "PENDING" &&
        editAffiliationValue !== requestAffiliationValue &&
        selectedAffiliation
      ) {
        await updateAdminPurchaseRequest(
          { requestId },
          {
            title: request.title ?? "",
            content: request.content ?? "",
            paymentType: requestPaymentType,
            ...(selectedAffiliation.type === "classroom"
              ? { classroomId: selectedAffiliation.id, departmentId: null }
              : { classroomId: null, departmentId: selectedAffiliation.id }),
            items: (request.items ?? []).map((item) => ({
              name: item.name ?? "",
              quantity: item.quantity ?? 1,
              ...(item.reason ? { reason: item.reason } : {}),
              paymentType: item.paymentType ?? requestPaymentType,
            })),
          },
        );
      }

      if (editReceiptFiles.length > 0) {
        const uploadedReceiptIds = await Promise.all(
          editReceiptFiles.map(async (receiptFile) => {
            const uploaded = await uploadPurchaseItemImage(receiptFile, receiptFile.name);
            if (!uploaded.fileId) {
              throw new Error("영수증 파일 업로드에 실패했습니다.");
            }
            return uploaded.fileId;
          }),
        );
        const deleteProposalReceipt = isAdmin
          ? deleteAdminPurchaseRequestProposalReceipt
          : deletePurchaseRequestProposalReceipt;
        const attachProposalReceipt = isAdmin
          ? attachAdminPurchaseRequestProposalReceipt
          : attachPurchaseRequestProposalReceipt;

        await replaceProposalReceipts({
          existingReceipts: request.proposal?.receipts ?? [],
          nextFileIds: uploadedReceiptIds,
          attach: (fileId) => attachProposalReceipt({ requestId }, { fileId }),
          remove: (receiptId) => deleteProposalReceipt({ requestId, receiptId }),
        });
      }

      return proposal;
    },
    onSuccess: async () => {
      cancelEditing();
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.detail(requestId) }),
        queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.list() }),
      ]);
      toast.success("품의서를 수정했습니다.");
    },
    onError: async (error) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.detail(requestId) }),
        queryClient.invalidateQueries({ queryKey: purchaseRequestQueryKeys.list() }),
      ]);
      toast.error(extractApiErrorMessage(error, "품의서 수정에 실패했습니다."));
    },
  });

  const documentMutation = useMutation({
    mutationFn: async (documentType: "proposal" | "resolution") => {
      const document =
        documentType === "proposal"
          ? isAdmin
            ? await generateAdminPurchaseRequestProposalDocument({ requestId })
            : await generatePurchaseRequestProposalDocument({ requestId })
          : isAdmin
            ? await generateAdminPurchaseRequestResolutionDocument({ requestId })
            : await generatePurchaseRequestResolutionDocument({ requestId });
      downloadDocument(document, documentType === "proposal" ? "품의서.docx" : "결의서.docx");
    },
    onError: (error) => {
      toast.error(extractApiErrorMessage(error, "문서 출력에 실패했습니다."));
    },
  });

  return { proposalMutation, documentMutation };
}

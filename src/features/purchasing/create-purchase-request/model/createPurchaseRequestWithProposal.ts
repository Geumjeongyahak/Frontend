import {
  attachPurchaseRequestProposalReceipt,
  createPurchaseRequest,
  deletePurchaseRequest,
  savePurchaseRequestProposal,
  uploadPurchaseItemImage,
  type CreatePurchaseRequestDto,
  type SavePurchaseRequestProposalRequestDto,
} from "@fsd/entities/requests/purchase-request";

export async function createPurchaseRequestWithProposal(
  body: CreatePurchaseRequestDto,
  prepaid?: { buildProposal: () => SavePurchaseRequestProposalRequestDto; receiptFiles: File[] },
) {
  const purchaseRequest = await createPurchaseRequest(body);

  if (!prepaid || typeof purchaseRequest.id !== "number") {
    return purchaseRequest;
  }

  try {
    await savePurchaseRequestProposal({ requestId: purchaseRequest.id }, prepaid.buildProposal());

    for (const receiptFile of prepaid.receiptFiles) {
      const uploaded = await uploadPurchaseItemImage(receiptFile, receiptFile.name);
      if (!uploaded.fileId) {
        throw new Error("영수증 파일 업로드에 실패했습니다.");
      }

      await attachPurchaseRequestProposalReceipt(
        { requestId: purchaseRequest.id },
        { fileId: uploaded.fileId },
      );
    }
  } catch (error) {
    // 요청 레코드만 최선으로 정리하고 최초 오류를 유지한다.
    try {
      await deletePurchaseRequest({ requestId: purchaseRequest.id });
    } catch {
      // 정리 실패가 최초 오류를 가리지 않도록 한다.
    }
    throw error;
  }

  return purchaseRequest;
}

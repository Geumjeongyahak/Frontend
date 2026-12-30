import type { PurchaseRequestItemDto } from "@fsd/entities/requests/purchase-request";

export function buildPurchaseRequestContent(params: {
  classroomName: string;
  applicantName: string;
  items: PurchaseRequestItemDto[];
}) {
  const itemContent = params.items
    .map((item, index) => {
      const reason = item.reason?.trim() ? ` - ${item.reason.trim()}` : "";
      const quantity = Number.isFinite(item.quantity) ? ` ${item.quantity}개` : "";
      const paymentType = item.paymentType === "PREPAID" ? "선금 결제" : "실 결제";

      return `${index + 1}. ${item.name}${quantity} / ${paymentType}${reason}`;
    })
    .join("\n");

  return `소속: ${params.classroomName}\n신청자: ${params.applicantName}\n\n${itemContent}`;
}

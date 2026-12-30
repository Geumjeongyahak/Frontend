import type {
  PurchasePaymentMethod,
  ReportPurchaseRequestDto,
} from "@fsd/entities/requests/purchase-request";

type ReportItem = {
  name: string;
  vendorId: string;
  price: string;
  receiptFileId?: string;
  paymentMethod?: PurchasePaymentMethod;
};

type PurchaseReport = {
  items: ReportItem[];
  uploadedReceiptIds: (string | null | undefined)[];
} & (
  | { source: "staff"; prepaid: boolean; editing: boolean; requestedItemNames: string[] }
  | { source: "mobile" }
);

export function buildPurchaseReport(input: PurchaseReport): ReportPurchaseRequestDto {
  const items =
    input.source === "staff" && input.prepaid && !input.editing
      ? input.items.slice(0, 1)
      : input.items;

  return {
    transactions: items.map((item, index) => {
      const receiptFileId = input.uploadedReceiptIds[index] ?? item.receiptFileId;
      return {
        vendorId: Number(item.vendorId),
        itemNames:
          input.source === "staff" && input.prepaid
            ? input.requestedItemNames
            : item.name
                .split(",")
                .map((name) => name.trim())
                .filter(Boolean),
        amount: Number(item.price),
        ...(input.source === "staff" && input.prepaid ? { paymentMethod: item.paymentMethod } : {}),
        ...(input.uploadedReceiptIds[index] || item.receiptFileId ? { receiptFileId } : {}),
      };
    }),
  };
}

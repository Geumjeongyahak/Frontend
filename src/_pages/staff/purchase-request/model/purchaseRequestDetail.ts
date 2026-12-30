import type {
  PurchasePaymentMethod,
  PurchaseRequestItemResponseDto,
  PurchaseRequestResponseDto,
  PurchaseRequestStatus,
} from "@fsd/entities/requests/purchase-request";
import type { AttachmentItem } from "@fsd/shared/ui/attachment-field";

export type PaymentType = "PREPAID" | "ACTUAL";

export type VendorBalance = {
  vendorId?: number;
  vendorName?: string;
  balance?: number;
};

export type AffiliationOption = {
  id: number;
  label: string;
  value: string;
  type: "classroom" | "department";
};

export type ExtendedPurchaseItem = PurchaseRequestItemResponseDto;

export type ExtendedPurchaseRequest = PurchaseRequestResponseDto;

export const fallbackVendorNames = ["예소디자인", "목민서관", "지성문구", "마트"] as const;

export function getAffiliationLabel(request?: PurchaseRequestResponseDto) {
  return request?.classroomName ?? request?.departmentName ?? "-";
}

export type EditableItem = {
  id: number;
  name: string;
  quantity: string;
  reason: string;
};

export type ReportItem = {
  itemId: number;
  vendorId: string;
  vendorName: string;
  name: string;
  price: string;
  paymentMethod: string;
  receiptFile: File | null;
  receiptFileName: string;
  receiptFileId?: string;
  receiptFileUrl?: string;
  receiptPreviewUrl?: string;
};

export type ParsedPrepaidBudgetItem = {
  id: number;
  detailBusiness: string;
  reason: string;
  name: string;
};

export type ParsedPrepaidProduct = {
  id: number;
  description: string;
  specification: string;
  quantity: string;
  unitPrice: string;
  amount: string;
};

export type ApprovalEntry = {
  position: string;
  name: string;
};

export type ParsedPrepaidContent = {
  approvalNumber: string;
  paymentAccount: string;
  summary: string;
  policyProject: string;
  requestDepartmentName: string;
  approvalDate: string;
  detailBusiness: string;
  approvalAmount: string;
  budgetItems: ParsedPrepaidBudgetItem[];
  products: ParsedPrepaidProduct[];
  approvalEntries: ApprovalEntry[];
  cooperationEntries: ApprovalEntry[];
};

export const unitBusinessLabel = "프로그램운영비";
export const detailBusinessOptions = [
  "경상 운영비",
  "사업 추진비",
  "기타 운영비",
  "인건비",
] as const;
export const budgetItemReasonOptions = [
  "교통비",
  "교재비",
  "프로그램추진비",
  "임차료",
  "홍보비",
  "기타 운영비",
] as const;
export const budgetItemNameOptions = [
  "무급강사교통비",
  "무급행정담당자 교통비",
  "시중교재",
  "제본교재",
  "(소풍)식비",
  "행사물품",
  "현수막",
  "다과비",
  "포스터",
  "소식지",
  "입간판 및 배너, 스티커 제작",
  "이체 수수료",
  "사무용품비",
  "통신비",
  "전기비",
  "수도세",
  "정수기 필터교체",
  "청소용품",
  "프린트토너",
] as const;
export const paymentMethodOptions = [
  "현금",
  "법인카드",
  "계좌이체",
  "자동이체",
  "기타 납부",
] as const;
export const paymentMethodValueMap: Record<
  (typeof paymentMethodOptions)[number],
  PurchasePaymentMethod
> = {
  현금: "CASH",
  법인카드: "CARD",
  계좌이체: "TRANSFER",
  자동이체: "AUTO_TRANSFER",
  "기타 납부": "OTHER",
};
export const reportCustomOptionValue = "__report_custom__";

export const paymentAccountValueMap = {
  국비04: "NATIONAL_SUBSIDY_04",
  구비01: "DISTRICT_BUDGET_01",
  구비08: "DISTRICT_BUDGET_08",
} as const;

export function getPaymentAccountLabel(paymentAccount?: string | null) {
  return (
    Object.entries(paymentAccountValueMap).find(([, value]) => value === paymentAccount)?.[0] ??
    paymentAccount ??
    ""
  );
}

export function downloadDocument(blob: Blob, fileName: string) {
  const href = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = href;
  link.download = fileName;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(href);
}

export const statusLabels: Record<PurchaseRequestStatus, string> = {
  PENDING: "대기 중",
  APPROVED: "승인 완료",
  PURCHASED: "구매 완료",
  CONFIRMED: "결재 확인",
  REJECTED: "거절",
};

export function getStatusLabel(status?: PurchaseRequestStatus) {
  return status ? (statusLabels[status] ?? status) : "-";
}

export function formatAmount(amount?: number) {
  return typeof amount === "number" ? `${amount.toLocaleString()}원` : "-";
}

export function getStatusTone(status?: PurchaseRequestStatus) {
  switch (status) {
    case "APPROVED":
      return "#3DA75C";
    case "PURCHASED":
      return "#2F80ED";
    case "CONFIRMED":
      return "#1D9A35";
    case "REJECTED":
      return "#DA3A30";
    case "PENDING":
    default:
      return "#E5AD34";
  }
}

export function getReceiptName(receipt: {
  fileName?: string;
  originalName?: string;
  ext?: string;
  fileId?: string;
  receiptFileId?: string;
}) {
  if (receipt.fileName) {
    return receipt.fileName;
  }

  if (!receipt.originalName) {
    return receipt.fileId ?? receipt.receiptFileId ?? "영수증";
  }

  return receipt.ext && !receipt.originalName.endsWith(`.${receipt.ext}`)
    ? `${receipt.originalName}.${receipt.ext}`
    : receipt.originalName;
}

export function mapPurchaseItemsToEditableItems(items?: PurchaseRequestItemResponseDto[]) {
  return (items ?? []).map((item, index) => {
    return {
      id: item.id ?? index + 1,
      name: item.name ?? "",
      quantity: typeof item.quantity === "number" ? String(item.quantity) : "1",
      reason: item.reason ?? "",
    };
  });
}

export function getRequestPaymentType(request?: PurchaseRequestResponseDto): PaymentType {
  if (request?.paymentType) {
    return request.paymentType;
  }

  const itemPaymentType = request?.items?.find((item) => item.paymentType)?.paymentType;
  if (itemPaymentType) {
    return itemPaymentType;
  }

  if (request?.content?.includes("결제 유형: 선금 결제")) {
    return "PREPAID";
  }

  if (request?.content?.includes("결제 유형: 실 결제")) {
    return "ACTUAL";
  }

  return "ACTUAL";
}

export function parseNumericValue(value: string) {
  const normalized = value.replaceAll(",", "").replaceAll("원", "").trim();
  if (!normalized) return 0;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function getContentLineValue(content: string | undefined, label: string) {
  if (!content) {
    return "";
  }

  const line = content.split(/\r?\n/).find((currentLine) => currentLine.startsWith(`${label}:`));

  return line ? line.slice(label.length + 1).trim() : "";
}

export function getContentSection(
  content: string | undefined,
  label: string,
  nextLabels: string[],
) {
  if (!content) {
    return "";
  }

  const lines = content.split(/\r?\n/);
  const startIndex = lines.findIndex((line) => line.trim() === label);

  if (startIndex < 0) {
    return "";
  }

  const endIndex = lines.findIndex(
    (line, index) => index > startIndex && nextLabels.includes(line.trim()),
  );
  const sectionLines = lines.slice(startIndex + 1, endIndex >= 0 ? endIndex : undefined);

  return sectionLines.join("\n").trim();
}

export function buildApprovalEntries(requestedByName?: string) {
  return [
    { position: "총무", name: requestedByName ?? "" },
    { position: "교장", name: "정해웅" },
    { position: "", name: "" },
  ];
}

export function buildCooperationEntries(departmentName?: string | null) {
  const firstPosition = departmentName && departmentName !== "총무부" ? `${departmentName}장` : "";

  return [
    { position: firstPosition, name: "" },
    { position: "", name: "" },
    { position: "", name: "" },
  ];
}

export function parsePrepaidContent(
  purchase?: PurchaseRequestResponseDto,
): ParsedPrepaidContent | null {
  if (!purchase) {
    return null;
  }

  const content = purchase.content ?? "";
  const proposal = purchase.proposal;
  const summary =
    getContentSection(content, "[품의 개요]", ["정책 사업:", "[예산 내역]"]) ||
    purchase.content ||
    "";
  const budgetSection = getContentSection(content, "[예산 내역]", ["[품목 내역]"]);
  const productSection = getContentSection(content, "[품목 내역]", []);

  const budgetLines = budgetSection
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
  const productLines = productSection
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter((line) => Boolean(line) && line !== "없음");

  const budgetItems =
    purchase.items?.map((item, index) => {
      const matchedLine = budgetLines[index] ?? "";
      const matched = matchedLine.match(
        /^\d+\.\s*세부사업:\s*(.*?)\s*\/\s*세부 항목:\s*(.*?)\s*\/\s*산출 내역:\s*(.*)$/,
      );

      return {
        id: item.id ?? index + 1,
        detailBusiness: matched?.[1]?.trim() ?? "",
        reason: matched?.[2]?.trim() ?? item.reason ?? "",
        name: matched?.[3]?.trim() ?? item.name ?? "",
      };
    }) ?? [];

  const products = productLines.map((line, index) => {
    const matched = line.match(
      /^\d+\.\s*내용:\s*(.*?)\s*\/\s*규격:\s*(.*?)\s*\/\s*수량:\s*(.*?)\s*\/\s*예상 단가:\s*(.*?)\s*\/\s*예상 금액:\s*(.*)$/,
    );

    return {
      id: index + 1,
      description: matched?.[1]?.trim() ?? "",
      specification: matched?.[2]?.trim() ?? "",
      quantity: matched?.[3]?.trim() ?? "0",
      unitPrice: matched?.[4]?.trim() ?? "0",
      amount: matched?.[5]?.trim() ?? "0",
    };
  });

  return {
    approvalNumber: proposal?.proposalNumber ?? getContentLineValue(content, "품의 번호"),
    paymentAccount: getPaymentAccountLabel(
      proposal?.paymentAccount ?? getContentLineValue(content, "결제 통장"),
    ),
    summary: proposal?.overview ?? summary,
    policyProject: proposal?.policyProject ?? getContentLineValue(content, "정책 사업"),
    requestDepartmentName:
      proposal?.requestDepartmentName ?? (getContentLineValue(content, "요구 부서") || "-"),
    approvalDate: proposal?.proposalDate ?? getContentLineValue(content, "품의 일자"),
    detailBusiness: proposal?.detailProject ?? getContentLineValue(content, "세부 사업"),
    approvalAmount:
      proposal?.proposalAmount != null
        ? String(proposal.proposalAmount)
        : getContentLineValue(content, "품의 금액").replaceAll("원", "").trim(),
    budgetItems,
    products,
    approvalEntries:
      proposal?.draftApprovals?.map((entry) => ({
        position: entry.position ?? "",
        name: entry.name ?? "",
      })) ?? buildApprovalEntries(purchase.requestedByName),
    cooperationEntries: proposal?.draftCooperations
      ? [...proposal.draftCooperations]
          .sort((left, right) => (left.sortOrder ?? 0) - (right.sortOrder ?? 0))
          .map((entry) => ({
            position: entry.position ?? "",
            name: entry.name ?? "",
          }))
      : buildCooperationEntries(
          getContentLineValue(content, "요구 부서") || purchase.departmentName,
        ),
  };
}

export function mapPurchaseItemsToReportItems(purchase?: ExtendedPurchaseRequest): ReportItem[] {
  const proposalReceipts = purchase?.proposal?.receipts ?? [];

  if (purchase?.transactions?.length) {
    return purchase.transactions.map((transaction, index) => {
      const item = findPurchaseItemForTransaction(transaction.itemNames, purchase.items);
      const proposalReceipt = proposalReceipts[index];

      return {
        itemId: transaction.id ?? item?.id ?? index + 1,
        vendorId: typeof transaction.vendorId === "number" ? String(transaction.vendorId) : "",
        vendorName: transaction.vendorName ?? "",
        name: transaction.itemNames?.join(", ") || item?.name || "",
        price: typeof transaction.amount === "number" ? String(transaction.amount) : "0",
        paymentMethod: transaction.paymentMethod
          ? (Object.entries(paymentMethodValueMap).find(
              ([, value]) => value === transaction.paymentMethod,
            )?.[0] ?? "")
          : "",
        receiptFile: null,
        receiptFileName:
          proposalReceipt?.originalName ??
          (proposalReceipt?.fileId ||
          proposalReceipt?.fileUrl ||
          transaction.receiptFileId ||
          transaction.receiptFileUrl
            ? getReceiptName({
                receiptFileId: proposalReceipt?.fileId ?? transaction.receiptFileId,
              })
            : ""),
        receiptFileId: proposalReceipt?.fileId ?? transaction.receiptFileId,
        receiptFileUrl: proposalReceipt?.fileUrl ?? transaction.receiptFileUrl,
      };
    });
  }

  return (purchase?.items ?? [])
    .filter((item) => typeof item.id === "number")
    .map((item, index) => {
      const proposalReceipt = proposalReceipts[index];

      return {
        itemId: item.id ?? 0,
        vendorId: "",
        vendorName: purchase?.vendorName ?? "",
        name: item.name ?? "",
        price: "0",
        paymentMethod: "",
        receiptFile: null,
        receiptFileName:
          proposalReceipt?.originalName ??
          (proposalReceipt?.fileId || proposalReceipt?.fileUrl
            ? getReceiptName({ receiptFileId: proposalReceipt.fileId })
            : ""),
        receiptFileId: proposalReceipt?.fileId,
        receiptFileUrl: proposalReceipt?.fileUrl,
      };
    });
}

export function cloneReportItems(items: ReportItem[]) {
  return items.map((item) => ({ ...item }));
}

export function getPrepaidReceiptAttachments(purchase?: ExtendedPurchaseRequest): AttachmentItem[] {
  const proposalReceipts = (purchase?.proposal?.receipts ?? [])
    .filter((receipt) => Boolean(receipt.fileId || receipt.fileUrl))
    .map((receipt, index) => ({
      id: `proposal-receipt-${receipt.id ?? index}`,
      label: receipt.originalName ?? `영수증 ${index + 1}`,
      fileId: receipt.fileId,
      href: receipt.fileUrl,
    }));

  if (proposalReceipts.length > 0) {
    return proposalReceipts;
  }

  return (purchase?.transactions ?? [])
    .filter((transaction) => Boolean(transaction.receiptFileId || transaction.receiptFileUrl))
    .map((transaction, index) => ({
      id: String(transaction.id ?? `receipt-${index}`),
      label: purchase?.transactions?.length === 1 ? "영수증" : `영수증 ${index + 1}`,
      fileId: transaction.receiptFileId,
      href: transaction.receiptFileUrl,
    }));
}

export function findPurchaseItemForTransaction(
  transactionItemNames?: string[],
  items?: PurchaseRequestItemResponseDto[],
) {
  return items?.find((item) => {
    if (!item.name) {
      return false;
    }

    return transactionItemNames?.some((name) => name.trim() === item.name);
  });
}

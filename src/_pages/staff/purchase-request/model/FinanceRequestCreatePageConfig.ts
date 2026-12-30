import { type AuthSessionStatus, type UserResponseDto } from "@fsd/entities/organization/user";

export const fallbackVendorNames = ["예소디자인", "목민서관", "지성문구", "마트"] as const;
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
export const paymentAccountOptions = ["국비04", "구비01", "구비08"] as const;
export const customDetailBusinessOptionValue = "__custom_detail_business__";

export const paymentAccountValueMap = {
  국비04: "NATIONAL_SUBSIDY_04",
  구비01: "DISTRICT_BUDGET_01",
  구비08: "DISTRICT_BUDGET_08",
} as const;

export const budgetCategoryValueMap = {
  교통비: "TRANSPORTATION",
  교재비: "TEXTBOOK",
  프로그램추진비: "PROGRAM_OPERATION",
  임차료: "RENTAL",
  홍보비: "PUBLIC_RELATIONS",
  "기타 운영비": "OTHER_OPERATING",
} as const;

export const calculationDetailValueMap = {
  무급강사교통비: "UNPAID_INSTRUCTOR_TRANSPORTATION",
  "무급행정담당자 교통비": "UNPAID_ADMIN_TRANSPORTATION",
  시중교재: "COMMERCIAL_TEXTBOOK",
  제본교재: "BOUND_TEXTBOOK",
  "(소풍)식비": "PICNIC_MEAL",
  행사물품: "EVENT_SUPPLIES",
  현수막: "BANNER",
  다과비: "REFRESHMENTS",
  포스터: "POSTER",
  소식지: "NEWSLETTER",
  "입간판 및 배너, 스티커 제작": "SIGN_BANNER_STICKER_PRODUCTION",
  "이체 수수료": "TRANSFER_FEE",
  사무용품비: "OFFICE_SUPPLIES",
  통신비: "COMMUNICATION",
  전기비: "ELECTRICITY",
  수도세: "WATER",
  "정수기 필터교체": "WATER_PURIFIER_FILTER_REPLACEMENT",
  청소용품: "CLEANING_SUPPLIES",
  프린트토너: "PRINTER_TONER",
} as const;

export function autoResizeTextarea(element: HTMLTextAreaElement | null) {
  if (!element) return;

  element.style.height = "auto";
  element.style.height = `${element.scrollHeight}px`;
}

export type PaymentType = "PREPAID" | "ACTUAL";

export type FinanceItemForm = {
  id: number;
  detailBusiness: string;
  name: string;
  quantity: string;
  reason: string;
  budgetBalance: string;
  businessBalance: string;
};

export type PrepaidProductForm = {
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

export type AffiliationOption = {
  id: number;
  label: string;
  value: string;
  type: "classroom" | "department";
};

export const initialItem: FinanceItemForm = {
  id: 1,
  detailBusiness: "",
  name: "",
  quantity: "1",
  reason: "",
  budgetBalance: "",
  businessBalance: "",
};

export const initialPrepaidProduct: PrepaidProductForm = {
  id: 1,
  description: "",
  specification: "",
  quantity: "1",
  unitPrice: "",
  amount: "",
};

export const initialApprovalEntries: ApprovalEntry[] = [
  { position: "총무", name: "" },
  { position: "교장", name: "정해웅" },
  { position: "", name: "" },
];

export const initialCooperationEntries: ApprovalEntry[] = [
  { position: "", name: "" },
  { position: "", name: "" },
  { position: "", name: "" },
];

export function getTodayInputValue() {
  const now = new Date();
  const year = now.getFullYear();
  const month = `${now.getMonth() + 1}`.padStart(2, "0");
  const day = `${now.getDate()}`.padStart(2, "0");
  return `${year}-${month}-${day}`;
}

export function getPrepaidSummaryTemplate(referenceDate: string) {
  const month = Number(referenceDate.slice(5, 7)) || new Date().getMonth() + 1;
  return `${month}월 [ ] 비용을 다음과 같이 지출하고자 합니다.\n\n1. 청구 비용: 0원`;
}

export function parseAmount(value: string) {
  const normalized = value.replaceAll(",", "").trim();
  if (!normalized) return 0;

  const parsed = Number(normalized);
  return Number.isFinite(parsed) ? parsed : 0;
}

export function formatCurrency(value: number) {
  return value > 0 ? `${value.toLocaleString()}원` : "-";
}

export function getPolicyProjectLabel(referenceDate: string) {
  const year = referenceDate.slice(0, 4) || String(new Date().getFullYear());
  return `${year}년 성인문해교육 지원사업`;
}

export function isPresetDetailBusiness(value: string) {
  return detailBusinessOptions.includes(value as (typeof detailBusinessOptions)[number]);
}

export function isPresetBudgetItemReason(value: string) {
  return budgetItemReasonOptions.includes(value as (typeof budgetItemReasonOptions)[number]);
}

export function isPresetPaymentAccount(value: string) {
  return paymentAccountOptions.includes(value as (typeof paymentAccountOptions)[number]);
}

export type FinanceRequestCreatePageProps = {
  authStatus: AuthSessionStatus;
  user: UserResponseDto | null;
};

export type {
  RequestStatus,
  AbsenceRequestStatus,
  RequestStatusQueryParamsDto,
  CreateAbsenceRequestDto,
  UpdateAbsenceRequestDto,
  AbsenceRequestResponseDto,
  AbsenceRequestListResponseDto,
  AbsenceRequestListItemDto,
} from "@fsd/entities/requests/absence-request";
export type LessonExchangeRequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "COMPLETED"
  | "EXPIRED"
  | "CANCELLED";
export interface LessonExchangeRequestStatusQueryParamsDto {
  status?: LessonExchangeRequestStatus;
  mine?: boolean;
  keyword?: string;
  page?: number;
  size?: number;
}

export interface CreateLessonExchangeRequestDto {
  lessonDate: string;
  title: string;
  content: string;
  expiresDate?: string;
}

export interface LessonExchangeRequestResponseDto {
  id?: number;
  dailyScheduleId?: number;
  classroomName?: string;
  lessonDate?: string;
  requestedById?: number;
  requestedByName?: string;
  title?: string;
  content?: string;
  status?: LessonExchangeRequestStatus;
  approvalAt?: string;
  approvalByName?: string;
  note?: string;
  expiresAt?: string;
  processedAt?: string;
  processedByName?: string;
  rejectionNote?: string;
  completedAt?: string;
  cancelledAt?: string;
  createdAt?: string;
}

export type LessonExchangeRequestListItemDto = LessonExchangeRequestResponseDto;

export interface LessonExchangeRequestListResponseDto {
  content: LessonExchangeRequestListItemDto[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
}

export interface ApproveLessonExchangeRequestDto {
  exchangeWithUserId: number;
}

export type {
  RequestPathParamsDto,
  RejectRequestDto,
  PurchaseRequestStatus,
  PaymentType,
  ExpenseDocumentPaymentMethod,
  PurchasePaymentMethod,
  ProposalPaymentAccount,
  ProposalBudgetItemCategory,
  ProposalCalculationDetail,
  PurchaseRequestStatusQueryParamsDto,
  ProposalReceiptPathParamsDto,
  ProposalApprovalLineDto,
  ProposalBudgetDto,
  ProposalItemDto,
  SavePurchaseRequestProposalRequestDto,
  AttachPurchaseRequestProposalReceiptRequestDto,
  PurchaseRequestProposalBudgetResponseDto,
  PurchaseRequestProposalItemResponseDto,
  PurchaseRequestProposalReceiptResponseDto,
  PurchaseRequestProposalResponseDto,
  CreatePurchaseRequestDto,
  CreateAdminPurchaseRequestDto,
  PurchaseRequestItemDto,
  PurchaseTransactionReportDto,
  ReportPurchaseRequestDto,
  ReviewPurchaseRequestDto,
  UpdatePurchaseRequestDto,
  RequestReconfirmationResponseDto,
  PurchaseRequestItemResponseDto,
  PurchaseTransactionResponseDto,
  PurchaseRequestSummaryResponseDto,
  PurchaseRequestResponseDto,
  UpdateAdminPurchaseRequestDto,
  PurchaseRequestListItemDto,
  PurchaseRequestListResponseDto,
  ApprovalLineDto,
  ExpenseDocumentItemDto,
  GenerateExpenseDocumentRequestDto,
} from "@fsd/entities/requests/purchase-request";

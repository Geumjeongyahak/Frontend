import { configureAuth } from "@fsd/_app/bootstrap";

import {
  getLessonExchangeRequests as getEntityLessonExchangeRequests,
  createLessonExchangeRequest as createEntityLessonExchangeRequest,
  getLessonExchangeRequestDetail as getEntityLessonExchangeRequestDetail,
  approveLessonExchangeRequest as approveEntityLessonExchangeRequest,
  rejectLessonExchangeRequest as rejectEntityLessonExchangeRequest,
} from "@fsd/entities/requests/lesson-exchange";
import type {
  ApproveLessonExchangeRequestDto,
  CreateLessonExchangeRequestDto,
  LessonExchangeRequestListResponseDto,
  LessonExchangeRequestResponseDto,
  LessonExchangeRequestStatusQueryParamsDto,
  RejectRequestDto,
  RequestPathParamsDto,
} from "./request.dto";

export {
  getAbsenceRequests,
  createAbsenceRequest,
  getAbsenceRequestDetail,
  updateAbsenceRequest,
  approveAbsenceRequest,
  rejectAbsenceRequest,
  deleteAbsenceRequest,
} from "@fsd/entities/requests/absence-request";

export {
  getPurchaseRequests,
  createPurchaseRequest,
  getPurchaseRequestDetail,
  updatePurchaseRequest,
  savePurchaseRequestProposal,
  saveAdminPurchaseRequestProposal,
  attachPurchaseRequestProposalReceipt,
  attachAdminPurchaseRequestProposalReceipt,
  deletePurchaseRequestProposalReceipt,
  deleteAdminPurchaseRequestProposalReceipt,
  generatePurchaseRequestProposalDocument,
  generateAdminPurchaseRequestProposalDocument,
  generatePurchaseRequestResolutionDocument,
  generateAdminPurchaseRequestResolutionDocument,
  approvePurchaseRequest,
  deletePurchaseRequest,
  rejectPurchaseRequest,
  getAllPurchaseRequests,
  createAdminPurchaseRequest,
  getAdminPurchaseRequestDetail,
  deleteAdminPurchaseRequest,
  updateAdminPurchaseRequest,
  approveAdminPurchaseRequest,
  rejectAdminPurchaseRequest,
  confirmPurchase,
  generateExpenseDocument,
  reportPurchase,
  reportAdminPurchase,
  updatePurchaseItemReceipts,
  updateAdminPurchaseItemReceipts,
  requestReconfirmation,
} from "@fsd/entities/requests/purchase-request";

configureAuth();

// 수업 교환 요청 목록을 조회하는 요청
export async function getLessonExchangeRequests(
  query?: LessonExchangeRequestStatusQueryParamsDto,
): Promise<LessonExchangeRequestListResponseDto> {
  return (await getEntityLessonExchangeRequests(query)) as LessonExchangeRequestListResponseDto;
}

// 수업 교환 요청을 생성하는 요청
export async function createLessonExchangeRequest(
  body: CreateLessonExchangeRequestDto,
): Promise<LessonExchangeRequestResponseDto> {
  return (await createEntityLessonExchangeRequest(body)) as LessonExchangeRequestResponseDto;
}

// 특정 수업 교환 요청 상세를 조회하는 요청
export async function getLessonExchangeRequestDetail(
  pathParams: RequestPathParamsDto,
): Promise<LessonExchangeRequestResponseDto> {
  return (await getEntityLessonExchangeRequestDetail(
    pathParams,
  )) as LessonExchangeRequestResponseDto;
}

// 특정 수업 교환 요청을 승인하는 요청
export async function approveLessonExchangeRequest(
  pathParams: RequestPathParamsDto,
  body: ApproveLessonExchangeRequestDto,
): Promise<LessonExchangeRequestResponseDto> {
  return (await approveEntityLessonExchangeRequest(
    pathParams,
    body,
  )) as LessonExchangeRequestResponseDto;
}

// 특정 수업 교환 요청을 반려하는 요청
export async function rejectLessonExchangeRequest(
  pathParams: RequestPathParamsDto,
  body: RejectRequestDto,
): Promise<LessonExchangeRequestResponseDto> {
  return (await rejectEntityLessonExchangeRequest(
    pathParams,
    body,
  )) as LessonExchangeRequestResponseDto;
}

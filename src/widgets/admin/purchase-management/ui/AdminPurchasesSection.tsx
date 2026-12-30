"use client";

import { AdminVendorDialogs } from "./AdminVendorDialogs";
import { formatCurrency } from "../model/purchaseFormat";

import {
  PurchaseListSection,
  HeaderButtonGroup,
  PurchaseListFrame,
  Pagination,
  PageArrowButton,
  PageNumberButton,
  PanelBackdrop,
  SlidePanel,
  PanelHeader,
  CloseIcon,
  ClosePanelButton,
  PanelContent,
  DetailBlock,
  DetailBlockTitle,
  ItemDetailList,
  ItemDetailCard,
  ItemDetailHeader,
  ItemDetailRow,
  FilterSelect,
  ModalBackdrop,
  ConfirmDialog,
  ConfirmTitle,
  ConfirmMessage,
  PurchaseActionButton,
  ReceiptLink,
} from "./AdminPurchasesStyles";

import { useState } from "react";
import type { Dispatch, MouseEvent, SetStateAction } from "react";
import type { ClassroomListItemDto } from "@fsd/entities/organization/classroom";
import type {
  PaymentType,
  PurchaseRequestListItemDto,
  PurchaseRequestResponseDto,
  PurchaseRequestItemResponseDto,
  PurchaseTransactionResponseDto,
  PurchaseRequestStatus,
} from "@fsd/entities/requests/purchase-request";
import type { VendorResponseDto, CreateVendorRequestDto } from "@fsd/entities/vendor";
import {
  ButtonRow,
  ControlRow,
  DangerButton,
  DataState,
  FormGrid,
  Label,
  List,
  ListItem,
  SectionDescription,
  SectionHeaderRow,
  SectionTitle,
  SmallButton,
  Table,
  TablePaddingRows,
  TextInput,
} from "@fsd/shared/ui/admin-controls";

const PURCHASES_PER_PAGE = 11;

type QueryState<TData> = {
  data?: TData;
  isLoading: boolean;
  isError: boolean;
};

type VoidMutationAction = {
  isPending: boolean;
  mutate: () => void;
};

type ValueMutationAction<TVariables> = {
  isPending: boolean;
  mutate: (variables: TVariables) => void;
  mutateAsync: (variables: TVariables) => Promise<unknown>;
};

type PurchaseConfirmAction = "approve" | "reject" | "confirm" | "delete";

type AdminPurchasesSectionProps = {
  classrooms: ClassroomListItemDto[];
  purchases: PurchaseRequestListItemDto[];
  selectedPurchaseId: number | null;
  purchaseStatus: PurchaseRequestStatus | "";
  purchaseSearch: string;
  purchasePage: number;
  reviewNote: string;
  purchasesQuery: QueryState<{ totalPages?: number }>;
  purchaseDetailQuery: QueryState<PurchaseRequestResponseDto>;
  vendorsQuery: QueryState<VendorResponseDto[]>;
  createVendorMutation: ValueMutationAction<CreateVendorRequestDto>;
  approvePurchaseMutation: VoidMutationAction;
  rejectPurchaseMutation: VoidMutationAction;
  confirmPurchaseMutation: VoidMutationAction;
  deletePurchaseMutation: VoidMutationAction;
  setPurchaseStatus: Dispatch<SetStateAction<PurchaseRequestStatus | "">>;
  setPurchaseSearch: Dispatch<SetStateAction<string>>;
  setPurchasePage: Dispatch<SetStateAction<number>>;
  setSelectedPurchaseId: Dispatch<SetStateAction<number | null>>;
  setReviewNote: Dispatch<SetStateAction<string>>;
  isVendorCreateModalOpen: boolean;
  setIsVendorCreateModalOpen: Dispatch<SetStateAction<boolean>>;
  vendorForm: { name: string; description: string };
  setVendorForm: Dispatch<SetStateAction<{ name: string; description: string }>>;
  resetVendorForm: () => void;
  submitVendorForm: () => Promise<void>;
};

function formatPurchaseStatus(status?: PurchaseRequestStatus) {
  const labels: Record<PurchaseRequestStatus, string> = {
    PENDING: "대기",
    APPROVED: "승인",
    PURCHASED: "구매 완료",
    CONFIRMED: "결제 확인",
    REJECTED: "반려",
  };

  return status ? labels[status] : "-";
}

function formatPaymentType(paymentType?: PaymentType) {
  return paymentType === "PREPAID" ? "선금 결제" : "실 결제";
}

function formatPurchaseListAmount(item: PurchaseRequestListItemDto) {
  if (item.status !== "PURCHASED" && item.status !== "CONFIRMED") {
    return "-";
  }

  return formatCurrency(item.totalPrice);
}

function getReceiptsForItem(
  item: PurchaseRequestItemResponseDto,
  transactions?: PurchaseTransactionResponseDto[],
) {
  const itemName = item.name?.trim();

  if (!itemName) {
    return [];
  }

  return (transactions ?? []).filter((transaction) =>
    transaction.itemNames?.some((name) => name.trim() === itemName),
  );
}

export function AdminPurchasesSection({
  purchases,
  selectedPurchaseId,
  purchaseStatus,
  purchaseSearch,
  purchasePage,
  reviewNote,
  purchasesQuery,
  purchaseDetailQuery,
  vendorsQuery,
  createVendorMutation,
  approvePurchaseMutation,
  rejectPurchaseMutation,
  confirmPurchaseMutation,
  deletePurchaseMutation,
  setPurchaseStatus,
  setPurchaseSearch,
  setPurchasePage,
  setSelectedPurchaseId,
  setReviewNote,
  isVendorCreateModalOpen,
  setIsVendorCreateModalOpen,
  vendorForm,
  setVendorForm,
  resetVendorForm,
  submitVendorForm,
}: AdminPurchasesSectionProps) {
  const [rejectTargetId, setRejectTargetId] = useState<number | null>(null);
  const [confirmAction, setConfirmAction] = useState<PurchaseConfirmAction | null>(null);
  const [isVendorBalanceModalOpen, setIsVendorBalanceModalOpen] = useState(false);
  const isDetailOpen = selectedPurchaseId !== null;
  const totalPages = Math.max(1, purchasesQuery.data?.totalPages ?? 1);
  const safeCurrentPage = Math.min(purchasePage, totalPages);
  const selectedStatus = purchaseDetailQuery.data?.status;
  const canReviewPurchase = selectedStatus === "PENDING";
  const canConfirmPurchase = selectedStatus === "PURCHASED";
  const canDeletePurchase = selectedStatus === "PENDING";
  const isRejecting = rejectTargetId === selectedPurchaseId && canReviewPurchase;
  const canSubmitRejection =
    isRejecting && reviewNote.trim().length > 0 && !rejectPurchaseMutation.isPending;
  const confirmMessage = {
    approve: "승인하시겠습니까?",
    reject: "반려하시겠습니까?",
    confirm: "결제 확인하시겠습니까?",
    delete: "삭제하시겠습니까?",
  } satisfies Record<PurchaseConfirmAction, string>;

  function closePurchaseDetail() {
    setSelectedPurchaseId(null);
    setReviewNote("");
    setRejectTargetId(null);
    setConfirmAction(null);
  }

  function selectPurchase(item: PurchaseRequestListItemDto) {
    if (!item.id) {
      return;
    }

    setSelectedPurchaseId(item.id);
    setReviewNote("");
    setRejectTargetId(null);
    setConfirmAction(null);
  }

  function approvePurchase() {
    setReviewNote("");
    setConfirmAction("approve");
  }

  function startRejecting() {
    if (!selectedPurchaseId || !canReviewPurchase) {
      return;
    }

    setReviewNote("");
    setRejectTargetId(selectedPurchaseId);
  }

  function cancelRejecting() {
    setReviewNote("");
    setRejectTargetId(null);
  }

  function submitRejection() {
    if (!canSubmitRejection) {
      return;
    }

    setConfirmAction("reject");
  }

  function runConfirmedAction() {
    if (!confirmAction) {
      return;
    }

    if (confirmAction === "approve") {
      approvePurchaseMutation.mutate();
      setConfirmAction(null);
      return;
    }

    if (confirmAction === "reject") {
      rejectPurchaseMutation.mutate();
      setConfirmAction(null);
      setRejectTargetId(null);
      return;
    }

    if (confirmAction === "confirm") {
      confirmPurchaseMutation.mutate();
      setConfirmAction(null);
      return;
    }

    deletePurchaseMutation.mutate();
    setConfirmAction(null);
  }

  function handlePurchaseListSectionClick(event: MouseEvent<HTMLElement>) {
    if (!isDetailOpen) {
      return;
    }

    const bounds = event.currentTarget.getBoundingClientRect();
    const isLeftVisibleArea = event.clientX <= bounds.left + bounds.width * 0.25;
    const clickedPurchaseRow = (event.target as HTMLElement).closest("tbody tr");

    if (isLeftVisibleArea && !clickedPurchaseRow) {
      closePurchaseDetail();
    }
  }

  function handlePurchaseSearchChange(value: string) {
    setPurchaseSearch(value);
    setPurchasePage(1);

    if (isDetailOpen) {
      closePurchaseDetail();
    }
  }

  function closeVendorCreateModal() {
    if (createVendorMutation.isPending) {
      return;
    }

    resetVendorForm();
  }

  return (
    <>
      <PurchaseListSection $isPanelOpen={isDetailOpen} onClick={handlePurchaseListSectionClick}>
        <SectionHeaderRow>
          <SectionTitle>결제 요청 목록</SectionTitle>
          <HeaderButtonGroup>
            <SmallButton type="button" onClick={() => setIsVendorBalanceModalOpen(true)}>
              거래처별 잔액 확인
            </SmallButton>
          </HeaderButtonGroup>
        </SectionHeaderRow>

        <ControlRow>
          <FilterSelect
            value={purchaseStatus}
            onChange={(event) =>
              setPurchaseStatus(event.target.value as PurchaseRequestStatus | "")
            }
            aria-label="결제 요청 상태 필터"
          >
            <option value="">전체</option>
            <option value="PENDING">대기</option>
            <option value="APPROVED">승인</option>
            <option value="PURCHASED">구매 완료</option>
            <option value="CONFIRMED">결제 확인</option>
            <option value="REJECTED">반려</option>
          </FilterSelect>
          <TextInput
            value={purchaseSearch}
            onChange={(event) => handlePurchaseSearchChange(event.target.value)}
            placeholder="소속 or 제목 or 작성자 검색"
          />
        </ControlRow>

        <PurchaseListFrame>
          <DataState
            isLoading={purchasesQuery.isLoading}
            isError={purchasesQuery.isError}
            isEmpty={purchases.length === 0}
            loadingLabel="결제 요청 목록 불러오는 중"
            errorLabel="결제 요청 목록을 불러오지 못했습니다."
            emptyLabel="결제 요청이 없습니다."
          >
            <Table>
              <thead>
                <tr>
                  <th>ID</th>
                  <th>제목</th>
                  <th>소속</th>
                  <th>요청자</th>
                  <th>상태</th>
                  <th>결제 금액</th>
                </tr>
              </thead>
              <tbody>
                {purchases.map((item) => (
                  <tr key={item.id} onClick={() => selectPurchase(item)}>
                    <td>{item.id ?? "-"}</td>
                    <td>{item.title ?? "-"}</td>
                    <td>{item.classroomName ?? "-"}</td>
                    <td>{item.requestedByName ?? "-"}</td>
                    <td>{formatPurchaseStatus(item.status)}</td>
                    <td>{formatPurchaseListAmount(item)}</td>
                  </tr>
                ))}
                {purchases.length > 0 ? (
                  <TablePaddingRows
                    columnCount={6}
                    visibleRowCount={purchases.length}
                    padTo={PURCHASES_PER_PAGE}
                    keyPrefix="admin-purchases"
                  />
                ) : null}
              </tbody>
            </Table>
          </DataState>
        </PurchaseListFrame>

        <Pagination aria-label="페이지 이동">
          <PageArrowButton
            type="button"
            aria-label="이전 페이지"
            disabled={safeCurrentPage === 1}
            onClick={() => setPurchasePage(Math.max(1, safeCurrentPage - 1))}
          >
            ◀
          </PageArrowButton>
          {Array.from({ length: totalPages }, (_, index) => {
            const pageNumber = index + 1;

            return (
              <PageNumberButton
                key={pageNumber}
                type="button"
                $isActive={pageNumber === safeCurrentPage}
                aria-current={pageNumber === safeCurrentPage ? "page" : undefined}
                onClick={() => setPurchasePage(pageNumber)}
              >
                {pageNumber}
              </PageNumberButton>
            );
          })}
          <PageArrowButton
            type="button"
            aria-label="다음 페이지"
            disabled={safeCurrentPage === totalPages}
            onClick={() => setPurchasePage(Math.min(totalPages, safeCurrentPage + 1))}
          >
            ▶
          </PageArrowButton>
        </Pagination>

        {isDetailOpen ? (
          <>
            <PanelBackdrop aria-hidden="true" />
            <SlidePanel aria-label="결제 요청 상세" onClick={(event) => event.stopPropagation()}>
              <PanelHeader>
                <ClosePanelButton
                  type="button"
                  aria-label="결제 요청 상세 닫기"
                  onClick={closePurchaseDetail}
                >
                  <CloseIcon aria-hidden="true" />
                </ClosePanelButton>
                <SectionTitle>결제 요청 상세</SectionTitle>
              </PanelHeader>

              <DataState
                isLoading={purchaseDetailQuery.isLoading}
                isError={purchaseDetailQuery.isError}
                isEmpty={!selectedPurchaseId}
                loadingLabel="결제 요청 상세 불러오는 중"
                errorLabel="결제 요청 상세를 불러오지 못했습니다."
                emptyLabel="결제 요청을 선택하세요."
              >
                <PanelContent>
                  <DetailBlock>
                    <DetailBlockTitle>요청 정보</DetailBlockTitle>
                    <List>
                      <ListItem>
                        <span>제목</span>
                        <span>{purchaseDetailQuery.data?.title ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>요청자</span>
                        <span>{purchaseDetailQuery.data?.requestedByName ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>소속</span>
                        <span>{purchaseDetailQuery.data?.classroomName ?? "-"}</span>
                      </ListItem>
                      <ListItem>
                        <span>상태</span>
                        <span>{formatPurchaseStatus(purchaseDetailQuery.data?.status)}</span>
                      </ListItem>
                    </List>
                  </DetailBlock>

                  <DetailBlock>
                    <DetailBlockTitle>품목</DetailBlockTitle>
                    <ItemDetailList>
                      {purchaseDetailQuery.data?.items?.length ? (
                        purchaseDetailQuery.data.items.map((item, index) => {
                          const receipts = getReceiptsForItem(
                            item,
                            purchaseDetailQuery.data?.transactions,
                          );

                          return (
                            <ItemDetailCard key={item.id ?? `item-${index}`}>
                              <ItemDetailHeader>
                                <strong>{item.name ?? `품목 ${index + 1}`}</strong>
                                <span>
                                  {item.quantity ?? 0}개 / {formatPaymentType(item.paymentType)}
                                </span>
                              </ItemDetailHeader>
                              <ItemDetailRow>
                                <span>결제 사유</span>
                                <span>{item.reason?.trim() || "-"}</span>
                              </ItemDetailRow>
                              <ItemDetailRow>
                                <span>구매처</span>
                                <span>
                                  {receipts.length
                                    ? receipts
                                        .map((receipt) => receipt.vendorName)
                                        .filter(Boolean)
                                        .join(", ") || "-"
                                    : "-"}
                                </span>
                              </ItemDetailRow>
                              <ItemDetailRow>
                                <span>영수증</span>
                                <span>
                                  {receipts.length
                                    ? receipts.map((receipt, receiptIndex) =>
                                        receipt.receiptFileUrl ? (
                                          <ReceiptLink
                                            key={receipt.id ?? `receipt-${receiptIndex}`}
                                            href={receipt.receiptFileUrl}
                                            target="_blank"
                                            rel="noreferrer"
                                          >
                                            영수증 보기
                                          </ReceiptLink>
                                        ) : (
                                          <span key={receipt.id ?? `receipt-${receiptIndex}`}>
                                            -
                                          </span>
                                        ),
                                      )
                                    : "-"}
                                </span>
                              </ItemDetailRow>
                            </ItemDetailCard>
                          );
                        })
                      ) : (
                        <ItemDetailCard>
                          <ItemDetailHeader>
                            <strong>품목</strong>
                            <span>-</span>
                          </ItemDetailHeader>
                        </ItemDetailCard>
                      )}
                    </ItemDetailList>
                  </DetailBlock>

                  {purchaseDetailQuery.data?.status === "REJECTED" ? (
                    <SectionDescription>
                      반려 사유: {purchaseDetailQuery.data.note?.trim() || "-"}
                    </SectionDescription>
                  ) : null}

                  <FormGrid onSubmit={(event) => event.preventDefault()}>
                    {isRejecting ? (
                      <>
                        <Label>
                          반려 사유
                          <TextInput
                            value={reviewNote}
                            onChange={(event) => setReviewNote(event.target.value)}
                            autoFocus
                          />
                        </Label>
                        <ButtonRow>
                          <DangerButton
                            type="button"
                            disabled={!canSubmitRejection}
                            onClick={submitRejection}
                          >
                            확인
                          </DangerButton>
                          <SmallButton
                            type="button"
                            disabled={rejectPurchaseMutation.isPending}
                            onClick={cancelRejecting}
                          >
                            취소
                          </SmallButton>
                        </ButtonRow>
                      </>
                    ) : (
                      <ButtonRow>
                        <PurchaseActionButton
                          type="button"
                          disabled={!canReviewPurchase || approvePurchaseMutation.isPending}
                          onClick={approvePurchase}
                        >
                          승인
                        </PurchaseActionButton>
                        <DangerButton
                          type="button"
                          disabled={!canReviewPurchase || rejectPurchaseMutation.isPending}
                          onClick={startRejecting}
                        >
                          반려
                        </DangerButton>
                        <SmallButton
                          type="button"
                          disabled={!canConfirmPurchase || confirmPurchaseMutation.isPending}
                          onClick={() => setConfirmAction("confirm")}
                        >
                          결제 확인
                        </SmallButton>
                        <DangerButton
                          type="button"
                          disabled={!canDeletePurchase || deletePurchaseMutation.isPending}
                          onClick={() => setConfirmAction("delete")}
                        >
                          삭제
                        </DangerButton>
                      </ButtonRow>
                    )}
                  </FormGrid>
                </PanelContent>
              </DataState>
            </SlidePanel>
          </>
        ) : null}
      </PurchaseListSection>

      {confirmAction ? (
        <ModalBackdrop onMouseDown={() => setConfirmAction(null)}>
          <ConfirmDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="purchase-action-confirm-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ConfirmTitle id="purchase-action-confirm-title">결제 요청 처리</ConfirmTitle>
            <ConfirmMessage>{confirmMessage[confirmAction]}</ConfirmMessage>
            <ButtonRow>
              <PurchaseActionButton
                type="button"
                disabled={
                  approvePurchaseMutation.isPending ||
                  rejectPurchaseMutation.isPending ||
                  confirmPurchaseMutation.isPending ||
                  deletePurchaseMutation.isPending
                }
                onClick={runConfirmedAction}
              >
                확인
              </PurchaseActionButton>
              <SmallButton
                type="button"
                disabled={
                  approvePurchaseMutation.isPending ||
                  rejectPurchaseMutation.isPending ||
                  confirmPurchaseMutation.isPending ||
                  deletePurchaseMutation.isPending
                }
                onClick={() => setConfirmAction(null)}
              >
                취소
              </SmallButton>
            </ButtonRow>
          </ConfirmDialog>
        </ModalBackdrop>
      ) : null}

      <AdminVendorDialogs
        isBalanceOpen={isVendorBalanceModalOpen}
        setIsBalanceOpen={setIsVendorBalanceModalOpen}
        isCreateOpen={isVendorCreateModalOpen}
        setIsCreateOpen={setIsVendorCreateModalOpen}
        vendorsQuery={vendorsQuery}
        createVendorMutation={createVendorMutation}
        vendorForm={vendorForm}
        setVendorForm={setVendorForm}
        closeCreate={closeVendorCreateModal}
        submitVendorForm={submitVendorForm}
      />
    </>
  );
}

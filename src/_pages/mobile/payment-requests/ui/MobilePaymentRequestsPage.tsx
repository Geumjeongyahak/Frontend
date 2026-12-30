"use client";

import {
  HeaderActionButton,
  StatePanel,
  LoadingPanel,
  LoadingText,
  StateTitle,
  StateDescription,
  PrimaryLink,
  SummaryPanel,
  SummaryCard,
  SummaryLabel,
  SummaryValue,
  Panel,
  PanelHeader,
  PanelTitleRow,
  PanelTitle,
  SearchForm,
  ViewModeLabel,
  SwitchInput,
  SwitchTrack,
  SwitchThumb,
  FieldGroup,
  FieldLabel,
  TextInput,
  SearchInput,
  Select,
  ReadOnlyInput,
  EmptyText,
  RequestList,
  PaginationRow,
  PageArrowButton,
  PageNumberButton,
  PageEllipsis,
  SearchButton,
  RequestCard,
  RequestButton,
  RequestMain,
  RequestTopRow,
  RequestDate,
  RequestTitle,
  RequestMeta,
  ChevronWrap,
  RequestDetail,
  DetailGrid,
  DetailField,
  DetailLabel,
  DetailValue,
  DetailStatusText,
  DetailBlock,
  DetailBody,
  DetailMuted,
  DetailRowHeader,
  InlineTextButton,
  InlineActionRow,
  SecondaryOutlineButton,
  ReportPrimaryButton,
  ReportSecondaryButton,
  ReportForm,
  ReportCardList,
  ReportCard,
  HiddenFileInput,
  UploadButton,
  ReceiptLink,
  ReportSummary,
  ReportSummaryMetaRow,
  ItemSummaryList,
  ItemSummary,
} from "./paymentRequests.styles";
import { PaymentRequestComposer } from "./PaymentRequestComposer";

import {
  IconChevronDown,
  IconChevronLeft,
  IconChevronRight,
  IconPlus,
  IconSearch,
} from "@tabler/icons-react";
import { AuthStatusSpinner, MobileRequestShell } from "@fsd/shared/ui";
import { RequestStatusBadge, formatRequestStatus } from "@fsd/shared/ui/request-status";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";
import {
  usePaymentRequests,
  type MobilePaymentRequestsSessionProps,
} from "../model/usePaymentRequests";

function formatReceiptDisplayLabel(value?: string) {
  if (!value) {
    return "영수증 첨부";
  }

  const extensionMatch = value.match(/\.([a-z0-9]+)$/i);
  return extensionMatch ? `영수증.${extensionMatch[1].toLowerCase()}` : "영수증";
}

export function MobilePaymentRequestsPage(props: MobilePaymentRequestsSessionProps) {
  const model = usePaymentRequests(props);
  const {
    myPurchaseCountQuery,
    purchaseListQuery,
    purchaseDetailQuery,
    showComposer,
    setShowComposer,
    selectedRequestId,
    isReportEditing,
    viewMode,
    currentPage,
    searchInput,
    setSearchInput,
    isAuthenticated,
    isAuthPending,
    requests,
    totalPages,
    pageTokens,
    vendorOptions,
    activeReportItems,
    canSubmitReport,
    reportMutation,
    handleSelectRequest,
    handleChangeViewMode,
    handleChangePage,
    handleSearch,
    startReportEditing,
    cancelReportEditing,
    updateReportItem,
    handleReceiptChange,
    handleReportSubmit,
  } = model;

  return (
    <MobileRequestShell
      backHref="/"
      title="결제 신청"
      action={
        <HeaderActionButton
          type="button"
          onClick={() => setShowComposer((current) => !current)}
          disabled={!isAuthenticated}
        >
          <IconPlus size={18} stroke={2.1} />
          <span>{showComposer ? "닫기" : "작성"}</span>
        </HeaderActionButton>
      }
    >
      {isAuthPending ? (
        <LoadingPanel>
          <AuthStatusSpinner />
          <LoadingText>로그인 상태를 확인하는 중입니다.</LoadingText>
        </LoadingPanel>
      ) : null}

      {!isAuthPending && !isAuthenticated ? (
        <StatePanel>
          <StateTitle>로그인이 필요한 메뉴입니다.</StateTitle>
          <StateDescription>
            교원 계정으로 로그인하면 신청서 작성과 내역 조회를 이용할 수 있습니다.
          </StateDescription>
          <PrimaryLink href="/login">로그인하기</PrimaryLink>
        </StatePanel>
      ) : null}

      {isAuthenticated ? (
        <>
          <SummaryPanel>
            <SummaryCard>
              <SummaryLabel>나의 결제 신청</SummaryLabel>
              <SummaryValue>
                {myPurchaseCountQuery.isLoading
                  ? "-"
                  : (myPurchaseCountQuery.data?.totalElements ?? 0)}
              </SummaryValue>
            </SummaryCard>
          </SummaryPanel>

          {showComposer ? <PaymentRequestComposer model={model} /> : null}

          <Panel>
            <PanelHeader>
              <PanelTitleRow>
                <PanelTitle>결제 신청 내역</PanelTitle>
                <ViewModeLabel>
                  <span>{viewMode === "mine" ? "나의 신청 내역" : "전체 신청 내역"}</span>
                  <SwitchInput
                    type="checkbox"
                    aria-label="나의 결제 신청 내역만 보기"
                    checked={viewMode === "mine"}
                    onChange={(event) =>
                      handleChangeViewMode(event.target.checked ? "mine" : "all")
                    }
                  />
                  <SwitchTrack aria-hidden="true">
                    <SwitchThumb />
                  </SwitchTrack>
                </ViewModeLabel>
              </PanelTitleRow>
              <SearchForm role="search" onSubmit={handleSearch}>
                <SearchInput
                  type="search"
                  placeholder="소속 or 제목 or 작성자"
                  value={searchInput}
                  onChange={(event) => setSearchInput(event.target.value)}
                />
                <SearchButton type="submit" aria-label="검색">
                  <IconSearch size={18} stroke={2.25} />
                </SearchButton>
              </SearchForm>
            </PanelHeader>

            {purchaseListQuery.isLoading ? (
              <EmptyText>결제 신청 내역을 불러오는 중입니다.</EmptyText>
            ) : requests.length === 0 ? (
              <EmptyText>아직 등록된 결제 신청이 없습니다.</EmptyText>
            ) : (
              <RequestList>
                {requests.map((request) => {
                  const isOpen = selectedRequestId === request.id;

                  return (
                    <RequestCard key={request.id}>
                      <RequestButton
                        type="button"
                        onClick={() => handleSelectRequest(request.id)}
                        $expanded={isOpen}
                      >
                        <RequestMain>
                          <RequestTopRow>
                            <RequestStatusBadge
                              label={formatRequestStatus(request.status)}
                              status={request.status}
                            />
                            <RequestDate>{formatUtcToKstShortDate(request.createdAt)}</RequestDate>
                          </RequestTopRow>
                          <RequestTitle>{request.title ?? "제목 없음"}</RequestTitle>
                          <RequestMeta>
                            {request.classroomName ? <span>{request.classroomName}</span> : null}
                            {request.requestedByName ? (
                              <span>{request.requestedByName}</span>
                            ) : null}
                            {typeof request.totalPrice === "number" ? (
                              <strong>{`${request.totalPrice.toLocaleString()}원`}</strong>
                            ) : null}
                          </RequestMeta>
                        </RequestMain>
                        <ChevronWrap $expanded={isOpen}>
                          <IconChevronDown size={18} stroke={2.1} />
                        </ChevronWrap>
                      </RequestButton>

                      {isOpen ? (
                        <RequestDetail>
                          {purchaseDetailQuery.isLoading ? (
                            <DetailMuted>상세 정보를 불러오는 중입니다.</DetailMuted>
                          ) : purchaseDetailQuery.data ? (
                            <>
                              <DetailGrid>
                                <DetailField>
                                  <DetailLabel>상태</DetailLabel>
                                  <DetailStatusText $status={purchaseDetailQuery.data.status}>
                                    {formatRequestStatus(purchaseDetailQuery.data.status)}
                                  </DetailStatusText>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>신청 일시</DetailLabel>
                                  <DetailValue>
                                    {formatUtcToKstShortDate(purchaseDetailQuery.data.createdAt)}
                                  </DetailValue>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>소속</DetailLabel>
                                  <DetailValue>
                                    {purchaseDetailQuery.data.classroomName ?? "-"}
                                  </DetailValue>
                                </DetailField>
                                <DetailField>
                                  <DetailLabel>신청자</DetailLabel>
                                  <DetailValue>
                                    {purchaseDetailQuery.data.requestedByName ?? "-"}
                                  </DetailValue>
                                </DetailField>
                              </DetailGrid>
                              <DetailBlock>
                                <DetailLabel>내용</DetailLabel>
                                <DetailBody>{purchaseDetailQuery.data.content ?? "-"}</DetailBody>
                              </DetailBlock>
                              <DetailBlock>
                                <DetailLabel>품목</DetailLabel>
                                <ItemSummaryList>
                                  {(purchaseDetailQuery.data.items ?? []).map((item, index) => (
                                    <ItemSummary key={item.id ?? `${item.name}-${index}`}>
                                      <span>{item.name ?? "품목명 없음"}</span>
                                      <small>
                                        {item.quantity ?? 0}개 ·{" "}
                                        {item.paymentType === "PREPAID" ? "선금 결제" : "실 결제"}
                                      </small>
                                    </ItemSummary>
                                  ))}
                                </ItemSummaryList>
                              </DetailBlock>
                              {purchaseDetailQuery.data.transactions?.length ? (
                                <DetailBlock>
                                  <DetailRowHeader>
                                    <DetailLabel>구매 보고 내역</DetailLabel>
                                    {purchaseDetailQuery.data.status === "PURCHASED" &&
                                    !isReportEditing ? (
                                      <InlineTextButton type="button" onClick={startReportEditing}>
                                        수정
                                      </InlineTextButton>
                                    ) : null}
                                  </DetailRowHeader>
                                  <ItemSummaryList>
                                    {purchaseDetailQuery.data.transactions.map(
                                      (transaction, index) => (
                                        <ReportSummary
                                          key={transaction.id ?? `${transaction.vendorId}-${index}`}
                                        >
                                          <span>
                                            {transaction.itemNames?.join(", ") || "품목명 없음"}
                                          </span>
                                          <ReportSummaryMetaRow>
                                            <small>
                                              {transaction.vendorName ?? "구매처 미선택"} ·{" "}
                                              {typeof transaction.amount === "number"
                                                ? `${transaction.amount.toLocaleString()}원`
                                                : "-"}
                                            </small>
                                            {transaction.receiptFileUrl ? (
                                              <ReceiptLink
                                                href={transaction.receiptFileUrl}
                                                target="_blank"
                                                rel="noreferrer"
                                              >
                                                영수증
                                              </ReceiptLink>
                                            ) : null}
                                          </ReportSummaryMetaRow>
                                        </ReportSummary>
                                      ),
                                    )}
                                  </ItemSummaryList>
                                </DetailBlock>
                              ) : null}
                              {purchaseDetailQuery.data.status === "APPROVED" &&
                              !isReportEditing ? (
                                <InlineActionRow>
                                  <SecondaryOutlineButton
                                    type="button"
                                    onClick={startReportEditing}
                                  >
                                    구매 완료 보고하기
                                  </SecondaryOutlineButton>
                                </InlineActionRow>
                              ) : null}
                              {isReportEditing ? (
                                <ReportForm onSubmit={handleReportSubmit}>
                                  <DetailLabel>
                                    {purchaseDetailQuery.data.status === "PURCHASED"
                                      ? "구매 보고 수정"
                                      : "구매 보고"}
                                  </DetailLabel>
                                  <ReportCardList>
                                    {activeReportItems.map((item) => (
                                      <ReportCard key={item.itemId}>
                                        <FieldGroup>
                                          <FieldLabel>품목</FieldLabel>
                                          <ReadOnlyInput
                                            value={item.name || "품목명 없음"}
                                            readOnly
                                          />
                                        </FieldGroup>
                                        <FieldGroup>
                                          <FieldLabel
                                            htmlFor={`payment-report-vendor-${item.itemId}`}
                                          >
                                            구매처
                                          </FieldLabel>
                                          <Select
                                            id={`payment-report-vendor-${item.itemId}`}
                                            value={item.vendorId}
                                            onChange={(event) =>
                                              updateReportItem(item.itemId, {
                                                vendorId: event.target.value,
                                              })
                                            }
                                          >
                                            <option value="">구매처를 선택해 주세요</option>
                                            {vendorOptions.map((vendor) => (
                                              <option key={vendor.id} value={String(vendor.id)}>
                                                {vendor.name}
                                              </option>
                                            ))}
                                          </Select>
                                        </FieldGroup>
                                        <FieldGroup>
                                          <FieldLabel
                                            htmlFor={`payment-report-price-${item.itemId}`}
                                          >
                                            금액
                                          </FieldLabel>
                                          <TextInput
                                            id={`payment-report-price-${item.itemId}`}
                                            type="number"
                                            min="1"
                                            step="1"
                                            inputMode="numeric"
                                            placeholder="금액을 입력해 주세요"
                                            value={item.price}
                                            onChange={(event) =>
                                              updateReportItem(item.itemId, {
                                                price: event.target.value,
                                              })
                                            }
                                          />
                                        </FieldGroup>
                                        <FieldGroup>
                                          <FieldLabel
                                            htmlFor={`payment-report-receipt-${item.itemId}`}
                                          >
                                            영수증
                                          </FieldLabel>
                                          <HiddenFileInput
                                            id={`payment-report-receipt-${item.itemId}`}
                                            type="file"
                                            accept="image/*,.pdf"
                                            onChange={(event) =>
                                              handleReceiptChange(item.itemId, event)
                                            }
                                          />
                                          <UploadButton
                                            htmlFor={`payment-report-receipt-${item.itemId}`}
                                          >
                                            {formatReceiptDisplayLabel(item.receiptFileName)}
                                          </UploadButton>
                                        </FieldGroup>
                                      </ReportCard>
                                    ))}
                                  </ReportCardList>
                                  <InlineActionRow>
                                    <ReportPrimaryButton type="submit" disabled={!canSubmitReport}>
                                      {reportMutation.isPending ? "저장 중..." : "제출"}
                                    </ReportPrimaryButton>
                                    <ReportSecondaryButton
                                      type="button"
                                      onClick={cancelReportEditing}
                                      disabled={reportMutation.isPending}
                                    >
                                      취소
                                    </ReportSecondaryButton>
                                  </InlineActionRow>
                                </ReportForm>
                              ) : null}
                            </>
                          ) : (
                            <DetailMuted>상세 정보를 불러오지 못했습니다.</DetailMuted>
                          )}
                        </RequestDetail>
                      ) : null}
                    </RequestCard>
                  );
                })}
              </RequestList>
            )}

            {!purchaseListQuery.isLoading && requests.length > 0 ? (
              <PaginationRow aria-label="페이지 이동">
                <PageArrowButton
                  type="button"
                  onClick={() => handleChangePage(currentPage - 1)}
                  disabled={currentPage === 1}
                  aria-label="이전 페이지"
                >
                  <IconChevronLeft size={18} stroke={2.1} />
                </PageArrowButton>
                {pageTokens.map((token, index) =>
                  token === "ellipsis" ? (
                    <PageEllipsis key={`payment-ellipsis-${index}`}>...</PageEllipsis>
                  ) : (
                    <PageNumberButton
                      key={`payment-page-${viewMode}-${token}`}
                      type="button"
                      $active={token === currentPage}
                      onClick={() => handleChangePage(token as number)}
                    >
                      {token}
                    </PageNumberButton>
                  ),
                )}
                <PageArrowButton
                  type="button"
                  onClick={() => handleChangePage(currentPage + 1)}
                  disabled={currentPage === totalPages}
                  aria-label="다음 페이지"
                >
                  <IconChevronRight size={18} stroke={2.1} />
                </PageArrowButton>
              </PaginationRow>
            ) : null}
          </Panel>
        </>
      ) : null}
    </MobileRequestShell>
  );
}

"use client";
import { Fragment } from "react";
import { IconDownload } from "@tabler/icons-react";
import { canAccessAdmin } from "@fsd/entities/organization/user";
import { AttachmentDownloadList } from "@fsd/shared/ui/attachment-field";
import { StaffSidebar } from "@fsd/widgets/navigation/staff-sidebar";
import { formatUtcToKstShortDate } from "@fsd/shared/lib";
import {
  getAffiliationLabel,
  unitBusinessLabel,
  getStatusLabel,
  formatAmount,
  getReceiptName,
  getRequestPaymentType,
} from "../model/purchaseRequestDetail";
import { useFinanceRequestDetailState } from "../model/useFinanceRequestDetailState";
import type { FinanceRequestDetailPageProps } from "../model/FinanceRequestDetailPageConfig";
import {
  Main,
  Stage,
  Content,
  Actions,
  ActionGroup,
  ContentColumn,
  DateBar,
  ActionButton,
  ListButton,
  CancelTopButton,
  Section,
  Label,
  SectionTitle,
  RequiredMarker,
  RequiredFieldGuide,
  DetailSectionHeader,
  ReportEditTextButton,
  Field,
  InfoRow,
  InlineLabel,
  InlineField,
  ApprovalNumberRow,
  ApprovalNumberField,
  ResponsiveTableWrap,
  SummaryTable,
  SummaryLabelCell,
  SummaryValueCell,
  SummaryWideCell,
  SummaryReadOnlyBlock,
  BudgetTable,
  BudgetHeadCell,
  BudgetBodyCell,
  BudgetTotalLabelCell,
  BudgetTotalValueCell,
  ApprovalTable,
  ApprovalTypeCell,
  ApprovalHeadCell,
  ApprovalBodyCell,
  DetailTable,
  EditInput,
  EditSelect,
  EditItemList,
  EditItemBlock,
  ItemFieldRow,
  ItemLabel,
  PaymentTypeGroup,
  PaymentTypeOption,
  EditItemActionRow,
  AddItemButton,
  DeleteItemButton,
  VendorBalanceTable,
  StateMessage,
  ReceiptIcon,
  StatusField,
  RejectReason,
  InlineReceiptLink,
  ModalOverlay,
  ModalCard,
  ModalTitle,
  ModalInput,
  ModalActionRow,
  ModalButton,
} from "./FinanceRequestDetailPageStyles";
import { PurchaseReportForm } from "./PurchaseReportForm";
import { PrepaidProposalSections } from "./PrepaidProposalSections";

export function FinanceRequestDetailPage({
  requestId,
  authStatus,
  user,
}: FinanceRequestDetailPageProps) {
  const model = useFinanceRequestDetailState({ requestId, authStatus, user });
  const {
    isEditing,
    editTitle,
    setEditTitle,
    editAffiliationValue,
    setEditAffiliationValue,
    editItems,
    customReportFieldModal,
    customReportFieldDraft,
    setCustomReportFieldDraft,
    isReportEditing,
    request,
    isLoading,
    isError,
    deleteMutation,
    requestPaymentType,
    initialEditItems,
    prepaidReceiptAttachments,
    activePrepaidContent,
    affiliationOptions,
    detailItems,
    isAdmin,
    canPrintDocuments,
    canManageRequest,
    canEditProposal,
    areRequiredFieldsLocked,
    canDeleteRequest,
    canEditPurchaseReport,
    canShowReportSection,
    canPrintApprovalForm,
    canPrintResolutionForm,
    proposalMutation,
    documentMutation,
    vendorBalances,
    vendorNames,
    prepaidQuantityTotal,
    prepaidAmountTotal,
    closeCustomReportFieldModal,
    confirmCustomReportFieldModal,
    updateEditItem,
    addEditItem,
    removeEditItem,
    startEditing,
    startReportEditing,
    cancelEditing,
    submitEdit,
  } = model;
  return (
    <Main>
      <Stage>
        <StaffSidebar hasAdminAccess={canAccessAdmin(authStatus, user?.role)} />

        <Content>
          <Actions>
            {!isEditing && requestPaymentType === "PREPAID" && canPrintDocuments ? (
              <ActionGroup>
                <ActionButton
                  type="button"
                  $variant="edit"
                  disabled={!canPrintApprovalForm || documentMutation.isPending}
                  onClick={() => documentMutation.mutate("proposal")}
                >
                  {documentMutation.isPending ? "출력 준비 중" : "품의서 출력"}
                </ActionButton>
                <ActionButton
                  type="button"
                  $variant="edit"
                  disabled={!canPrintResolutionForm || documentMutation.isPending}
                  onClick={() => documentMutation.mutate("resolution")}
                >
                  {documentMutation.isPending ? "출력 준비 중" : "결의서 출력"}
                </ActionButton>
              </ActionGroup>
            ) : (
              <div />
            )}
            <ActionGroup>
              {isEditing ? (
                <>
                  <ActionButton
                    type="button"
                    $variant="edit"
                    disabled={proposalMutation.isPending || !canEditProposal}
                    title={
                      canEditProposal
                        ? undefined
                        : "품의서는 대기, 승인 또는 구매 완료 상태에서 작성자와 관리자만 수정할 수 있습니다."
                    }
                    onClick={submitEdit}
                  >
                    {proposalMutation.isPending ? "품의서 수정 중" : "수정 완료"}
                  </ActionButton>
                  <CancelTopButton type="button" onClick={cancelEditing}>
                    취소
                  </CancelTopButton>
                </>
              ) : (
                <>
                  {canManageRequest ? (
                    <>
                      <ActionButton
                        type="button"
                        $variant="danger"
                        disabled={!canDeleteRequest || deleteMutation.isPending || isLoading}
                        title={
                          canDeleteRequest
                            ? undefined
                            : "관리자이거나 대기 중인 본인 작성 글만 삭제할 수 있습니다."
                        }
                        onClick={() => deleteMutation.mutate()}
                      >
                        {deleteMutation.isPending ? "삭제 중" : "삭제"}
                      </ActionButton>
                      <ActionButton
                        type="button"
                        $variant="edit"
                        disabled={!canEditProposal}
                        title={
                          canEditProposal
                            ? undefined
                            : "품의서는 대기, 승인 또는 구매 완료 상태에서 작성자와 관리자만 수정할 수 있습니다."
                        }
                        onClick={startEditing}
                      >
                        수정
                      </ActionButton>
                    </>
                  ) : null}
                  <ListButton href="/staff/finance-management">목록</ListButton>
                </>
              )}
            </ActionGroup>
          </Actions>

          {isLoading ? <StateMessage>결제 신청 정보를 불러오는 중입니다.</StateMessage> : null}
          {isError ? (
            <StateMessage role="alert">결제 신청 정보를 불러오지 못했습니다.</StateMessage>
          ) : null}
          {request ? (
            <ContentColumn>
              <DateBar>{formatUtcToKstShortDate(request.createdAt)}</DateBar>

              {isEditing ? (
                <RequiredFieldGuide>
                  *로 표시된 항목은 필수이며, 관리자 승인 후 수정할 수 없습니다.
                </RequiredFieldGuide>
              ) : null}

              <Section>
                <Label>
                  제목{isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                </Label>
                {isEditing ? (
                  <EditInput
                    value={editTitle}
                    onChange={(event) => setEditTitle(event.target.value)}
                    readOnly={areRequiredFieldsLocked}
                    disabled={areRequiredFieldsLocked}
                    aria-label={
                      areRequiredFieldsLocked ? "제목 (관리자 승인 후 수정 불가)" : "제목"
                    }
                  />
                ) : (
                  <Field>{request.title ?? "-"}</Field>
                )}
              </Section>

              <Section>
                <SectionTitle>신청자 정보</SectionTitle>
                <InfoRow>
                  <InlineLabel htmlFor="edit-affiliation" as="label">
                    소속
                    {isEditing && !areRequiredFieldsLocked && isAdmin ? (
                      <RequiredMarker aria-hidden="true">*</RequiredMarker>
                    ) : null}
                  </InlineLabel>
                  {isEditing && !areRequiredFieldsLocked && isAdmin ? (
                    <EditSelect
                      id="edit-affiliation"
                      name="affiliation"
                      value={editAffiliationValue}
                      onChange={(event) => setEditAffiliationValue(event.target.value)}
                      aria-label="소속"
                    >
                      <option value="">소속 선택</option>
                      {affiliationOptions.map((option) => (
                        <option key={option.value} value={option.value}>
                          {option.label}
                        </option>
                      ))}
                    </EditSelect>
                  ) : (
                    <InlineField>{getAffiliationLabel(request)}</InlineField>
                  )}
                  <InlineLabel>신청자</InlineLabel>
                  <InlineField>{request.requestedByName ?? "-"}</InlineField>
                </InfoRow>
              </Section>

              <Section>
                <SectionTitle>
                  결제 유형
                  {isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                </SectionTitle>
                <PaymentTypeGroup aria-disabled="true">
                  <PaymentTypeOption>
                    <input
                      type="checkbox"
                      name="edit-paymentType"
                      value="PREPAID"
                      checked={getRequestPaymentType(request) === "PREPAID"}
                      disabled
                      readOnly
                    />
                    <span>선금 결제</span>
                  </PaymentTypeOption>
                  <PaymentTypeOption>
                    <input
                      type="checkbox"
                      name="edit-paymentType"
                      value="ACTUAL"
                      checked={getRequestPaymentType(request) === "ACTUAL"}
                      disabled
                      readOnly
                    />
                    <span>실 결제</span>
                  </PaymentTypeOption>
                </PaymentTypeGroup>
              </Section>

              {requestPaymentType === "PREPAID" ? (
                <PrepaidProposalSections model={model} />
              ) : (
                <Section>
                  <DetailSectionHeader>
                    <SectionTitle>
                      상세 품목
                      {isEditing ? <RequiredMarker aria-hidden="true">*</RequiredMarker> : null}
                    </SectionTitle>
                    {canEditPurchaseReport && !isReportEditing ? (
                      <ReportEditTextButton type="button" onClick={startReportEditing}>
                        수정
                      </ReportEditTextButton>
                    ) : null}
                  </DetailSectionHeader>
                  {isEditing ? (
                    <>
                      <EditItemList>
                        {(editItems.length ? editItems : initialEditItems).map((item, index) => (
                          <EditItemBlock key={item.id}>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editItemName-${item.id}`}>
                                {(editItems.length ? editItems : initialEditItems).length > 1
                                  ? `품목 ${index + 1}`
                                  : "품목"}
                                <RequiredMarker aria-hidden="true">*</RequiredMarker>
                              </ItemLabel>
                              <EditInput
                                id={`editItemName-${item.id}`}
                                value={item.name}
                                readOnly={areRequiredFieldsLocked}
                                disabled={areRequiredFieldsLocked}
                                onChange={(event) =>
                                  updateEditItem(item.id, { name: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editQuantity-${item.id}`}>
                                개수<RequiredMarker aria-hidden="true">*</RequiredMarker>
                              </ItemLabel>
                              <EditInput
                                id={`editQuantity-${item.id}`}
                                type="number"
                                min="1"
                                step="1"
                                inputMode="numeric"
                                value={item.quantity}
                                readOnly={areRequiredFieldsLocked}
                                disabled={areRequiredFieldsLocked}
                                onChange={(event) =>
                                  updateEditItem(item.id, { quantity: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            <ItemFieldRow>
                              <ItemLabel htmlFor={`editReason-${item.id}`}>결제 사유</ItemLabel>
                              <EditInput
                                id={`editReason-${item.id}`}
                                value={item.reason}
                                onChange={(event) =>
                                  updateEditItem(item.id, { reason: event.target.value })
                                }
                              />
                            </ItemFieldRow>
                            {(editItems.length ? editItems : initialEditItems).length > 1 ? (
                              <EditItemActionRow>
                                <DeleteItemButton
                                  type="button"
                                  disabled={areRequiredFieldsLocked}
                                  onClick={() => removeEditItem(item.id)}
                                >
                                  품목 삭제
                                </DeleteItemButton>
                              </EditItemActionRow>
                            ) : null}
                          </EditItemBlock>
                        ))}
                      </EditItemList>
                      <AddItemButton
                        type="button"
                        disabled={areRequiredFieldsLocked}
                        onClick={addEditItem}
                      >
                        품목 추가하기
                      </AddItemButton>
                    </>
                  ) : activePrepaidContent ? (
                    <>
                      <Section>
                        <SectionTitle>품의 번호</SectionTitle>
                        <ApprovalNumberRow>
                          <ApprovalNumberField>
                            {activePrepaidContent.approvalNumber || "-"}
                          </ApprovalNumberField>
                        </ApprovalNumberRow>
                      </Section>

                      <Section>
                        <SectionTitle>품의 개요</SectionTitle>
                        <ResponsiveTableWrap>
                          <SummaryTable>
                            <tbody>
                              <tr>
                                <SummaryLabelCell>품의 개요</SummaryLabelCell>
                                <SummaryWideCell colSpan={3}>
                                  <SummaryReadOnlyBlock>
                                    {activePrepaidContent.summary || "-"}
                                  </SummaryReadOnlyBlock>
                                </SummaryWideCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>정책 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.policyProject || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>요구 부서</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.requestDepartmentName || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>단위 사업</SummaryLabelCell>
                                <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                                <SummaryLabelCell>품의 일자</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalDate || "-"}
                                </SummaryValueCell>
                              </tr>
                              <tr>
                                <SummaryLabelCell>세부 사업</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.detailBusiness || "-"}
                                </SummaryValueCell>
                                <SummaryLabelCell>품의 금액</SummaryLabelCell>
                                <SummaryValueCell>
                                  {activePrepaidContent.approvalAmount || "-"}
                                </SummaryValueCell>
                              </tr>
                            </tbody>
                          </SummaryTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>예산 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>세부 사업</BudgetHeadCell>
                                <BudgetHeadCell>세부 항목</BudgetHeadCell>
                                <BudgetHeadCell>산출 내역</BudgetHeadCell>
                                <BudgetHeadCell>품의 금액</BudgetHeadCell>
                                <BudgetHeadCell>예산 잔액</BudgetHeadCell>
                                <BudgetHeadCell>사업 잔액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.budgetItems.map((item, index) => (
                                <tr key={item.id}>
                                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.detailBusiness || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.reason || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>{item.name || "-"}</BudgetBodyCell>
                                  <BudgetBodyCell>
                                    {activePrepaidContent.approvalAmount
                                      ? `${activePrepaidContent.approvalAmount}`
                                      : "-"}
                                  </BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                  <BudgetBodyCell>-</BudgetBodyCell>
                                </tr>
                              ))}
                              <tr>
                                <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {activePrepaidContent.approvalAmount
                                    ? `${activePrepaidContent.approvalAmount}`
                                    : "-"}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>품목 내역</SectionTitle>
                        <ResponsiveTableWrap>
                          <BudgetTable>
                            <thead>
                              <tr>
                                <BudgetHeadCell>순번</BudgetHeadCell>
                                <BudgetHeadCell>내용</BudgetHeadCell>
                                <BudgetHeadCell>규격</BudgetHeadCell>
                                <BudgetHeadCell>수량</BudgetHeadCell>
                                <BudgetHeadCell>예상 단가</BudgetHeadCell>
                                <BudgetHeadCell>예상 금액</BudgetHeadCell>
                              </tr>
                            </thead>
                            <tbody>
                              {activePrepaidContent.products.length > 0 ? (
                                activePrepaidContent.products.map((product, index) => (
                                  <tr key={product.id}>
                                    <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.description || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.specification || "-"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.quantity || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.unitPrice || "0"}</BudgetBodyCell>
                                    <BudgetBodyCell>{product.amount || "0"}</BudgetBodyCell>
                                  </tr>
                                ))
                              ) : (
                                <tr>
                                  <BudgetBodyCell colSpan={6}>-</BudgetBodyCell>
                                </tr>
                              )}
                              <tr>
                                <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                                <BudgetTotalValueCell>
                                  {prepaidQuantityTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                                <BudgetTotalValueCell>
                                  {prepaidAmountTotal.toLocaleString()}
                                </BudgetTotalValueCell>
                              </tr>
                            </tbody>
                          </BudgetTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>결재 & 협조</SectionTitle>
                        <ResponsiveTableWrap>
                          <ApprovalTable>
                            <tbody>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>결재</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.approvalEntries.map((entry, index) => (
                                  <Fragment key={`detail-approval-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                              <tr>
                                <ApprovalTypeCell rowSpan={2}>협조</ApprovalTypeCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                                <ApprovalHeadCell>직위</ApprovalHeadCell>
                                <ApprovalHeadCell>이름</ApprovalHeadCell>
                              </tr>
                              <tr>
                                {activePrepaidContent.cooperationEntries.map((entry, index) => (
                                  <Fragment key={`detail-cooperation-${index}`}>
                                    <ApprovalBodyCell>{entry.position || "-"}</ApprovalBodyCell>
                                    <ApprovalBodyCell>{entry.name || "-"}</ApprovalBodyCell>
                                  </Fragment>
                                ))}
                              </tr>
                            </tbody>
                          </ApprovalTable>
                        </ResponsiveTableWrap>
                      </Section>

                      <Section>
                        <SectionTitle>영수증</SectionTitle>
                        <AttachmentDownloadList
                          attachments={prepaidReceiptAttachments}
                          emptyText="첨부된 파일이 없습니다."
                        />
                      </Section>
                    </>
                  ) : (
                    <DetailTable>
                      <thead>
                        <tr>
                          <th>거래처</th>
                          <th>품목</th>
                          <th>개수</th>
                          <th>결제 사유</th>
                          <th>결제 금액</th>
                          <th>영수증</th>
                        </tr>
                      </thead>
                      <tbody>
                        {detailItems.map((item, index) => (
                          <tr key={`${item.id}-${index}`}>
                            <td>{item.vendorName ?? "-"}</td>
                            <td>{item.name}</td>
                            <td>{typeof item.quantity === "number" ? item.quantity : "-"}</td>
                            <td>{item.reason}</td>
                            <td>{formatAmount(item.price)}</td>
                            <td>
                              {item.receipt ? (
                                <InlineReceiptLink
                                  href={item.receipt.fileUrl ?? "#"}
                                  download={getReceiptName(item.receipt)}
                                >
                                  {getReceiptName(item.receipt)}
                                  <ReceiptIcon aria-hidden="true">
                                    <IconDownload size={12} stroke={2.25} />
                                  </ReceiptIcon>
                                </InlineReceiptLink>
                              ) : (
                                "-"
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </DetailTable>
                  )}
                </Section>
              )}

              <Section>
                <SectionTitle>현재 거래처별 잔액</SectionTitle>
                <VendorBalanceTable>
                  <tbody>
                    {vendorNames.map((vendorName) => {
                      const balance = vendorBalances.find((item) => item.vendorName === vendorName);

                      return (
                        <tr key={vendorName}>
                          <th scope="row">{vendorName}</th>
                          <td>{formatAmount(balance?.balance)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </VendorBalanceTable>
              </Section>

              <Section>
                <SectionTitle>신청 현황</SectionTitle>
                <StatusField $status={request.status}>{getStatusLabel(request.status)}</StatusField>
                {request.status === "REJECTED" ? (
                  <RejectReason>거절 사유: {request.note?.trim() || "-"}</RejectReason>
                ) : null}
              </Section>

              {canShowReportSection ? <PurchaseReportForm model={model} /> : null}

              {customReportFieldModal ? (
                <ModalOverlay role="presentation">
                  <ModalCard
                    role="dialog"
                    aria-modal="true"
                    aria-labelledby="report-custom-input-modal-title"
                  >
                    <ModalTitle id="report-custom-input-modal-title">
                      {customReportFieldModal.field === "vendor"
                        ? "거래처 직접 입력"
                        : "지급 구분 직접 입력"}
                    </ModalTitle>
                    <ModalInput
                      value={customReportFieldDraft}
                      onChange={(event) => setCustomReportFieldDraft(event.target.value)}
                      placeholder={
                        customReportFieldModal.field === "vendor" ? "거래처 입력" : "지급 구분 입력"
                      }
                      autoFocus
                    />
                    <ModalActionRow>
                      <ModalButton type="button" onClick={closeCustomReportFieldModal}>
                        취소
                      </ModalButton>
                      <ModalButton
                        type="button"
                        $variant="primary"
                        onClick={confirmCustomReportFieldModal}
                        disabled={customReportFieldDraft.trim().length === 0}
                      >
                        확인
                      </ModalButton>
                    </ModalActionRow>
                  </ModalCard>
                </ModalOverlay>
              ) : null}
            </ContentColumn>
          ) : null}
        </Content>
      </Stage>
    </Main>
  );
}

"use client";
import { Fragment } from "react";
import { IconX } from "@tabler/icons-react";
import { AttachmentEditorPanel } from "@fsd/shared/ui/attachment-field";
import { proposalReceiptImageAccept } from "../model/proposalReceiptFiles";
import type { useFinanceRequestCreateState } from "../model/useFinanceRequestCreateState";
import {
  Section,
  SectionTitle,
  RequiredMarker,
  ReceiptSectionDescription,
  ApprovalNumberRow,
  ApprovalNumberSelect,
  ResponsiveTableWrap,
  SummaryTable,
  SummaryLabelCell,
  SummaryValueCell,
  SummaryWideCell,
  SummaryTextarea,
  SummaryInput,
  SummarySelect,
  BudgetTable,
  BudgetHeadCell,
  BudgetBodyCell,
  BudgetTotalLabelCell,
  BudgetTotalValueCell,
  BudgetInlineInput,
  BudgetInlineSelect,
  ApprovalTable,
  ApprovalTypeCell,
  ApprovalHeadCell,
  ApprovalBodyCell,
  ApprovalEditableInput,
  AddItemButton,
  MiniDeleteButton,
} from "./FinanceRequestCreatePageStyles";
import {
  unitBusinessLabel,
  detailBusinessOptions,
  budgetItemReasonOptions,
  budgetItemNameOptions,
  paymentAccountOptions,
  customDetailBusinessOptionValue,
  autoResizeTextarea,
  formatCurrency,
  getPolicyProjectLabel,
  isPresetDetailBusiness,
  isPresetBudgetItemReason,
  isPresetPaymentAccount,
} from "../model/FinanceRequestCreatePageConfig";

export function PrepaidCreateFields({
  model,
}: {
  model: ReturnType<typeof useFinanceRequestCreateState>;
}) {
  const {
    items,
    prepaidSummary,
    setPrepaidSummary,
    prepaidSummaryRef,
    paymentAccount,
    setPaymentAccount,
    requestDepartmentId,
    setRequestDepartmentId,
    approvalDate,
    setApprovalDate,
    detailBusiness,
    approvalAmount,
    setApprovalAmount,
    prepaidProducts,
    receiptFiles,
    setReceiptFiles,
    approvalEntries,
    cooperationEntries,
    addReceiptFiles,
    departments,
    quantityTotal,
    amountTotal,
    approvalAmountValue,
    budgetBalanceTotal,
    businessBalanceTotal,
    updateItem,
    syncDetailBusiness,
    updatePrepaidProduct,
    updatePrepaidProductCalculated,
    updateApprovalEntry,
    openCustomFieldModal,
    addPrepaidProduct,
    removePrepaidProduct,
  } = model;
  return (
    <>
      <Section>
        <SectionTitle>결제 통장 유형</SectionTitle>
        <ApprovalNumberRow>
          <ApprovalNumberSelect
            value={paymentAccount}
            onChange={(event) => {
              if (event.target.value === customDetailBusinessOptionValue) {
                openCustomFieldModal("paymentAccount");
                return;
              }

              setPaymentAccount(event.target.value);
            }}
          >
            <option value="">결제 통장 선택</option>
            {paymentAccountOptions.map((option) => (
              <option key={option} value={option}>
                {option}
              </option>
            ))}
            {!isPresetPaymentAccount(paymentAccount) && paymentAccount ? (
              <option value={paymentAccount}>{paymentAccount}</option>
            ) : null}
            <option value={customDetailBusinessOptionValue}>직접 입력</option>
          </ApprovalNumberSelect>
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
                  <SummaryTextarea
                    ref={prepaidSummaryRef}
                    value={prepaidSummary}
                    onChange={(event) => {
                      setPrepaidSummary(event.target.value);
                      autoResizeTextarea(event.currentTarget);
                    }}
                    placeholder="품의 개요를 입력해 주세요."
                    required
                  />
                </SummaryWideCell>
              </tr>
              <tr>
                <SummaryLabelCell>정책 사업</SummaryLabelCell>
                <SummaryValueCell>{getPolicyProjectLabel(approvalDate)}</SummaryValueCell>
                <SummaryLabelCell>요구 부서</SummaryLabelCell>
                <SummaryValueCell>
                  <SummarySelect
                    value={requestDepartmentId}
                    onChange={(event) => setRequestDepartmentId(event.target.value)}
                  >
                    <option value="">부서 선택</option>
                    {departments.map((department) => (
                      <option key={department.id} value={department.id}>
                        {department.name ?? `부서 ${department.id}`}
                      </option>
                    ))}
                  </SummarySelect>
                </SummaryValueCell>
              </tr>
              <tr>
                <SummaryLabelCell>단위 사업</SummaryLabelCell>
                <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                <SummaryLabelCell>품의 일자</SummaryLabelCell>
                <SummaryValueCell>
                  <SummaryInput
                    type="date"
                    value={approvalDate}
                    onChange={(event) => setApprovalDate(event.target.value)}
                    required
                  />
                </SummaryValueCell>
              </tr>
              <tr>
                <SummaryLabelCell>세부 사업</SummaryLabelCell>
                <SummaryValueCell>
                  <SummarySelect
                    value={detailBusiness}
                    onChange={(event) => {
                      if (event.target.value === customDetailBusinessOptionValue) {
                        openCustomFieldModal("topDetailBusiness");
                        return;
                      }

                      syncDetailBusiness(event.target.value);
                    }}
                  >
                    <option value="">세부 사업 선택</option>
                    {detailBusinessOptions.map((option) => (
                      <option key={option} value={option}>
                        {option}
                      </option>
                    ))}
                    {!isPresetDetailBusiness(detailBusiness) && detailBusiness ? (
                      <option value={detailBusiness}>{detailBusiness}</option>
                    ) : null}
                    <option value={customDetailBusinessOptionValue}>직접 입력</option>
                  </SummarySelect>
                </SummaryValueCell>
                <SummaryLabelCell>품의 금액</SummaryLabelCell>
                <SummaryValueCell>
                  <SummaryInput
                    type="number"
                    min="0"
                    inputMode="numeric"
                    value={approvalAmount}
                    onChange={(event) => setApprovalAmount(event.target.value)}
                    placeholder="0"
                    required
                  />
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
                <BudgetHeadCell>
                  세부 항목<RequiredMarker aria-hidden="true">*</RequiredMarker>
                </BudgetHeadCell>
                <BudgetHeadCell>
                  산출 내역<RequiredMarker aria-hidden="true">*</RequiredMarker>
                </BudgetHeadCell>
                <BudgetHeadCell>품의 금액</BudgetHeadCell>
                <BudgetHeadCell>예산 잔액</BudgetHeadCell>
                <BudgetHeadCell>사업 잔액</BudgetHeadCell>
              </tr>
            </thead>
            <tbody>
              {items.map((item, index) => (
                <tr key={item.id}>
                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineSelect
                      value={detailBusiness}
                      onChange={(event) => {
                        if (event.target.value === customDetailBusinessOptionValue) {
                          openCustomFieldModal("topDetailBusiness");
                          return;
                        }

                        syncDetailBusiness(event.target.value);
                      }}
                    >
                      <option value="">세부 사업 선택</option>
                      {detailBusinessOptions.map((option) => (
                        <option key={`${item.id}-detail-business-${option}`} value={option}>
                          {option}
                        </option>
                      ))}
                      {!isPresetDetailBusiness(detailBusiness) && detailBusiness ? (
                        <option value={detailBusiness}>{detailBusiness}</option>
                      ) : null}
                      <option value={customDetailBusinessOptionValue}>직접 입력</option>
                    </BudgetInlineSelect>
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineSelect
                      value={item.reason}
                      onChange={(event) => {
                        if (event.target.value === customDetailBusinessOptionValue) {
                          openCustomFieldModal("budgetReason", item.id);
                          return;
                        }

                        const nextReason = event.target.value;
                        updateItem(item.id, {
                          reason: nextReason,
                        });
                      }}
                    >
                      <option value="">세부 항목 선택</option>
                      {budgetItemReasonOptions.map((option) => (
                        <option key={`${item.id}-reason-${option}`} value={option}>
                          {option}
                        </option>
                      ))}
                      {!isPresetBudgetItemReason(item.reason) && item.reason ? (
                        <option value={item.reason}>{item.reason}</option>
                      ) : null}
                      <option value={customDetailBusinessOptionValue}>직접 입력</option>
                    </BudgetInlineSelect>
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineSelect
                      value={item.name}
                      onChange={(event) => {
                        if (event.target.value === customDetailBusinessOptionValue) {
                          openCustomFieldModal("budgetName", item.id);
                          return;
                        }

                        updateItem(item.id, {
                          name: event.target.value,
                          quantity: "1",
                        });
                      }}
                      required={index === 0}
                    >
                      <option value="">산출 내역 선택</option>
                      {budgetItemNameOptions.map((option) => (
                        <option key={`${item.id}-name-${option}`} value={option}>
                          {option}
                        </option>
                      ))}
                      {item.name &&
                      !budgetItemNameOptions.some((option) => option === item.name) ? (
                        <option value={item.name}>{item.name}</option>
                      ) : null}
                      <option value={customDetailBusinessOptionValue}>직접 입력</option>
                    </BudgetInlineSelect>
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={approvalAmount}
                      onChange={(event) => setApprovalAmount(event.target.value)}
                      placeholder="0"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={item.budgetBalance}
                      onChange={(event) =>
                        updateItem(item.id, { budgetBalance: event.target.value })
                      }
                      placeholder="0"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={item.businessBalance}
                      onChange={(event) =>
                        updateItem(item.id, { businessBalance: event.target.value })
                      }
                      placeholder="0"
                    />
                  </BudgetBodyCell>
                </tr>
              ))}
              <tr>
                <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                <BudgetTotalValueCell>{formatCurrency(approvalAmountValue)}</BudgetTotalValueCell>
                <BudgetTotalValueCell>{formatCurrency(budgetBalanceTotal)}</BudgetTotalValueCell>
                <BudgetTotalValueCell>{formatCurrency(businessBalanceTotal)}</BudgetTotalValueCell>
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
                {prepaidProducts.length > 1 ? <BudgetHeadCell>삭제</BudgetHeadCell> : null}
              </tr>
            </thead>
            <tbody>
              {prepaidProducts.map((product, index) => (
                <tr key={product.id}>
                  <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      value={product.description}
                      onChange={(event) =>
                        updatePrepaidProduct(product.id, {
                          description: event.target.value,
                        })
                      }
                      placeholder="내용"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      value={product.specification}
                      onChange={(event) =>
                        updatePrepaidProduct(product.id, {
                          specification: event.target.value,
                        })
                      }
                      placeholder="규격"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={product.quantity}
                      onChange={(event) =>
                        updatePrepaidProductCalculated(product.id, "quantity", event.target.value)
                      }
                      placeholder="0"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput
                      type="number"
                      min="0"
                      inputMode="numeric"
                      value={product.unitPrice}
                      onChange={(event) =>
                        updatePrepaidProductCalculated(product.id, "unitPrice", event.target.value)
                      }
                      placeholder="0"
                    />
                  </BudgetBodyCell>
                  <BudgetBodyCell>
                    <BudgetInlineInput value={product.amount} readOnly placeholder="0" />
                  </BudgetBodyCell>
                  {prepaidProducts.length > 1 ? (
                    <BudgetBodyCell>
                      <MiniDeleteButton
                        type="button"
                        aria-label={`${index + 1}번 품목 삭제`}
                        onClick={() => removePrepaidProduct(product.id)}
                      >
                        <IconX aria-hidden="true" size={16} stroke={2.4} />
                      </MiniDeleteButton>
                    </BudgetBodyCell>
                  ) : null}
                </tr>
              ))}
              <tr>
                <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                <BudgetTotalValueCell>{quantityTotal.toLocaleString()}</BudgetTotalValueCell>
                <BudgetTotalValueCell>-</BudgetTotalValueCell>
                <BudgetTotalValueCell>{amountTotal.toLocaleString()}</BudgetTotalValueCell>
                {prepaidProducts.length > 1 ? <BudgetBodyCell>-</BudgetBodyCell> : null}
              </tr>
            </tbody>
          </BudgetTable>
        </ResponsiveTableWrap>
        <AddItemButton type="button" onClick={addPrepaidProduct}>
          품목 추가하기
        </AddItemButton>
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
                {approvalEntries.map((entry, index) => (
                  <Fragment key={`approval-${index}`}>
                    <ApprovalBodyCell>
                      <ApprovalEditableInput
                        value={entry.position}
                        onChange={(event) =>
                          updateApprovalEntry("approval", index, {
                            position: event.target.value,
                          })
                        }
                        placeholder="직위"
                      />
                    </ApprovalBodyCell>
                    <ApprovalBodyCell>
                      <ApprovalEditableInput
                        value={entry.name}
                        onChange={(event) =>
                          updateApprovalEntry("approval", index, {
                            name: event.target.value,
                          })
                        }
                        placeholder="이름"
                      />
                    </ApprovalBodyCell>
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
                {cooperationEntries.map((entry, index) => (
                  <Fragment key={`cooperation-${index}`}>
                    <ApprovalBodyCell>
                      <ApprovalEditableInput
                        value={entry.position}
                        onChange={(event) =>
                          updateApprovalEntry("cooperation", index, {
                            position: event.target.value,
                          })
                        }
                        placeholder="직위"
                      />
                    </ApprovalBodyCell>
                    <ApprovalBodyCell>
                      <ApprovalEditableInput
                        value={entry.name}
                        onChange={(event) =>
                          updateApprovalEntry("cooperation", index, {
                            name: event.target.value,
                          })
                        }
                        placeholder="이름"
                      />
                    </ApprovalBodyCell>
                  </Fragment>
                ))}
              </tr>
            </tbody>
          </ApprovalTable>
        </ResponsiveTableWrap>
      </Section>

      <Section>
        <SectionTitle>영수증</SectionTitle>
        <ReceiptSectionDescription>
          현재는 품의서 작성 단계이지만, 추후 구매 완료 보고를 통한 결의서 작성 시 사용할 영수증을
          미리 첨부해 둘 수 있습니다.
        </ReceiptSectionDescription>
        <AttachmentEditorPanel
          existingAttachments={[]}
          selectedFiles={receiptFiles}
          onSelectFiles={addReceiptFiles}
          onRemoveSelected={(file) =>
            setReceiptFiles((current) =>
              current.filter(
                (currentFile) =>
                  !(
                    currentFile.name === file.name && currentFile.lastModified === file.lastModified
                  ),
              ),
            )
          }
          selectLabel="영수증 첨부"
          emptyText="첨부된 영수증 이미지가 없습니다."
          accept={proposalReceiptImageAccept}
        />
      </Section>
    </>
  );
}

"use client";
import { Fragment } from "react";
import { IconX } from "@tabler/icons-react";
import { AttachmentEditorPanel, AttachmentDownloadList } from "@fsd/shared/ui/attachment-field";
import { proposalReceiptImageAccept } from "../model/proposalReceiptFiles";
import {
  unitBusinessLabel,
  detailBusinessOptions,
  budgetItemReasonOptions,
  budgetItemNameOptions,
  paymentAccountValueMap,
} from "../model/purchaseRequestDetail";
import type { useFinanceRequestDetailState } from "../model/useFinanceRequestDetailState";
import {
  Section,
  SectionTitle,
  RequiredMarker,
  ApprovalNumberRow,
  ApprovalNumberField,
  ResponsiveTableWrap,
  SummaryTable,
  SummaryLabelCell,
  SummaryValueCell,
  SummaryWideCell,
  SummaryReadOnlyBlock,
  SummaryTextareaInput,
  SummaryCellInput,
  SummaryCellSelect,
  BudgetTable,
  BudgetHeadCell,
  BudgetBodyCell,
  BudgetTotalLabelCell,
  BudgetTotalValueCell,
  BudgetInlineInput,
  BudgetInlineSelect,
  BudgetInlineValue,
  ApprovalTable,
  ApprovalTypeCell,
  ApprovalHeadCell,
  ApprovalBodyCell,
  ApprovalEditableInput,
  EditSelect,
  AddItemButton,
  MiniDeleteButton,
} from "./FinanceRequestDetailPageStyles";
import { autoResizeTextarea } from "../model/FinanceRequestDetailPageConfig";

export function PrepaidProposalSections({
  model,
}: {
  model: ReturnType<typeof useFinanceRequestDetailState>;
}) {
  const {
    isEditing,
    editPrepaidContent,
    editPrepaidDepartmentId,
    editReceiptFiles,
    setEditReceiptFiles,
    editSummaryTextareaRef,
    addEditReceiptFiles,
    prepaidReceiptAttachments,
    activePrepaidContent,
    departments,
    areRequiredFieldsLocked,
    prepaidQuantityTotal,
    prepaidAmountTotal,
    updateEditPrepaidContent,
    syncEditPrepaidDepartment,
    syncEditPrepaidDetailBusiness,
    updateEditPrepaidBudgetItem,
    updateEditPrepaidProduct,
    updateEditPrepaidProductCalculated,
    addEditPrepaidProduct,
    removeEditPrepaidProduct,
    updateEditApprovalEntry,
  } = model;
  return (
    <>
      {isEditing && editPrepaidContent ? (
        <>
          <Section>
            <SectionTitle>결제 통장 유형</SectionTitle>
            <ApprovalNumberRow>
              <EditSelect
                aria-label="결제 통장 유형"
                value={editPrepaidContent.paymentAccount}
                onChange={(event) =>
                  updateEditPrepaidContent({ paymentAccount: event.target.value })
                }
              >
                <option value="">결제 통장 유형 선택</option>
                {Object.keys(paymentAccountValueMap).map((account) => (
                  <option key={account} value={account}>
                    {account}
                  </option>
                ))}
                {editPrepaidContent.paymentAccount &&
                !Object.prototype.hasOwnProperty.call(
                  paymentAccountValueMap,
                  editPrepaidContent.paymentAccount,
                ) ? (
                  <option value={editPrepaidContent.paymentAccount}>
                    {editPrepaidContent.paymentAccount}
                  </option>
                ) : null}
              </EditSelect>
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
                      <SummaryTextareaInput
                        ref={editSummaryTextareaRef}
                        value={editPrepaidContent.summary}
                        onChange={(event) => {
                          updateEditPrepaidContent({ summary: event.target.value });
                          autoResizeTextarea(event.currentTarget);
                        }}
                      />
                    </SummaryWideCell>
                  </tr>
                  <tr>
                    <SummaryLabelCell>정책 사업</SummaryLabelCell>
                    <SummaryValueCell>{editPrepaidContent.policyProject || "-"}</SummaryValueCell>
                    <SummaryLabelCell>요구 부서</SummaryLabelCell>
                    <SummaryValueCell>
                      <SummaryCellSelect
                        value={editPrepaidDepartmentId}
                        onChange={(event) => syncEditPrepaidDepartment(event.target.value)}
                      >
                        <option value="">부서 선택</option>
                        {departments.map((department) => (
                          <option key={department.id} value={department.id}>
                            {department.name ?? `부서 ${department.id}`}
                          </option>
                        ))}
                      </SummaryCellSelect>
                    </SummaryValueCell>
                  </tr>
                  <tr>
                    <SummaryLabelCell>단위 사업</SummaryLabelCell>
                    <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                    <SummaryLabelCell>품의 일자</SummaryLabelCell>
                    <SummaryValueCell>
                      <SummaryCellInput
                        type="date"
                        value={editPrepaidContent.approvalDate}
                        onChange={(event) =>
                          updateEditPrepaidContent({
                            approvalDate: event.target.value,
                            policyProject: `${
                              event.target.value.slice(0, 4) || new Date().getFullYear()
                            }년 성인문해교육 지원사업`,
                          })
                        }
                      />
                    </SummaryValueCell>
                  </tr>
                  <tr>
                    <SummaryLabelCell>세부 사업</SummaryLabelCell>
                    <SummaryValueCell>
                      <SummaryCellSelect
                        value={editPrepaidContent.detailBusiness}
                        onChange={(event) => syncEditPrepaidDetailBusiness(event.target.value)}
                      >
                        <option value="">세부 사업 선택</option>
                        {detailBusinessOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                        {editPrepaidContent.detailBusiness &&
                        !detailBusinessOptions.some(
                          (option) => option === editPrepaidContent.detailBusiness,
                        ) ? (
                          <option value={editPrepaidContent.detailBusiness}>
                            {editPrepaidContent.detailBusiness}
                          </option>
                        ) : null}
                      </SummaryCellSelect>
                    </SummaryValueCell>
                    <SummaryLabelCell>품의 금액</SummaryLabelCell>
                    <SummaryValueCell>
                      <SummaryCellInput
                        type="number"
                        min="0"
                        inputMode="numeric"
                        value={editPrepaidContent.approvalAmount}
                        onChange={(event) =>
                          updateEditPrepaidContent({
                            approvalAmount: event.target.value,
                          })
                        }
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
                  {editPrepaidContent.budgetItems.map((item, index) => (
                    <tr key={item.id}>
                      <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                      <BudgetBodyCell>
                        <BudgetInlineSelect
                          value={editPrepaidContent.detailBusiness}
                          onChange={(event) => syncEditPrepaidDetailBusiness(event.target.value)}
                        >
                          <option value="">세부 사업 선택</option>
                          {detailBusinessOptions.map((option) => (
                            <option key={`${item.id}-detail-business-${option}`} value={option}>
                              {option}
                            </option>
                          ))}
                          {editPrepaidContent.detailBusiness &&
                          !detailBusinessOptions.some(
                            (option) => option === editPrepaidContent.detailBusiness,
                          ) ? (
                            <option value={editPrepaidContent.detailBusiness}>
                              {editPrepaidContent.detailBusiness}
                            </option>
                          ) : null}
                        </BudgetInlineSelect>
                      </BudgetBodyCell>
                      <BudgetBodyCell>
                        {areRequiredFieldsLocked ? (
                          <BudgetInlineValue>{item.reason || "-"}</BudgetInlineValue>
                        ) : (
                          <BudgetInlineSelect
                            value={item.reason}
                            onChange={(event) =>
                              updateEditPrepaidBudgetItem(item.id, {
                                reason: event.target.value,
                              })
                            }
                          >
                            <option value="">세부 항목 선택</option>
                            {budgetItemReasonOptions.map((option) => (
                              <option key={`${item.id}-${option}`} value={option}>
                                {option}
                              </option>
                            ))}
                            {item.reason &&
                            !budgetItemReasonOptions.some((option) => option === item.reason) ? (
                              <option value={item.reason}>{item.reason}</option>
                            ) : null}
                          </BudgetInlineSelect>
                        )}
                      </BudgetBodyCell>
                      <BudgetBodyCell>
                        {areRequiredFieldsLocked ? (
                          <BudgetInlineValue>{item.name || "-"}</BudgetInlineValue>
                        ) : (
                          <BudgetInlineSelect
                            value={item.name}
                            onChange={(event) =>
                              updateEditPrepaidBudgetItem(item.id, {
                                name: event.target.value,
                              })
                            }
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
                          </BudgetInlineSelect>
                        )}
                      </BudgetBodyCell>
                      <BudgetBodyCell>
                        <BudgetInlineInput
                          type="number"
                          min="0"
                          inputMode="numeric"
                          value={editPrepaidContent.approvalAmount}
                          onChange={(event) =>
                            updateEditPrepaidContent({
                              approvalAmount: event.target.value,
                            })
                          }
                        />
                      </BudgetBodyCell>
                      <BudgetBodyCell>-</BudgetBodyCell>
                      <BudgetBodyCell>-</BudgetBodyCell>
                    </tr>
                  ))}
                  <tr>
                    <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                    <BudgetTotalValueCell>
                      {editPrepaidContent.approvalAmount || "-"}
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
                    {editPrepaidContent.products.length > 1 ? (
                      <BudgetHeadCell>삭제</BudgetHeadCell>
                    ) : null}
                  </tr>
                </thead>
                <tbody>
                  {editPrepaidContent.products.map((product, index) => (
                    <tr key={product.id}>
                      <BudgetBodyCell>{index + 1}</BudgetBodyCell>
                      <BudgetBodyCell>
                        <BudgetInlineInput
                          value={product.description}
                          onChange={(event) =>
                            updateEditPrepaidProduct(product.id, {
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
                            updateEditPrepaidProduct(product.id, {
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
                            updateEditPrepaidProductCalculated(
                              product.id,
                              "quantity",
                              event.target.value,
                            )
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
                            updateEditPrepaidProductCalculated(
                              product.id,
                              "unitPrice",
                              event.target.value,
                            )
                          }
                          placeholder="0"
                        />
                      </BudgetBodyCell>
                      <BudgetBodyCell>
                        <BudgetInlineInput value={product.amount} readOnly />
                      </BudgetBodyCell>
                      {editPrepaidContent.products.length > 1 ? (
                        <BudgetBodyCell>
                          <MiniDeleteButton
                            type="button"
                            aria-label={`${index + 1}번 품목 삭제`}
                            onClick={() => removeEditPrepaidProduct(product.id)}
                          >
                            <IconX aria-hidden="true" size={16} stroke={2.4} />
                          </MiniDeleteButton>
                        </BudgetBodyCell>
                      ) : null}
                    </tr>
                  ))}
                  <tr>
                    <BudgetTotalLabelCell colSpan={3}>합계</BudgetTotalLabelCell>
                    <BudgetTotalValueCell>
                      {prepaidQuantityTotal.toLocaleString()}
                    </BudgetTotalValueCell>
                    <BudgetTotalValueCell>-</BudgetTotalValueCell>
                    <BudgetTotalValueCell>
                      {prepaidAmountTotal.toLocaleString()}
                    </BudgetTotalValueCell>
                    {editPrepaidContent.products.length > 1 ? (
                      <BudgetBodyCell>-</BudgetBodyCell>
                    ) : null}
                  </tr>
                </tbody>
              </BudgetTable>
            </ResponsiveTableWrap>
            <AddItemButton type="button" onClick={addEditPrepaidProduct}>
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
                    {editPrepaidContent.approvalEntries.map((entry, index) => (
                      <Fragment key={`edit-approval-${index}`}>
                        <ApprovalBodyCell>
                          <ApprovalEditableInput
                            value={entry.position}
                            onChange={(event) =>
                              updateEditApprovalEntry("approval", index, {
                                position: event.target.value,
                              })
                            }
                          />
                        </ApprovalBodyCell>
                        <ApprovalBodyCell>
                          <ApprovalEditableInput
                            value={entry.name}
                            onChange={(event) =>
                              updateEditApprovalEntry("approval", index, {
                                name: event.target.value,
                              })
                            }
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
                    {editPrepaidContent.cooperationEntries.map((entry, index) => (
                      <Fragment key={`edit-cooperation-${index}`}>
                        <ApprovalBodyCell>
                          <ApprovalEditableInput
                            value={entry.position}
                            onChange={(event) =>
                              updateEditApprovalEntry("cooperation", index, {
                                position: event.target.value,
                              })
                            }
                          />
                        </ApprovalBodyCell>
                        <ApprovalBodyCell>
                          <ApprovalEditableInput
                            value={entry.name}
                            onChange={(event) =>
                              updateEditApprovalEntry("cooperation", index, {
                                name: event.target.value,
                              })
                            }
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
            <AttachmentEditorPanel
              existingAttachments={editReceiptFiles.length > 0 ? [] : prepaidReceiptAttachments}
              selectedFiles={editReceiptFiles}
              onSelectFiles={addEditReceiptFiles}
              onRemoveSelected={(file) =>
                setEditReceiptFiles((current) =>
                  current.filter(
                    (currentFile) =>
                      !(
                        currentFile.name === file.name &&
                        currentFile.lastModified === file.lastModified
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
                    <SummaryValueCell>{activePrepaidContent.policyProject || "-"}</SummaryValueCell>
                    <SummaryLabelCell>요구 부서</SummaryLabelCell>
                    <SummaryValueCell>
                      {activePrepaidContent.requestDepartmentName || "-"}
                    </SummaryValueCell>
                  </tr>
                  <tr>
                    <SummaryLabelCell>단위 사업</SummaryLabelCell>
                    <SummaryValueCell>{unitBusinessLabel}</SummaryValueCell>
                    <SummaryLabelCell>품의 일자</SummaryLabelCell>
                    <SummaryValueCell>{activePrepaidContent.approvalDate || "-"}</SummaryValueCell>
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
                      <BudgetBodyCell>{activePrepaidContent.approvalAmount || "-"}</BudgetBodyCell>
                      <BudgetBodyCell>-</BudgetBodyCell>
                      <BudgetBodyCell>-</BudgetBodyCell>
                    </tr>
                  ))}
                  <tr>
                    <BudgetTotalLabelCell colSpan={4}>합계</BudgetTotalLabelCell>
                    <BudgetTotalValueCell>
                      {activePrepaidContent.approvalAmount || "-"}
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
      ) : null}
    </>
  );
}

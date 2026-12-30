"use client";
import { StaffSidebar } from "@fsd/widgets/navigation/staff-sidebar";
import { canAccessAdmin } from "@fsd/entities/organization/user";
import { initialItem } from "../model/FinanceRequestCreatePageConfig";
import { useFinanceRequestCreateState } from "../model/useFinanceRequestCreateState";
import type { FinanceRequestCreatePageProps } from "../model/FinanceRequestCreatePageConfig";
import {
  Main,
  Stage,
  Content,
  HeaderRow,
  Title,
  SubmitButton,
  Form,
  Section,
  Label,
  SectionTitle,
  RequiredMarker,
  RequiredFieldGuide,
  Input,
  InfoRow,
  FieldLabel,
  InlineInput,
  InlineSelect,
  PaymentTypeGroup,
  PaymentTypeOption,
  VendorBalanceTable,
  ItemList,
  ItemBlock,
  ItemFieldRow,
  ItemLabel,
  ItemInput,
  AddItemButton,
  ItemActionRow,
  DeleteItemButton,
  ModalOverlay,
  ModalCard,
  ModalTitle,
  ModalInput,
  ModalActionRow,
  ModalButton,
} from "./FinanceRequestCreatePageStyles";
import { PrepaidCreateFields } from "./PrepaidCreateFields";

export function FinanceRequestCreatePage({ user, authStatus }: FinanceRequestCreatePageProps) {
  const model = useFinanceRequestCreateState({ user, authStatus });
  const {
    title,
    setTitle,
    affiliationValue,
    setAffiliationValue,
    paymentType,
    setPaymentType,
    items,
    setItems,
    customFieldModal,
    customFieldDraft,
    setCustomFieldDraft,
    affiliationOptions,
    vendorBalances,
    mutation,
    canSubmit,
    applicantName,
    updateItem,
    addItem,
    removeItem,
    closeCustomFieldModal,
    confirmCustomFieldModal,
    handleSubmit,
  } = model;
  return (
    <Main>
      <Stage>
        <StaffSidebar hasAdminAccess={canAccessAdmin(authStatus, user?.role)} />

        <Content>
          <HeaderRow>
            <Title>결제 신청서 작성하기</Title>
            <SubmitButton type="submit" form="finance-request-form" disabled={!canSubmit}>
              {mutation.isPending ? "제출 중" : "결제 신청서 제출하기"}
            </SubmitButton>
          </HeaderRow>

          <Form id="finance-request-form" noValidate onSubmit={handleSubmit}>
            <RequiredFieldGuide>
              *로 표시된 항목은 필수이며, 관리자 승인 후 수정할 수 없습니다.
            </RequiredFieldGuide>

            <Section>
              <Label htmlFor="title">
                제목<RequiredMarker aria-hidden="true">*</RequiredMarker>
              </Label>
              <Input
                id="title"
                name="title"
                placeholder="제목"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                required
              />
            </Section>

            <Section>
              <SectionTitle>신청자 정보</SectionTitle>
              <InfoRow>
                <FieldLabel htmlFor="affiliation">
                  분반<RequiredMarker aria-hidden="true">*</RequiredMarker>
                </FieldLabel>
                <InlineSelect
                  id="affiliation"
                  name="affiliation"
                  value={affiliationValue}
                  onChange={(event) => setAffiliationValue(event.target.value)}
                  required
                >
                  <option value="">분반 선택</option>
                  {affiliationOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </InlineSelect>
                <FieldLabel htmlFor="applicant">신청자</FieldLabel>
                <InlineInput id="applicant" name="applicant" value={applicantName} readOnly />
              </InfoRow>
            </Section>

            <Section>
              <SectionTitle>
                결제 유형<RequiredMarker aria-hidden="true">*</RequiredMarker>
              </SectionTitle>
              <PaymentTypeGroup>
                <PaymentTypeOption>
                  <input
                    type="checkbox"
                    name="paymentType"
                    value="PREPAID"
                    checked={paymentType === "PREPAID"}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setPaymentType("PREPAID");
                        setItems((current) => {
                          const firstItem = current[0] ?? initialItem;
                          return [{ ...firstItem, quantity: "1" }];
                        });
                      }
                    }}
                  />
                  <span>선금 결제</span>
                </PaymentTypeOption>
                <PaymentTypeOption>
                  <input
                    type="checkbox"
                    name="paymentType"
                    value="ACTUAL"
                    checked={paymentType === "ACTUAL"}
                    onChange={(event) => {
                      if (event.target.checked) {
                        setPaymentType("ACTUAL");
                      }
                    }}
                  />
                  <span>실 결제</span>
                </PaymentTypeOption>
              </PaymentTypeGroup>
            </Section>

            <Section>
              <SectionTitle>현재 거래처별 잔액</SectionTitle>
              <VendorBalanceTable>
                <tbody>
                  {vendorBalances.map((vendor) => (
                    <tr key={vendor.name}>
                      <th scope="row">{vendor.name}</th>
                      <td>
                        {typeof vendor.balance === "number"
                          ? `${vendor.balance.toLocaleString()}원`
                          : "-"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </VendorBalanceTable>
            </Section>

            {paymentType === "PREPAID" ? (
              <PrepaidCreateFields model={model} />
            ) : (
              <Section>
                <SectionTitle>
                  상세 품목<RequiredMarker aria-hidden="true">*</RequiredMarker>
                </SectionTitle>
                <ItemList>
                  {items.map((item, index) => (
                    <ItemBlock key={item.id}>
                      <ItemFieldRow>
                        <ItemLabel htmlFor={`itemName-${item.id}`}>
                          {items.length > 1 ? `품목 ${index + 1}` : "품목"}
                          <RequiredMarker aria-hidden="true">*</RequiredMarker>
                        </ItemLabel>
                        <ItemInput
                          id={`itemName-${item.id}`}
                          name={`itemName-${item.id}`}
                          placeholder="품목"
                          value={item.name}
                          onChange={(event) => updateItem(item.id, { name: event.target.value })}
                          required={index === 0}
                        />
                      </ItemFieldRow>
                      <ItemFieldRow>
                        <ItemLabel htmlFor={`quantity-${item.id}`}>
                          개수<RequiredMarker aria-hidden="true">*</RequiredMarker>
                        </ItemLabel>
                        <ItemInput
                          id={`quantity-${item.id}`}
                          name={`quantity-${item.id}`}
                          type="number"
                          min="1"
                          step="1"
                          inputMode="numeric"
                          placeholder="1"
                          value={item.quantity}
                          onChange={(event) =>
                            updateItem(item.id, { quantity: event.target.value })
                          }
                        />
                      </ItemFieldRow>
                      <ItemFieldRow>
                        <ItemLabel htmlFor={`paymentReason-${item.id}`}>결제 사유</ItemLabel>
                        <ItemInput
                          id={`paymentReason-${item.id}`}
                          name={`paymentReason-${item.id}`}
                          placeholder="결제 사유"
                          value={item.reason}
                          onChange={(event) => updateItem(item.id, { reason: event.target.value })}
                        />
                      </ItemFieldRow>
                      {items.length > 1 ? (
                        <ItemActionRow>
                          <DeleteItemButton type="button" onClick={() => removeItem(item.id)}>
                            품목 삭제
                          </DeleteItemButton>
                        </ItemActionRow>
                      ) : null}
                    </ItemBlock>
                  ))}
                </ItemList>

                <AddItemButton type="button" onClick={addItem}>
                  품목 추가하기
                </AddItemButton>
              </Section>
            )}
          </Form>
        </Content>
      </Stage>
      {customFieldModal ? (
        <ModalOverlay role="presentation">
          <ModalCard role="dialog" aria-modal="true" aria-labelledby="custom-input-modal-title">
            <ModalTitle id="custom-input-modal-title">
              {customFieldModal.field === "topDetailBusiness"
                ? "세부 사업 직접 입력"
                : customFieldModal.field === "budgetReason"
                  ? "세부 항목 직접 입력"
                  : customFieldModal.field === "paymentAccount"
                    ? "결제 통장 직접 입력"
                    : "산출 내역 직접 입력"}
            </ModalTitle>
            <ModalInput
              value={customFieldDraft}
              onChange={(event) => setCustomFieldDraft(event.target.value)}
              placeholder={
                customFieldModal.field === "topDetailBusiness"
                  ? "세부 사업 입력"
                  : customFieldModal.field === "budgetReason"
                    ? "세부 항목 입력"
                    : customFieldModal.field === "paymentAccount"
                      ? "결제 통장 입력"
                      : "산출 내역 입력"
              }
              autoFocus
            />
            <ModalActionRow>
              <ModalButton type="button" onClick={closeCustomFieldModal}>
                취소
              </ModalButton>
              <ModalButton
                type="button"
                $variant="primary"
                onClick={confirmCustomFieldModal}
                disabled={customFieldDraft.trim().length === 0}
              >
                확인
              </ModalButton>
            </ModalActionRow>
          </ModalCard>
        </ModalOverlay>
      ) : null}
    </Main>
  );
}

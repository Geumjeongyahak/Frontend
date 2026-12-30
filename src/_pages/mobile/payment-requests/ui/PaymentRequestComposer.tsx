import type { usePaymentRequests } from "../model/usePaymentRequests";
import {
  ComposerPanel,
  PanelTitle,
  PanelNote,
  Form,
  FieldGroup,
  FieldLabel,
  TextInput,
  Select,
  ReadOnlyInput,
  TwoColumn,
  VendorGrid,
  VendorCard,
  ItemStack,
  ItemCard,
  ItemCardHeader,
  SecondaryButton,
  PrimaryButton,
  InlineMutedButton,
} from "./paymentRequests.styles";

export function PaymentRequestComposer({
  model,
}: {
  model: ReturnType<typeof usePaymentRequests>;
}) {
  const {
    title,
    setTitle,
    affiliationValue,
    setAffiliationValue,
    items,
    affiliationOptions,
    vendorBalances,
    applicantName,
    updateItem,
    removeItem,
    addItem,
    handleSubmit,
    canSubmit,
    createMutation,
  } = model;
  return (
    <ComposerPanel>
      <PanelTitle>새 결제 신청서</PanelTitle>
      <PanelNote>선금 결제 요청은 PC에서만 가능합니다.</PanelNote>
      <Form onSubmit={handleSubmit}>
        <FieldGroup>
          <FieldLabel htmlFor="mobile-payment-title">제목</FieldLabel>
          <TextInput
            id="mobile-payment-title"
            placeholder="예: 7월 학급 교구 구매"
            value={title}
            onChange={(event) => setTitle(event.target.value)}
          />
        </FieldGroup>

        <TwoColumn>
          <FieldGroup>
            <FieldLabel htmlFor="mobile-payment-classroom">소속</FieldLabel>
            <Select
              id="mobile-payment-classroom"
              value={affiliationValue}
              onChange={(event) => setAffiliationValue(event.target.value)}
            >
              <option value="">반을 선택해 주세요</option>
              {affiliationOptions.map((option) => (
                <option key={option.value} value={option.value}>
                  {option.label}
                </option>
              ))}
            </Select>
          </FieldGroup>

          <FieldGroup>
            <FieldLabel htmlFor="mobile-payment-applicant">신청자</FieldLabel>
            <ReadOnlyInput id="mobile-payment-applicant" value={applicantName} readOnly />
          </FieldGroup>
        </TwoColumn>

        <FieldGroup>
          <FieldLabel htmlFor="mobile-payment-type">결제 유형</FieldLabel>
          <ReadOnlyInput id="mobile-payment-type" value="실 결제" readOnly />
        </FieldGroup>

        <FieldGroup>
          <FieldLabel>거래처 잔액</FieldLabel>
          <VendorGrid>
            {vendorBalances.map((vendor) => (
              <VendorCard key={vendor.name}>
                <span>{vendor.name}</span>
                <strong>
                  {typeof vendor.balance === "number"
                    ? `${vendor.balance.toLocaleString()}원`
                    : "-"}
                </strong>
              </VendorCard>
            ))}
          </VendorGrid>
        </FieldGroup>

        <FieldGroup>
          <FieldLabel>품목</FieldLabel>
          <ItemStack>
            {items.map((item, index) => (
              <ItemCard key={item.id}>
                <ItemCardHeader>
                  <strong>{items.length > 1 ? `품목 ${index + 1}` : "품목"}</strong>
                  {items.length > 1 ? (
                    <InlineMutedButton type="button" onClick={() => removeItem(item.id)}>
                      삭제
                    </InlineMutedButton>
                  ) : null}
                </ItemCardHeader>

                <FieldGroup>
                  <FieldLabel htmlFor={`payment-item-name-${item.id}`}>품목명</FieldLabel>
                  <TextInput
                    id={`payment-item-name-${item.id}`}
                    placeholder="예: 공책"
                    value={item.name}
                    onChange={(event) => updateItem(item.id, { name: event.target.value })}
                  />
                </FieldGroup>

                <TwoColumn>
                  <FieldGroup>
                    <FieldLabel htmlFor={`payment-item-quantity-${item.id}`}>수량</FieldLabel>
                    <TextInput
                      id={`payment-item-quantity-${item.id}`}
                      type="number"
                      min="1"
                      step="1"
                      inputMode="numeric"
                      value={item.quantity}
                      onChange={(event) => updateItem(item.id, { quantity: event.target.value })}
                    />
                  </FieldGroup>
                  <FieldGroup>
                    <FieldLabel htmlFor={`payment-item-reason-${item.id}`}>사유</FieldLabel>
                    <TextInput
                      id={`payment-item-reason-${item.id}`}
                      placeholder="선택 입력"
                      value={item.reason}
                      onChange={(event) => updateItem(item.id, { reason: event.target.value })}
                    />
                  </FieldGroup>
                </TwoColumn>
              </ItemCard>
            ))}
          </ItemStack>

          <SecondaryButton type="button" onClick={addItem}>
            품목 추가하기
          </SecondaryButton>
        </FieldGroup>

        <PrimaryButton type="submit" disabled={!canSubmit}>
          {createMutation.isPending ? "제출 중..." : "결제 신청서 제출"}
        </PrimaryButton>
      </Form>
    </ComposerPanel>
  );
}

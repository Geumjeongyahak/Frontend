"use client";
import { IconDownload, IconFilePlus } from "@tabler/icons-react";
import { paymentMethodOptions, reportCustomOptionValue } from "../model/purchaseRequestDetail";
import type { useFinanceRequestDetailState } from "../model/useFinanceRequestDetailState";
import {
  SectionTitle,
  DetailSectionHeader,
  ReportEditTextButton,
  ResponsiveTableWrap,
  ReceiptIcon,
  InlineReceiptLink,
  ReportForm,
  ReportTable,
  ReportHeadCell,
  ReportBodyCell,
  ReportInput,
  ReportInlineText,
  ReportActionRow,
  ReportSelect,
  UploadControl,
  UploadInput,
  UploadBox,
  ReportSubmitButton,
  CancelEditButton,
} from "./FinanceRequestDetailPageStyles";

export function PurchaseReportForm({
  model,
}: {
  model: ReturnType<typeof useFinanceRequestDetailState>;
}) {
  const {
    isReportEditing,
    request,
    requestPaymentType,
    activeReportItems,
    displayedReportItems,
    canEditPurchaseReport,
    isPrepaidReportReadOnly,
    reportMutation,
    vendorOptions,
    canSubmitReport,
    updateReportItem,
    handleReceiptChange,
    openCustomReportFieldModal,
    startReportEditing,
    cancelReportEditing,
    handleReportSubmit,
  } = model;
  return (
    <ReportForm onSubmit={handleReportSubmit}>
      {requestPaymentType === "PREPAID" ? (
        <DetailSectionHeader>
          <SectionTitle>{isReportEditing ? "구매 완료 보고 수정" : "구매 완료 보고"}</SectionTitle>
          {canEditPurchaseReport && request?.status !== "CONFIRMED" && !isReportEditing ? (
            <ReportEditTextButton type="button" onClick={startReportEditing}>
              수정
            </ReportEditTextButton>
          ) : null}
        </DetailSectionHeader>
      ) : (
        <SectionTitle>{isReportEditing ? "구매 완료 보고 수정" : "구매 완료 보고"}</SectionTitle>
      )}
      <ResponsiveTableWrap>
        <ReportTable>
          <thead>
            <tr>
              <ReportHeadCell>품목</ReportHeadCell>
              <ReportHeadCell>거래처</ReportHeadCell>
              <ReportHeadCell>결제 금액</ReportHeadCell>
              {requestPaymentType === "PREPAID" ? <ReportHeadCell>지급 구분</ReportHeadCell> : null}
              <ReportHeadCell>영수증</ReportHeadCell>
            </tr>
          </thead>
          <tbody>
            {displayedReportItems.map((item, index) => (
              <tr key={item.itemId}>
                <ReportBodyCell>
                  <ReportInlineText id={`reportName-${item.itemId}`}>
                    {item.name || (activeReportItems.length > 1 ? `품목 ${index + 1}` : "품목")}
                  </ReportInlineText>
                </ReportBodyCell>
                <ReportBodyCell>
                  {isPrepaidReportReadOnly ? (
                    <ReportInlineText>{item.vendorName || "-"}</ReportInlineText>
                  ) : (
                    <ReportSelect
                      id={`vendor-${item.itemId}`}
                      value={
                        item.vendorId && item.vendorId !== reportCustomOptionValue
                          ? item.vendorId
                          : item.vendorName.trim().length > 0
                            ? reportCustomOptionValue
                            : ""
                      }
                      onChange={(event) => {
                        if (event.target.value === reportCustomOptionValue) {
                          openCustomReportFieldModal("vendor", item.itemId);
                          return;
                        }

                        const vendor = vendorOptions.find(
                          (option) => String(option.id) === event.target.value,
                        );

                        updateReportItem(item.itemId, {
                          vendorId: event.target.value,
                          vendorName: vendor?.name ?? "",
                        });
                      }}
                    >
                      <option value="">거래처 선택</option>
                      {vendorOptions.map((vendor) => (
                        <option key={vendor.id} value={vendor.id}>
                          {vendor.name}
                        </option>
                      ))}
                      <option value={reportCustomOptionValue}>직접 입력</option>
                    </ReportSelect>
                  )}
                </ReportBodyCell>
                <ReportBodyCell>
                  {isPrepaidReportReadOnly ? (
                    <ReportInlineText>
                      {item.price.trim().length > 0
                        ? `${Number(item.price).toLocaleString()}원`
                        : "-"}
                    </ReportInlineText>
                  ) : (
                    <ReportInput
                      id={`price-${item.itemId}`}
                      type="number"
                      min="1"
                      inputMode="numeric"
                      placeholder="0"
                      value={item.price}
                      onChange={(event) =>
                        updateReportItem(item.itemId, { price: event.target.value })
                      }
                    />
                  )}
                </ReportBodyCell>
                {requestPaymentType === "PREPAID" ? (
                  <ReportBodyCell>
                    {isPrepaidReportReadOnly ? (
                      <ReportInlineText>{item.paymentMethod || "-"}</ReportInlineText>
                    ) : (
                      <ReportSelect
                        value={
                          item.paymentMethod &&
                          !paymentMethodOptions.includes(
                            item.paymentMethod as (typeof paymentMethodOptions)[number],
                          )
                            ? reportCustomOptionValue
                            : item.paymentMethod
                        }
                        onChange={(event) => {
                          if (event.target.value === reportCustomOptionValue) {
                            openCustomReportFieldModal("paymentMethod", item.itemId);
                            return;
                          }

                          updateReportItem(item.itemId, {
                            paymentMethod: event.target.value,
                          });
                        }}
                      >
                        <option value="">지급 구분 선택</option>
                        {paymentMethodOptions.map((option) => (
                          <option key={option} value={option}>
                            {option}
                          </option>
                        ))}
                      </ReportSelect>
                    )}
                  </ReportBodyCell>
                ) : null}
                <ReportBodyCell>
                  {isPrepaidReportReadOnly ? (
                    item.receiptFileUrl || item.receiptPreviewUrl ? (
                      <InlineReceiptLink
                        href={item.receiptFileUrl ?? item.receiptPreviewUrl ?? "#"}
                        download={item.receiptFileName || "영수증"}
                      >
                        {item.receiptFileName || "영수증"}
                        <ReceiptIcon aria-hidden="true">
                          <IconDownload size={12} stroke={2.25} />
                        </ReceiptIcon>
                      </InlineReceiptLink>
                    ) : (
                      <ReportInlineText>{item.receiptFileName || "-"}</ReportInlineText>
                    )
                  ) : (
                    <UploadControl>
                      <UploadInput
                        id={`receipt-${item.itemId}`}
                        type="file"
                        onChange={(event) => handleReceiptChange(item.itemId, event)}
                      />
                      <UploadBox htmlFor={`receipt-${item.itemId}`}>
                        <IconFilePlus size={20} stroke={1.8} aria-hidden="true" />
                        <span>{item.receiptFileName || "파일 추가하기"}</span>
                      </UploadBox>
                    </UploadControl>
                  )}
                </ReportBodyCell>
              </tr>
            ))}
          </tbody>
        </ReportTable>
      </ResponsiveTableWrap>
      {!isPrepaidReportReadOnly ? (
        <ReportActionRow>
          <ReportSubmitButton type="submit" disabled={!canSubmitReport}>
            {reportMutation.isPending
              ? isReportEditing
                ? "수정 중"
                : "보고 중"
              : isReportEditing
                ? "수정 완료"
                : "구매 완료 보고하기"}
          </ReportSubmitButton>
          {isReportEditing ? (
            <CancelEditButton
              type="button"
              disabled={reportMutation.isPending}
              onClick={cancelReportEditing}
            >
              취소
            </CancelEditButton>
          ) : null}
        </ReportActionRow>
      ) : null}
    </ReportForm>
  );
}

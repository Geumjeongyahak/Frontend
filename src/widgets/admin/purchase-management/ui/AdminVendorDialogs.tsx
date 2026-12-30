"use client";

import type { Dispatch, SetStateAction } from "react";
import type { VendorResponseDto } from "@fsd/entities/vendor";
import {
  ButtonRow,
  DataState,
  FormGrid,
  Label,
  SectionTitle,
  SmallButton,
  TextInput,
} from "@fsd/shared/ui/admin-controls";
import { formatCurrency } from "../model/purchaseFormat";
import {
  ModalBackdrop,
  VendorBalanceDialog,
  ModalHeader,
  VendorBalanceTable,
  ModalDialog,
  PurchaseActionButton,
} from "./AdminPurchasesStyles";

type VendorForm = { name: string; description: string };
type Props = {
  isBalanceOpen: boolean;
  setIsBalanceOpen: Dispatch<SetStateAction<boolean>>;
  isCreateOpen: boolean;
  setIsCreateOpen: Dispatch<SetStateAction<boolean>>;
  vendorsQuery: { data?: VendorResponseDto[]; isLoading: boolean; isError: boolean };
  createVendorMutation: { isPending: boolean };
  vendorForm: VendorForm;
  setVendorForm: Dispatch<SetStateAction<VendorForm>>;
  closeCreate: () => void;
  submitVendorForm: () => Promise<void>;
};

export function AdminVendorDialogs({
  isBalanceOpen,
  setIsBalanceOpen,
  isCreateOpen,
  setIsCreateOpen,
  vendorsQuery,
  createVendorMutation,
  vendorForm,
  setVendorForm,
  closeCreate,
  submitVendorForm,
}: Props) {
  return (
    <>
      {isBalanceOpen ? (
        <ModalBackdrop onMouseDown={() => setIsBalanceOpen(false)}>
          <VendorBalanceDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="vendor-balance-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="vendor-balance-modal-title">현재 거래처별 잔액</SectionTitle>
              <ButtonRow>
                <SmallButton type="button" onClick={() => setIsCreateOpen(true)}>
                  거래처 추가
                </SmallButton>
                <SmallButton type="button" onClick={() => setIsBalanceOpen(false)}>
                  닫기
                </SmallButton>
              </ButtonRow>
            </ModalHeader>
            <DataState
              isLoading={vendorsQuery.isLoading}
              isError={vendorsQuery.isError}
              isEmpty={!vendorsQuery.data?.length}
              loadingLabel="거래처 잔액 불러오는 중"
              errorLabel="거래처 잔액을 불러오지 못했습니다."
              emptyLabel="거래처 정보가 없습니다."
              compact
            >
              <VendorBalanceTable>
                <tbody>
                  {vendorsQuery.data?.map((vendor) => (
                    <tr key={vendor.id ?? vendor.name}>
                      <th scope="row">{vendor.name ?? "-"}</th>
                      <td>{formatCurrency(vendor.balance)}</td>
                    </tr>
                  ))}
                </tbody>
              </VendorBalanceTable>
            </DataState>
          </VendorBalanceDialog>
        </ModalBackdrop>
      ) : null}

      {isCreateOpen ? (
        <ModalBackdrop onMouseDown={closeCreate}>
          <ModalDialog
            role="dialog"
            aria-modal="true"
            aria-labelledby="vendor-create-modal-title"
            onMouseDown={(event) => event.stopPropagation()}
          >
            <ModalHeader>
              <SectionTitle id="vendor-create-modal-title">거래처 추가</SectionTitle>
              <SmallButton
                type="button"
                disabled={createVendorMutation.isPending}
                onClick={closeCreate}
              >
                닫기
              </SmallButton>
            </ModalHeader>
            <FormGrid
              onSubmit={(event) => {
                event.preventDefault();
                void submitVendorForm();
              }}
            >
              <Label>
                거래처명
                <TextInput
                  value={vendorForm.name}
                  disabled={createVendorMutation.isPending}
                  onChange={(event) =>
                    setVendorForm((current) => ({ ...current, name: event.target.value }))
                  }
                  required
                />
              </Label>
              <Label>
                설명
                <TextInput
                  value={vendorForm.description}
                  disabled={createVendorMutation.isPending}
                  onChange={(event) =>
                    setVendorForm((current) => ({ ...current, description: event.target.value }))
                  }
                />
              </Label>
              <ButtonRow>
                <PurchaseActionButton
                  type="submit"
                  disabled={createVendorMutation.isPending || !vendorForm.name.trim()}
                >
                  {createVendorMutation.isPending ? "추가 중..." : "추가"}
                </PurchaseActionButton>
                <SmallButton
                  type="button"
                  disabled={createVendorMutation.isPending}
                  onClick={closeCreate}
                >
                  취소
                </SmallButton>
              </ButtonRow>
            </FormGrid>
          </ModalDialog>
        </ModalBackdrop>
      ) : null}
    </>
  );
}

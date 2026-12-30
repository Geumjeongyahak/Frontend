import type { QueryClient } from "@tanstack/react-query";
import {
  confirmPurchase,
  type PurchaseRequestResponseDto,
  type PurchaseTransactionResponseDto,
} from "@fsd/entities/requests/purchase-request";
import {
  chargeVendor,
  getVendors,
  vendorQueryKeys,
  type VendorResponseDto,
} from "@fsd/entities/vendor";

function findPurchaseItemForTransaction(
  transaction: PurchaseTransactionResponseDto,
  purchase?: PurchaseRequestResponseDto,
) {
  return purchase?.items?.find((item) => {
    if (!item.name) {
      return false;
    }

    return transaction.itemNames?.some((name) => name.trim() === item.name);
  });
}

function getPrepaidTransactions(purchase?: PurchaseRequestResponseDto) {
  return (purchase?.transactions ?? []).filter((transaction) => {
    const item = findPurchaseItemForTransaction(transaction, purchase);
    return item?.paymentType === "PREPAID";
  });
}

function applyVendorChargeToCache(
  vendors: VendorResponseDto[] | undefined,
  vendorId: number,
  amount: number,
) {
  return vendors?.map((vendor) =>
    vendor.id === vendorId
      ? {
          ...vendor,
          balance: (vendor.balance ?? 0) + amount,
        }
      : vendor,
  );
}

function getVendorBalance(vendors: VendorResponseDto[] | undefined, vendorId: number) {
  return vendors?.find((vendor) => vendor.id === vendorId)?.balance ?? 0;
}

export async function confirmWithVendorBalance({
  purchase,
  requestId,
  queryClient,
}: {
  purchase?: PurchaseRequestResponseDto;
  requestId: number;
  queryClient: QueryClient;
}) {
  const prepaidTransactions = getPrepaidTransactions(purchase).filter(
    (transaction) =>
      typeof transaction.vendorId === "number" &&
      typeof transaction.amount === "number" &&
      transaction.amount > 0,
  );
  const prepaidTargetBalances = new Map<number, number>();

  if (prepaidTransactions.length > 0) {
    await Promise.all(
      prepaidTransactions.map(async (transaction) => {
        const vendorId = transaction.vendorId as number;
        const amount = transaction.amount as number;
        const chargedVendor = await chargeVendor(
          { vendorId: transaction.vendorId as number },
          {
            amount: transaction.amount as number,
            memo: `${purchase?.title ?? "구매 요청"} 선금 결제 충전`,
            ...(transaction.receiptFileId ? { receiptFileId: transaction.receiptFileId } : {}),
          },
        );
        prepaidTargetBalances.set(vendorId, chargedVendor.balance ?? 0);

        queryClient.setQueryData<VendorResponseDto[] | undefined>(
          vendorQueryKeys.list(),
          (current) =>
            current?.some((vendor) => vendor.id === chargedVendor.id)
              ? current.map((vendor) =>
                  vendor.id === chargedVendor.id ? { ...vendor, ...chargedVendor } : vendor,
                )
              : applyVendorChargeToCache(current, vendorId, amount),
        );
      }),
    );
  }

  const confirmedPurchase = await confirmPurchase({ requestId: requestId });

  if (prepaidTargetBalances.size > 0) {
    const vendorsAfterConfirm = await getVendors();

    await Promise.all(
      Array.from(prepaidTargetBalances.entries()).map(async ([vendorId, targetBalance]) => {
        const currentBalance = getVendorBalance(vendorsAfterConfirm, vendorId);
        const compensationAmount = targetBalance - currentBalance;

        if (compensationAmount <= 0) {
          return null;
        }

        return chargeVendor(
          { vendorId },
          {
            amount: compensationAmount,
            memo: `${purchase?.title ?? "구매 요청"} 선금 결제 잔액 보정`,
          },
        );
      }),
    );

    const refreshedVendors = await getVendors();
    queryClient.setQueryData(vendorQueryKeys.list(), refreshedVendors);
  }

  return confirmedPurchase;
}

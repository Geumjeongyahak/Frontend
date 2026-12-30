"use client";

import { FinanceRequestListPage as PurchaseRequestListPage } from "@fsd/_pages/staff/purchase-request";
import type { PaymentType } from "@fsd/entities/requests/purchase-request";
import { canAccessAdmin } from "@fsd/entities/organization/user";
import { getAccessToken, getRefreshToken } from "@/api/client/tokenStorage";
import { useAuthSession } from "@/hooks/useAuthSession";

type FinanceRequestListPageProps = {
  currentPage: number;
  initialKeyword: string;
  initialPaymentType?: PaymentType;
};

export default function FinanceRequestListPage(props: FinanceRequestListPageProps) {
  const { status, user } = useAuthSession();
  return (
    <PurchaseRequestListPage
      {...props}
      authStatus={status}
      hasStoredToken={Boolean(getAccessToken() || getRefreshToken())}
      hasAdminAccess={canAccessAdmin(status, user?.role)}
    />
  );
}

"use client";

import { useAuthSession } from "@/hooks/useAuthSession";
import { useExchangePostPage as usePage } from "@fsd/_pages/staff/exchange-request";

export function useExchangePostPage() {
  const { status, user } = useAuthSession();
  return usePage({ authStatus: status, user });
}

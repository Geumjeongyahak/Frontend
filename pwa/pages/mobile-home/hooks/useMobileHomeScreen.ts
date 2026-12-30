"use client";

import { useProtectedHomeNavigation } from "@/components/home/useProtectedHomeNavigation";
import { useMobileHomeScreen as usePageMobileHomeScreen } from "@fsd/_pages/public/home";

export function useMobileHomeScreen() {
  const navigation = useProtectedHomeNavigation();
  return usePageMobileHomeScreen(navigation);
}

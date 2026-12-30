"use client";

import { useProtectedHomeNavigation } from "../useProtectedHomeNavigation";
import { useMobileHomeScreen } from "./useMobileHomeScreen";

export function useMobileHomePageScreen() {
  return useMobileHomeScreen(useProtectedHomeNavigation());
}

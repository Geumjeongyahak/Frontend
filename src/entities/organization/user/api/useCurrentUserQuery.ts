"use client";

import { useCallback, useRef, useState } from "react";
import { QueryClient } from "@tanstack/react-query";
import { getCurrentUser } from "./user.api";
import { userQueryKeys } from "./user.queryKeys";

export function useCurrentUserQuery() {
  const [client] = useState(() => new QueryClient());
  const requestId = useRef(0);

  return useCallback(() => {
    // Independent requests preserve the existing session event contract.
    requestId.current += 1;
    return client.fetchQuery({
      queryKey: [...userQueryKeys.user.me(), requestId.current],
      queryFn: () => getCurrentUser(),
      retry: false,
      gcTime: 0,
      staleTime: 0,
      networkMode: "always",
    });
  }, [client]);
}

export const purchaseRequestQueryKeys = {
  list: (params?: {
    status?: string;
    paymentType?: "PREPAID" | "ACTUAL";
    mine?: boolean;
    keyword?: string;
    page?: number;
    size?: number;
  }) => (params ? (["purchase-requests", params] as const) : (["purchase-requests"] as const)),
  detail: (requestId: number) => ["purchase-request", requestId] as const,
  admin: {
    list: (
      params?:
        | string
        | {
            status?: string;
            paymentType?: "PREPAID" | "ACTUAL";
            keyword?: string;
            mine?: boolean;
            page?: number;
            size?: number;
          },
    ) => {
      const normalizedParams = typeof params === "string" ? { status: params } : (params ?? {});

      return Object.keys(normalizedParams).length
        ? (["admin", "purchase-requests", normalizedParams] as const)
        : (["admin", "purchase-requests"] as const);
    },
    detail: (requestId: number) => ["admin", "purchase-requests", "detail", requestId] as const,
  },
};

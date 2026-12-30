export const lessonExchangeQueryKeys = {
  list: () => ["lesson-exchange-requests"] as const,
  detail: (requestId: number) => ["lesson-exchange-request", requestId] as const,
  proposals: (requestId: number) => ["lesson-exchange-request-proposals", requestId] as const,
};

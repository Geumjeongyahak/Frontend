export const absenceRequestQueryKeys = {
  list: () => ["absence-requests"] as const,
  detail: (requestId: number) => ["absence-request", requestId] as const,
};

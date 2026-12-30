import type { QueryClient } from "@tanstack/react-query";
import { lessonExchangeQueryKeys } from "@fsd/entities/requests/lesson-exchange";

export function canManageExchangeProposal(
  isAuthenticated: boolean,
  userId: number | undefined,
  proposal: { proposedById?: number; status?: string | null },
) {
  return (
    isAuthenticated &&
    typeof userId === "number" &&
    typeof proposal.proposedById === "number" &&
    userId === proposal.proposedById &&
    (proposal.status === "ACTIVE" || proposal.status == null)
  );
}

export function invalidateExchangeProposals(client: QueryClient, requestId: number) {
  return client.invalidateQueries({ queryKey: lessonExchangeQueryKeys.proposals(requestId) });
}

export async function invalidateAcceptedExchangeProposal(client: QueryClient, requestId: number) {
  await client.invalidateQueries({ queryKey: lessonExchangeQueryKeys.detail(requestId) });
  await invalidateExchangeProposals(client, requestId);
  await client.invalidateQueries({ queryKey: lessonExchangeQueryKeys.list() });
}

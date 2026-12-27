import type { QueryClient } from '@tanstack/react-query';
import type { ServiceRequestDto, ServiceRequestsResponseDto } from '@dineflow/contracts';
import { getGuestPrivacyEpoch } from './guestPrivacy.ts';

/**
 * Show a just-created request from the server's own answer, then re-read the list, so it does not
 * depend on the re-read being quick or succeeding. `sentAtEpoch` is the privacy epoch at submission:
 * nothing is written back once private state has been cleared.
 */
export async function showCreatedServiceRequest(
  qc: QueryClient,
  created: ServiceRequestDto,
  sentAtEpoch: number,
): Promise<void> {
  const queryKey = ['guest', 'service-requests', created.sessionId];
  await qc.cancelQueries({ queryKey });
  if (getGuestPrivacyEpoch() !== sentAtEpoch) return;
  qc.setQueryData<ServiceRequestsResponseDto>(queryKey, (previous) => {
    const requests = previous?.requests ?? [];
    // A live update may already hold a newer state of the same request.
    if (requests.some((r) => r.id === created.id && r.version >= created.version)) return previous;
    return { ...previous, requests: [created, ...requests.filter((r) => r.id !== created.id)] };
  });
  await qc.invalidateQueries({ queryKey });
}

import type { InsightsResponse } from '../data/types';

// A period change invalidates both success and failure from the previous request.
export function loadInsights(period: string, fetchInsights: (period: string) => Promise<InsightsResponse>, onSuccess: (value: InsightsResponse) => void, onError: () => void) {
  let active = true;
  fetchInsights(period).then(value => { if (active) onSuccess(value); }, () => { if (active) onError(); });
  return () => { active = false; };
}

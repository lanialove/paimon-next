export type StaffTagCount = { id: number; name: string; count: number };
export type StaffUsageBucket = {
  timestamp: string;
  total: number;
  photo: number;
  video: number;
  videoLink: number;
};
export type StaffDashboard = {
  overview: { users: number; characters: number; tags: number; media: number };
  selectedDay: string;
  daily: { total: number; photo: number; video: number; videoLink: number };
  period: {
    selected: string;
    options: { value: string; label: string }[];
    dateFrom: string;
    dateTo: string;
  };
  usage: {
    start: string;
    end: string;
    interval: string;
    buckets: StaffUsageBucket[];
  };
  subscriptions: { total: number; tags: StaffTagCount[] };
  popularTags: StaffTagCount[];
  rareTags: StaffTagCount[];
  audit: {
    id: number;
    createdAt: string;
    action: string;
    entityType: string;
    entityId: string;
    admin: string;
    accountId: number | null;
  }[];
};

export class StaffApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
    this.name = 'StaffApiError';
  }
}

export async function staffRequest<T>(path: string, options: {
  method?: 'GET' | 'POST' | 'PUT' | 'PATCH' | 'DELETE';
  body?: unknown;
  csrf?: string;
  signal?: AbortSignal;
} = {}): Promise<T> {
  const headers: Record<string, string> = {};
  const formBody = options.body instanceof FormData;
  if (options.body !== undefined && !formBody) headers['Content-Type'] = 'application/json';
  if (options.csrf) headers['X-CSRF-Token'] = options.csrf;
  const response = await fetch(`/api/staff${path}`, {
    method: options.method ?? 'GET', headers, credentials: 'same-origin',
    body: formBody
      ? options.body as FormData
      : options.body === undefined ? undefined : JSON.stringify(options.body),
    signal: options.signal,
  });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof data.detail === 'string' ? data.detail : 'Не удалось выполнить операцию';
    throw new StaffApiError(detail, response.status);
  }
  return data as T;
}

export function getStaffDashboard(search: string, signal?: AbortSignal) {
  return staffRequest<StaffDashboard>(`/dashboard${search}`, { signal });
}

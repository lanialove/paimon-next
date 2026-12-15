import { staffRequest } from './staffApi';

export type StaffNews = {
  id: number;
  title: string;
  summary: string;
  content: string;
  isPublished: boolean;
  publishedAt: string | null;
  createdAt: string;
  updatedAt: string;
  coverImage: string | null;
  coverAlt: string;
  tags: string[];
  externalUrl: string | null;
  externalGame: string | null;
};

export type StaffMediaItem = {
  id: number;
  kind: 'photo' | 'video' | 'video_link';
  caption: string;
  url: string;
  usedAt: string;
  isPublic: boolean;
  author: { id: string; tag: string | null } | null;
  tags: { id: number; name: string }[];
  games: string[];
  width: number | null;
  height: number | null;
};

export type StaffMediaPage = {
  items: StaffMediaItem[];
  page: number;
  limit: number;
  total: number;
  pages: number;
};

export function listStaffNews() {
  return staffRequest<StaffNews[]>('/news');
}

export function getStaffNews(newsId: string, signal?: AbortSignal) {
  return staffRequest<StaffNews>(`/news/${encodeURIComponent(newsId)}`, { signal });
}

export function createStaffNews(csrf: string, form: FormData) {
  return staffRequest<StaffNews>('/news', { method: 'POST', body: form, csrf });
}

export function updateStaffNews(csrf: string, newsId: number, form: FormData) {
  return staffRequest<StaffNews>(`/news/${newsId}`, { method: 'PATCH', body: form, csrf });
}

export function deleteStaffNews(csrf: string, newsId: number) {
  return staffRequest<{ deleted: true }>(`/news/${newsId}`, { method: 'DELETE', csrf });
}

export function syncStaffNews(csrf: string) {
  return staffRequest<{ created: number; updated: number }>('/news/sync', { method: 'POST', body: {}, csrf });
}

export function listStaffMedia(search: string, signal?: AbortSignal) {
  return staffRequest<StaffMediaPage>(`/media${search}`, { signal });
}

export function setStaffMediaVisibility(csrf: string, usageId: number, isPublic: boolean) {
  return staffRequest<StaffMediaItem>(`/media/${usageId}/visibility`, {
    method: 'PATCH', body: { is_public: isPublic }, csrf,
  });
}

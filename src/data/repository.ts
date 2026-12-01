import type { PaimonRepository } from './types';
import { mockRepository } from './mockRepository';
import { createApiRepository } from './httpRepository';
import { getCalendarVersionNote, listLiveCalendarEvents } from './liveCalendar';

const api = createApiRepository(import.meta.env.VITE_API_BASE_URL ?? 'https://murrlestia.ru/api/v1');

export const repository: PaimonRepository = {
  ...mockRepository,
  ...api,
  listCalendarEvents: listLiveCalendarEvents,
  getCalendarVersionNote,
};

import type { PaimonRepository } from './types';
import { mockRepository } from './mockRepository';
import { createApiRepository } from './httpRepository';
import { getCalendarVersion, listLiveCalendarEvents } from './liveCalendar';

const defaultApiBase = import.meta.env.DEV && !import.meta.env.VITEST
  ? '/api/v1'
  : 'https://murrlestia.ru/api/v1';
const api = createApiRepository(import.meta.env.VITE_API_BASE_URL ?? defaultApiBase);

export const repository: PaimonRepository = {
  ...mockRepository,
  ...api,
  async listCalendarEvents() {
    const [events, birthdays] = await Promise.all([
      listLiveCalendarEvents(), api.listCalendarBirthdays(),
    ]);
    return [...events, ...birthdays];
  },
  getCalendarVersion,
};

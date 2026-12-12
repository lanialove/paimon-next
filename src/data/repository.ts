import type { PaimonRepository } from './types';
import { createApiRepository } from './httpRepository';

const defaultApiBase = import.meta.env.DEV && !import.meta.env.VITEST
  ? '/api/v1'
  : 'https://murrlestia.ru/api/v1';
const api = createApiRepository(import.meta.env.VITE_API_BASE_URL ?? defaultApiBase);

export const repository: PaimonRepository = {
  ...api,
  listBotCommands: () => import('./botCommands').then(module => module.listBotCommands()),
  async listCalendarEvents() {
    const [events, birthdays, streams] = await Promise.all([
      import('./liveCalendar').then(module => module.listLiveCalendarEvents()).catch(() => null),
      api.listCalendarBirthdays(),
      api.listCalendarStreams().catch(() => []),
    ]);
    if (!events && !birthdays.length && !streams.length) throw new Error('Calendar unavailable');
    return [...(events ?? []), ...birthdays, ...streams];
  },
  async getCalendarVersion(game, date, bannerVersion) {
    const { getCalendarVersion } = await import('./liveCalendar');
    return getCalendarVersion(game, date, bannerVersion);
  },
};

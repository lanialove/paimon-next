import type { PaimonRepository } from './types';
import { createApiRepository } from './httpRepository';
import { publicApiBase } from './publicApiBase';

const api = createApiRepository(publicApiBase);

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

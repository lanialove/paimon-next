import type { CalendarProgress, PaimonRepository } from './types';
import { createApiRepository } from './httpRepository';
import { publicApiBase } from './publicApiBase';

const api = createApiRepository(publicApiBase);

export const repository: PaimonRepository = {
  ...api,
  listBotCommands: () => import('./botCommands').then(module => module.listBotCommands()),
  async listCalendarEvents({ firstGame, onProgress } = {}) {
    // Birthdays and streams come from our own backend; every answer includes them.
    const extras = Promise.all([api.listCalendarBirthdays(), api.listCalendarStreams().catch(() => [])])
      .then(lists => lists.flat());
    const report = onProgress && ((progress: CalendarProgress) => {
      void extras.then(others => onProgress({ ...progress, events: [...progress.events, ...others] }))
        .catch(() => undefined);
    });
    const [events, others] = await Promise.all([
      import('./liveCalendar').then(module => module.listLiveCalendarEvents({ firstGame, onProgress: report })).catch(() => null),
      extras,
    ]);
    if (!events && !others.length) throw new Error('Calendar unavailable');
    return [...(events ?? []), ...others];
  },
  async getCalendarVersion(game, date, bannerVersion) {
    const { getCalendarVersion } = await import('./liveCalendar');
    return getCalendarVersion(game, date, bannerVersion);
  },
};

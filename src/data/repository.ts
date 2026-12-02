import type { PaimonRepository } from './types';
import { mockRepository } from './mockRepository';
import { createApiRepository } from './httpRepository';
import { getCalendarVersion, listGameBirthdays, listLiveCalendarEvents } from './liveCalendar';

const api = createApiRepository(import.meta.env.VITE_API_BASE_URL ?? 'https://murrlestia.ru/api/v1');

export const repository: PaimonRepository = {
  ...mockRepository,
  ...api,
  async listCalendarEvents() {
    const [events, birthdays, gameBirthdays] = await Promise.all([
      listLiveCalendarEvents(), api.listCalendarBirthdays(), listGameBirthdays(),
    ]);
    return [...events, ...birthdays.filter(event => event.game !== 'Genshin Impact' || event.kind !== 'character_birthday'), ...gameBirthdays];
  },
  getCalendarVersion,
};

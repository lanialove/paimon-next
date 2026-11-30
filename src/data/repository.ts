import type { PaimonRepository } from './types';
import { mockRepository } from './mockRepository';
import { getCalendarVersionNote, listLiveCalendarEvents } from './liveCalendar';

// Replace this adapter once the backend API and its response formats are agreed.
export const repository: PaimonRepository = { ...mockRepository, listCalendarEvents: listLiveCalendarEvents, getCalendarVersionNote };

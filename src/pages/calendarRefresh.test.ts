import { afterEach, expect, it, vi } from 'vitest';
import { CALENDAR_REFRESH_MS } from '../data/liveCalendar';
import { scheduleCalendarRefresh } from './calendarRefresh';

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

it('pauses while hidden, catches up once and detaches on unmount', () => {
  vi.useFakeTimers();
  const tab = Object.assign(new EventTarget(), { hidden: false });
  vi.stubGlobal('document', tab);
  vi.stubGlobal('window', globalThis);
  const refresh = vi.fn();
  const stop = scheduleCalendarRefresh(refresh);
  const visibility = (hidden: boolean) => {
    tab.hidden = hidden;
    tab.dispatchEvent(new Event('visibilitychange'));
  };
  visibility(true);
  vi.advanceTimersByTime(3 * CALENDAR_REFRESH_MS);
  expect(refresh).toHaveBeenCalledTimes(1);
  visibility(false);
  visibility(true);
  visibility(false);
  expect(refresh).toHaveBeenCalledTimes(2);
  vi.advanceTimersByTime(CALENDAR_REFRESH_MS);
  expect(refresh).toHaveBeenCalledTimes(3);
  stop();
  vi.advanceTimersByTime(CALENDAR_REFRESH_MS);
  visibility(false);
  expect(refresh).toHaveBeenCalledTimes(3);
});

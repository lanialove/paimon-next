import { CALENDAR_REFRESH_MS } from '../data/liveCalendar';

// Keep one timer per visible consumer. Do not refresh on every focus change.
export function scheduleCalendarRefresh(refresh: () => void) {
  let last = -Infinity;
  let timer: number | undefined;
  const check = () => {
    window.clearTimeout(timer);
    if (document.hidden) return;
    const now = Date.now();
    if (now < last || now - last >= CALENDAR_REFRESH_MS) {
      last = now;
      refresh();
    }
    timer = window.setTimeout(check, CALENDAR_REFRESH_MS - (now - last));
  };
  check();
  document.addEventListener('visibilitychange', check);
  return () => {
    window.clearTimeout(timer);
    document.removeEventListener('visibilitychange', check);
  };
}

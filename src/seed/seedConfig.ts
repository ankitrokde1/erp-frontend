import { addDaysIso, formatDateInputIso, getLocalTodayIso } from '../utils/date';

export function isSeedDataEnabled(): boolean {
  return import.meta.env.VITE_ENABLE_SEED_DATA === 'true';
}

export function getRelativeDateIso(offsetDays: number): string {
  return addDaysIso(getLocalTodayIso(), offsetDays);
}

export function getRelativeTimestampIso(offsetMinutes: number): string {
  const dt = new Date(Date.now() + offsetMinutes * 60_000);
  return `${formatDateInputIso(dt)}T${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}:00`;
}

export function getRecentWeekdays(count: number): string[] {
  const result: string[] = [];
  let offset = 0;
  while (result.length < count && offset > -30) {
    const iso = getRelativeDateIso(offset);
    const [y, m, d] = iso.split('-').map(Number);
    const day = new Date(y, m - 1, d).getDay();
    if (day !== 0 && day !== 6) {
      result.unshift(iso);
    }
    offset -= 1;
  }
  return result;
}

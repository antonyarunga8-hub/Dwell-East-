import { overlaps } from '@dwell-east/utilities';
import type { TransitionMap } from './state-machine';

export const VIEWING_STATUSES = ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED', 'COMPLETED', 'NO_SHOW', 'CANCELLED', 'DECLINED'] as const;
export type ViewingStatus = (typeof VIEWING_STATUSES)[number];

export const VIEWING_TRANSITIONS: TransitionMap<ViewingStatus> = {
  REQUESTED: ['CONFIRMED', 'DECLINED', 'RESCHEDULE_PROPOSED', 'CANCELLED'],
  RESCHEDULE_PROPOSED: ['CONFIRMED', 'CANCELLED', 'DECLINED'],
  CONFIRMED: ['COMPLETED', 'NO_SHOW', 'CANCELLED', 'RESCHEDULE_PROPOSED'],
  COMPLETED: [],
  NO_SHOW: [],
  CANCELLED: [],
  DECLINED: [],
};

/** Statuses that hold the agent's calendar slot. */
export const SLOT_HOLDING_STATUSES: readonly ViewingStatus[] = ['REQUESTED', 'CONFIRMED', 'RESCHEDULE_PROPOSED'];

export const VIEWING_SLOT_MINUTES = 45;
/** Minimum lead time before a viewing can be booked. */
export const VIEWING_MIN_NOTICE_MINUTES = 120;
/** Viewings are offered 08:00–18:00 East Africa Time (UTC+3). */
export const VIEWING_HOURS_EAT = { start: 8, end: 18 } as const;

export interface SlotHolder {
  id: string;
  startsAt: string;
  endsAt: string;
  status: ViewingStatus;
}

export function findConflict(existing: SlotHolder[], startsAt: string, endsAt: string, ignoreId?: string): SlotHolder | null {
  return (
    existing.find((v) => v.id !== ignoreId && SLOT_HOLDING_STATUSES.includes(v.status) && overlaps(v.startsAt, v.endsAt, startsAt, endsAt)) ?? null
  );
}

export function validateViewingTime(startsAt: string, now: Date): string | null {
  const start = new Date(startsAt);
  if (Number.isNaN(start.getTime())) return 'Invalid date';
  if (start.getTime() - now.getTime() < VIEWING_MIN_NOTICE_MINUTES * 60_000) return 'Viewings need at least 2 hours notice';
  const eatHour = (start.getUTCHours() + 3) % 24;
  const endEat = eatHour + VIEWING_SLOT_MINUTES / 60 + start.getUTCMinutes() / 60;
  if (eatHour < VIEWING_HOURS_EAT.start || endEat > VIEWING_HOURS_EAT.end) return 'Viewings run between 08:00 and 18:00 EAT';
  if (start.getTime() - now.getTime() > 60 * 24 * 60 * 60_000) return 'Viewings can be booked up to 60 days ahead';
  return null;
}

/** Bookable slot start times (ISO) on a given EAT date (YYYY-MM-DD), half-hourly, ≥2h ahead. Shared by web and mobile. */
export function viewingSlotOptions(dateStr: string, now: Date = new Date()): string[] {
  const out: string[] = [];
  for (let h = VIEWING_HOURS_EAT.start; h < VIEWING_HOURS_EAT.end; h++) {
    for (const m of [0, 30]) {
      if (h + m / 60 + VIEWING_SLOT_MINUTES / 60 > VIEWING_HOURS_EAT.end) continue;
      const iso = new Date(`${dateStr}T${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:00+03:00`).toISOString();
      if (new Date(iso).getTime() - now.getTime() > 2 * 3600_000) out.push(iso);
    }
  }
  return out;
}

/** The next `n` calendar dates in Nairobi (YYYY-MM-DD), starting tomorrow. */
export function upcomingViewingDates(n = 14, now: Date = new Date()): string[] {
  return Array.from({ length: n }, (_, i) => new Date(now.getTime() + (i + 1) * 86400_000).toLocaleDateString('en-CA', { timeZone: 'Africa/Nairobi' }));
}

import { Frequency, RRule } from "rrule";
import { timeActions } from "./time";

const { DAY_MS, toFloating, fromFloating, toDateString } = timeActions;

const ALLOWED_FREQUENCIES = [
  Frequency.YEARLY,
  Frequency.MONTHLY,
  Frequency.WEEKLY,
  Frequency.DAILY,
];
const MAX_COUNT = 1000;

type Schedule = {
  startTime: Date;
  durationMinutes: number;
  timezone: string;
  recurrenceRule: string | null;
};

type Occurrence = {
  occurrenceDate: string;
  startsAt: Date;
  endsAt: Date;
};

function normalizeRule(rule: string) {
  return rule
    .trim()
    .replace(/^RRULE:/i, "")
    .toUpperCase();
}

// Returns why the rule is rejected, or null when it's usable. The time of day always comes from start_time,
// so sub-daily frequencies and BYHOUR/BYMINUTE/BYSECOND are refused, and so is anything rrule can't parse.
function validateRule(rule: string) {
  const normalized = normalizeRule(rule);
  if (/DTSTART|TZID|EXDATE|RDATE|[\r\n]/.test(normalized)) {
    return "recurrence_rule must be a single RRULE without DTSTART, TZID, EXDATE or RDATE";
  }

  let options: ReturnType<typeof RRule.parseString>;
  try {
    options = RRule.parseString(normalized);
  } catch {
    return "recurrence_rule is not a valid RRULE";
  }

  if (
    options.freq === undefined ||
    !ALLOWED_FREQUENCIES.includes(options.freq)
  ) {
    return "recurrence_rule FREQ must be DAILY, WEEKLY, MONTHLY or YEARLY";
  }
  if (
    options.byhour != null ||
    options.byminute != null ||
    options.bysecond != null
  ) {
    return "recurrence_rule can't set BYHOUR, BYMINUTE or BYSECOND; the time comes from start_time";
  }
  if (options.count != null && options.count > MAX_COUNT) {
    return `recurrence_rule COUNT can be at most ${MAX_COUNT}`;
  }
  return null;
}

// Expanded in the event's own wall-clock time, so a 9:00 weekly stays at 9:00 across DST.
function buildRule(schedule: Schedule) {
  const options = RRule.parseString(normalizeRule(schedule.recurrenceRule!));
  return new RRule({
    ...options,
    dtstart: toFloating(schedule.startTime, schedule.timezone),
  });
}

// Floating start times of the occurrences between two floating bounds (inclusive).
function floatingStarts(schedule: Schedule, after: Date, before: Date) {
  if (!schedule.recurrenceRule) {
    const start = toFloating(schedule.startTime, schedule.timezone);
    return start >= after && start <= before ? [start] : [];
  }
  return buildRule(schedule).between(after, before, true);
}

// Occurrences that overlap [from, to). `zone` is the timezone the wall-clock times are placed in: the event's
// own for FIXED, the user's current one for FLOATING.
function occurrencesBetween(
  schedule: Schedule,
  from: Date,
  to: Date,
  zone = schedule.timezone,
) {
  const durationMs = schedule.durationMinutes * 60 * 1000;
  // Widen the floating window by a day each side to cover zone offsets and the duration, then filter exactly.
  const after = new Date(
    toFloating(from, zone).getTime() - durationMs - DAY_MS,
  );
  const before = new Date(toFloating(to, zone).getTime() + DAY_MS);

  return floatingStarts(schedule, after, before)
    .map(start => {
      const startsAt = fromFloating(start, zone);
      return {
        occurrenceDate: toDateString(start),
        startsAt,
        endsAt: new Date(startsAt.getTime() + durationMs),
      };
    })
    .filter(occurrence => occurrence.startsAt < to && occurrence.endsAt > from);
}

// Whether the event happens on this "YYYY-MM-DD" date in its own timezone.
function occursOn(schedule: Schedule, date: string) {
  const dayStart = new Date(`${date}T00:00:00.000Z`);
  const dayEnd = new Date(dayStart.getTime() + DAY_MS - 1);
  return floatingStarts(schedule, dayStart, dayEnd).length > 0;
}

// Start of the first occurrence, or null when the rule never produces one (e.g. UNTIL before start_time).
function firstOccurrence(schedule: Schedule) {
  if (!schedule.recurrenceRule) return schedule.startTime;
  const first = buildRule(schedule).after(
    toFloating(schedule.startTime, schedule.timezone),
    true,
  );
  return first ? fromFloating(first, schedule.timezone) : null;
}

// Start of the last occurrence, or null when the series repeats forever.
function lastOccurrence(schedule: Schedule) {
  if (!schedule.recurrenceRule) return schedule.startTime;

  const rule = buildRule(schedule);
  let last: Date | null = null;
  if (rule.options.count) last = rule.all().at(-1) ?? null;
  else if (rule.options.until) last = rule.before(rule.options.until, true);
  else return null;

  return last ? fromFloating(last, schedule.timezone) : null;
}

const recurrenceActions = {
  normalizeRule,
  validateRule,
  occurrencesBetween,
  occursOn,
  firstOccurrence,
  lastOccurrence,
};

export { recurrenceActions };
export type { Schedule, Occurrence };

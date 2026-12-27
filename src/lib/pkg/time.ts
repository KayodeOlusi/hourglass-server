const DAY_MS = 24 * 60 * 60 * 1000;
const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string) {
  let format = formatters.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat("en-US", {
      timeZone,
      hourCycle: "h23",
      year: "numeric",
      month: "2-digit",
      day: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
      second: "2-digit",
    });
    formatters.set(timeZone, format);
  }
  return format;
}

// The wall-clock time an instant shows in `timeZone`, as a floating Date.
function toFloating(instant: Date, timeZone: string) {
  const parts = Object.fromEntries(
    formatter(timeZone)
      .formatToParts(instant)
      .map(part => [part.type, Number(part.value)]),
  );
  return new Date(
    Date.UTC(
      parts.year,
      parts.month - 1,
      parts.day,
      parts.hour,
      parts.minute,
      parts.second,
      instant.getUTCMilliseconds(),
    ),
  );
}

// The instant at which the clock in `timeZone` shows this floating wall-clock time. The offset is measured
// twice because the first guess can land on the other side of a DST change.
function fromFloating(floating: Date, timeZone: string) {
  const offsetAt = (instant: number) =>
    toFloating(new Date(instant), timeZone).getTime() - instant;
  const guess = floating.getTime() - offsetAt(floating.getTime());
  return new Date(floating.getTime() - offsetAt(guess));
}

// "YYYY-MM-DD" of a floating Date.
function toDateString(floating: Date) {
  return floating.toISOString().slice(0, 10);
}

// Monday 00:00 to the next Monday 00:00 in `timeZone`, as instants.
function weekBounds(now: Date, timeZone: string) {
  const local = toFloating(now, timeZone);
  const daysSinceMonday = (local.getUTCDay() + 6) % 7;
  const monday = Date.UTC(
    local.getUTCFullYear(),
    local.getUTCMonth(),
    local.getUTCDate() - daysSinceMonday,
  );
  return {
    start: fromFloating(new Date(monday), timeZone),
    end: fromFloating(new Date(monday + 7 * DAY_MS), timeZone),
  };
}

// A "YYYY-MM-DD" date as Prisma reads and writes a DATE column: UTC midnight.
function fromDateString(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

const timeActions = {
  DAY_MS,
  toFloating,
  fromFloating,
  toDateString,
  fromDateString,
  weekBounds,
};

export { timeActions };

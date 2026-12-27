import * as yup from "yup";
import { recurrenceActions } from "../pkg/recurrence";

// yup's own uuid() only accepts versions 1-5, and our ids are v7.
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
// An offset is required: "2026-06-29T14:00" alone would be read in the server's zone, not the user's.
const INSTANT = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(:\d{2}(\.\d{1,3})?)?(Z|[+-]\d{2}:\d{2})$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;

// Postgres text columns can't hold a NUL byte, so a value with one would fail its write on every retry.
function text() {
  return yup
    .string()
    .transform(value =>
      typeof value === "string" ? value.replace(/\0/g, "") : value,
    );
}

// A test that throws escapes yup as a non-ValidationError, so out-of-range values must return false.
function isRealDate(value?: string) {
  if (!value) return true;
  const date = new Date(`${value}T00:00:00Z`);
  return !isNaN(date.getTime()) && date.toISOString().startsWith(value);
}

function isTimeZone(value?: string) {
  if (!value) return true;
  try {
    new Intl.DateTimeFormat("en", { timeZone: value });
    return true;
  } catch {
    return false;
  }
}

function isLocale(value?: string) {
  if (!value) return true;
  try {
    return Intl.getCanonicalLocales(value).length === 1;
  } catch {
    return false;
  }
}

// Field rules shared by more than one schema.
const fields = {
  timezone: () =>
    yup
      .string()
      .trim()
      .max(64)
      .test(
        "timezone",
        "${path} must be an IANA time zone, e.g. Africa/Lagos",
        isTimeZone,
      ),
  locale: () =>
    yup
      .string()
      .trim()
      .max(35)
      .test("locale", "${path} must be a locale, e.g. en or en-NG", isLocale),
  text,
  // Blank strings become null, so the app can clear a field by sending "" or null.
  optionalText: (max: number) =>
    text()
      .trim()
      .max(max)
      .transform(value => (value === "" ? null : value))
      .nullable()
      .optional(),
  uuid: () => yup.string().trim().matches(UUID, "${path} must be a UUID"),
  // Kept as a string (converted in the service) so the offset check happens on what the client sent.
  instant: () =>
    yup
      .string()
      .trim()
      .matches(INSTANT, "${path} must be an ISO date-time with an offset, e.g. 2026-06-29T14:00:00Z")
      .test("instant", "${path} is not a real date", value => !value || !isNaN(Date.parse(value))),
  date: () =>
    yup
      .string()
      .trim()
      .matches(DATE, "${path} must be a date like 2026-06-29")
      .test("date", "${path} is not a real date", isRealDate),
  recurrenceRule: () =>
    yup
      .string()
      .trim()
      .max(500)
      .transform(value => (value === "" ? null : value))
      .test("rrule", function (value) {
        const error = value ? recurrenceActions.validateRule(value) : null;
        return error ? this.createError({ message: error }) : true;
      }),
};

export { fields };

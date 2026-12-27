import * as yup from "yup";
import { fields } from "../fields";
import { hasAnyField } from "../index";

// Fields a client may set on create or update. Omitted ones fall back to the user's settings on create.
const eventFields = {
  title: fields.text().trim().min(1).max(200),
  description: fields.optionalText(5000),
  event_link: yup
    .string()
    .trim()
    .max(2048)
    .transform(value => (value === "" ? null : value))
    .url()
    .nullable()
    .optional(),
  start_time: fields.instant(),
  duration_minutes: yup.number().integer().min(1).max(1440).optional(), // up to a day
  timezone: fields.timezone().optional(),
  recurrence_rule: fields.recurrenceRule().nullable().optional(), // null = one-off
  reminder_minutes: yup.number().integer().min(0).max(10080).nullable().optional(), // null = "Remind me" off
};

const EventValidatorSchema = {
  Create: yup.object({
    ...eventFields,
    id: fields.uuid().optional(), // minted by the app when created offline
    title: eventFields.title.required(),
    start_time: eventFields.start_time.required(),
  }),
  Update: yup
    .object({
      ...eventFields,
      title: eventFields.title.optional(),
      start_time: eventFields.start_time.optional(),
    })
    .test("not-empty", "Provide at least one field to update", hasAnyField),
  // Defaults to the next 30 days; the Home screen's "Up next" is the first item.
  Occurrences: yup.object({
    from: fields.instant().optional(),
    to: fields.instant().optional(),
    limit: yup.number().integer().min(1).max(500).optional(),
  }),
};

type CreateEventBody = yup.InferType<typeof EventValidatorSchema.Create>;
type UpdateEventBody = yup.InferType<typeof EventValidatorSchema.Update>;
type OccurrencesQuery = yup.InferType<typeof EventValidatorSchema.Occurrences>;

export { EventValidatorSchema };
export type { CreateEventBody, UpdateEventBody, OccurrencesQuery };

import * as yup from "yup";
import { fields } from "../fields";
import { hasAnyField } from "../index";

const MAX_CONTENT = 100_000;

const NoteValidatorSchema = {
  // `source` isn't accepted: notes from the app are always manual, AI summaries are written by the server.
  Create: yup.object({
    id: fields.uuid().optional(), // minted by the app when created offline
    event_id: fields.uuid().required(),
    occurrence_date: fields.date().required(),
    title: fields.optionalText(200),
    content: fields.text().max(MAX_CONTENT).default(""),
  }),
  Update: yup
    .object({
      title: fields.optionalText(200),
      content: fields.text().max(MAX_CONTENT).optional(),
    })
    .test("not-empty", "Provide at least one field to update", hasAnyField),
  List: yup.object({
    event_id: fields.uuid().optional(),
    occurrence_date: fields.date().optional(),
    cursor: fields.uuid().optional(),
    limit: yup.number().integer().min(1).max(100).optional(),
  }),
};

type CreateNoteBody = yup.InferType<typeof NoteValidatorSchema.Create>;
type UpdateNoteBody = yup.InferType<typeof NoteValidatorSchema.Update>;
type ListNotesQuery = yup.InferType<typeof NoteValidatorSchema.List>;

export { NoteValidatorSchema };
export type { CreateNoteBody, UpdateNoteBody, ListNotesQuery };

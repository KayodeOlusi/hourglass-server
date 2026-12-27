import * as yup from "yup";
import { fields } from "../fields";

const MAX_TRANSCRIPT = 400_000;

const SummaryValidatorSchema = {
  Create: yup.object({
    id: fields.uuid().optional(),
    event_id: fields.uuid().required(),
    occurrence_date: fields.date().required(),
    transcript: fields.text().trim().min(1).max(MAX_TRANSCRIPT).required(),
  }),
};

type CreateSummaryBody = yup.InferType<typeof SummaryValidatorSchema.Create>;

export { SummaryValidatorSchema };
export type { CreateSummaryBody };

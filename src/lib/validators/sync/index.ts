import * as yup from "yup";

const MAX_CHANGES = 200;

const SyncValidatorSchema = {
  // Each change is checked on its own in the service, so one bad change is rejected without failing the batch.
  Sync: yup.object({
    cursor: yup.string().trim().max(2000).nullable().optional(),
    changes: yup.array().of(yup.mixed().required()).max(MAX_CHANGES).default([]),
  }),
  Change: yup.object({
    table: yup.string().oneOf(["events", "notes", "settings"] as const).required(),
    action: yup.string().oneOf(["INSERT", "UPDATE", "DELETE"] as const).required(),
    id: yup.string().trim().max(64).optional(),
    data: yup.mixed().optional(),
  }),
};

type SyncBody = yup.InferType<typeof SyncValidatorSchema.Sync>;

export { SyncValidatorSchema };
export type { SyncBody };

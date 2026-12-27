import * as yup from "yup";
import { fields } from "../fields";

const AuthValidatorSchema = {
  SignIn: yup.object({
    id_token: yup.string().required(),
    nonce: yup.string().required(),
    first_name: fields.text().trim().optional(),
    last_name: fields.text().trim().optional(),
    timezone: fields.timezone().optional(),
    locale: fields.locale().optional(),
    device: yup
      .object({
        platform: yup
          .string()
          .oneOf(["ios", "android"] as const)
          .required(),
        installation_id: fields.text().trim().max(255).required(),
        device_token: fields.text().optional(),
        device_name: fields.text().optional(),
        app_version: fields.text().optional(),
        os_version: fields.text().optional(),
      })
      .required(),
  }),
  Refresh: yup.object({
    refresh_token: yup.string().required(),
  }),
};

type SignInBody = yup.InferType<typeof AuthValidatorSchema.SignIn>;
type RefreshBody = yup.InferType<typeof AuthValidatorSchema.Refresh>;

export { AuthValidatorSchema };
export type { SignInBody, RefreshBody };

import { NextFunction, Request, Response } from "express";
import { AnySchema, ValidationError } from "yup";
import { ApiBuilders } from "../../api/builders";
import { HttpStatusCodes } from "../../typings/enums/http-codes";

// Express 5 makes req.query read-only, so a validated query string lands on res.locals.query instead.
function validator(schema: AnySchema, source: "body" | "query" = "body") {
  return async function (req: Request, res: Response, next: NextFunction) {
    try {
      const value = await schema.validate(req[source] ?? {}, { abortEarly: false, stripUnknown: true });
      if (source === "body") req.body = value;
      else res.locals.query = value;
      next();
    } catch (e) {
      return ApiBuilders.buildResponse(res, {
        status: false,
        code: HttpStatusCodes.VALIDATION_ERROR,
        message: (e as ValidationError).errors?.join(", ") ?? "Invalid request body",
        data: null,
      });
    }
  };
}

function hasAnyField(body?: object) {
  return Object.values(body ?? {}).some(value => value !== undefined);
}

export { validator, hasAnyField };

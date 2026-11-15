import express from "express";
import { eventController } from "../../controllers/event";
import { isAuthenticated } from "../../middlewares";
import { validator } from "../../../lib/validators";
import { EventValidatorSchema } from "../../../lib/validators/event";

function createEventRoute() {
  const router = express.Router();

  router.post(
    "/",
    [isAuthenticated, validator(EventValidatorSchema.Create)],
    eventController.create,
  );
  router.get("/", [isAuthenticated], eventController.list);
  // Before "/:id", or "occurrences" would be read as an id.
  router.get(
    "/occurrences",
    [isAuthenticated, validator(EventValidatorSchema.Occurrences, "query")],
    eventController.occurrences,
  );
  router.get("/:id", [isAuthenticated], eventController.get);
  router.patch(
    "/:id",
    [isAuthenticated, validator(EventValidatorSchema.Update)],
    eventController.update,
  );
  router.delete("/:id", [isAuthenticated], eventController.delete);

  return router;
}

export { createEventRoute };

import express from "express";
import { noteController } from "../../controllers/note";
import { isAuthenticated } from "../../middlewares";
import { validator } from "../../../lib/validators";
import { NoteValidatorSchema } from "../../../lib/validators/note";

function createNoteRoute() {
  const router = express.Router();

  router.post(
    "/",
    [isAuthenticated, validator(NoteValidatorSchema.Create)],
    noteController.create,
  );
  router.get(
    "/",
    [isAuthenticated, validator(NoteValidatorSchema.List, "query")],
    noteController.list,
  );
  router.get("/:id", [isAuthenticated], noteController.get);
  router.patch(
    "/:id",
    [isAuthenticated, validator(NoteValidatorSchema.Update)],
    noteController.update,
  );
  router.delete("/:id", [isAuthenticated], noteController.delete);

  return router;
}

export { createNoteRoute };

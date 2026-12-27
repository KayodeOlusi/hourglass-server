import express from "express";
import { summaryController } from "../../controllers/summary";
import { isAuthenticated } from "../../middlewares";
import { validator } from "../../../lib/validators";
import { SummaryValidatorSchema } from "../../../lib/validators/summary";

function createSummaryRoute() {
  const router = express.Router();

  router.post(
    "/",
    [isAuthenticated, validator(SummaryValidatorSchema.Create)],
    summaryController.create,
  );
  router.get("/:id", [isAuthenticated], summaryController.get);

  return router;
}

export { createSummaryRoute };

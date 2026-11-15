import express from "express";
import { syncController } from "../../controllers/sync";
import { isAuthenticated } from "../../middlewares";
import { validator } from "../../../lib/validators";
import { SyncValidatorSchema } from "../../../lib/validators/sync";

function createSyncRoute() {
  const router = express.Router();

  router.post(
    "/",
    [isAuthenticated, validator(SyncValidatorSchema.Sync)],
    syncController.sync,
  );

  return router;
}

export { createSyncRoute };

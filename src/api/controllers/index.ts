import { userController } from "./user";
import { authController } from "./auth";
import { healthController } from "./health";
import { eventController } from "./event";
import { noteController } from "./note";
import { syncController } from "./sync";

const controllers = {
  user: userController,
  auth: authController,
  health: healthController,
  event: eventController,
  note: noteController,
  sync: syncController,
};

export { controllers };

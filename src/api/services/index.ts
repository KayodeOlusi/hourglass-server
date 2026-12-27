import { UserService } from "./user";
import { AuthService } from "./auth";
import { TokenService } from "./token";
import { HealthService } from "./health";
import { EventService } from "./event";
import { NoteService } from "./note";
import { SyncService } from "./sync";
import { SummaryService } from "./summary";

const services = {
  UserService,
  AuthService,
  TokenService,
  HealthService,
  EventService,
  NoteService,
  SyncService,
  SummaryService,
};

export { services };

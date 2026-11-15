import { prisma } from "../prisma/client";
import { Db } from "./helpers";
import { User } from "./user";
import { AuthIdentities } from "./auth-identity";
import { UserDevices } from "./user-device";
import { Sessions } from "./session";
import { UserSettings } from "./user-settings";
import { Events } from "./event";
import { Notes } from "./note";

const dao = {
  User,
  AuthIdentities,
  UserDevices,
  Sessions,
  UserSettings,
  Events,
  Notes,
  async ping() {
    await prisma.$queryRaw`SELECT 1`;
  },
  async transaction<T>(fn: (tx: Db) => Promise<T>) {
    return await prisma.$transaction(fn);
  },
};

export { dao };

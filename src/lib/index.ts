import { loggerActions } from "./logger";
import { redisActions } from "./pkg/redis";
import { queueActions } from "./pkg/queue";
import { oauthActions } from "./pkg/oauth";
import { timeActions } from "./pkg/time";
import { recurrenceActions } from "./pkg/recurrence";
import { aiActions } from "./pkg/ai";

const lib = {
  logger: loggerActions,
  redis: redisActions,
  queue: queueActions,
  oauth: oauthActions,
  time: timeActions,
  recurrence: recurrenceActions,
  ai: aiActions,
};

export { lib };

import { createBullBoard } from "@bull-board/api";
import { BullMQAdapter } from "@bull-board/api/bullMQAdapter";
import { ExpressAdapter } from "@bull-board/express";
import { lib } from "../../../lib";

function createQueueDashboardRoute(basePath: string) {
  const serverAdapter = new ExpressAdapter();
  serverAdapter.setBasePath(basePath);

  createBullBoard({
    queues: lib.queue.all().map(queue => new BullMQAdapter(queue)),
    serverAdapter,
  });

  return serverAdapter.getRouter();
}

export { createQueueDashboardRoute };

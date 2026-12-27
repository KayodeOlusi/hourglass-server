import { lib } from "../../lib";
import { services } from "../../api/services";

type SummaryJob = {
  summaryId: string;
};

const SummaryWorker = {
  listen() {
    lib.queue.listen<SummaryJob>("summary", async (job, token) => {
      const finalAttempt = job.attemptsMade + 1 >= (job.opts.attempts ?? 1);
      const outcome = await services.SummaryService.process(
        job.data.summaryId,
        finalAttempt,
      );
      if (outcome) await lib.queue.retryLater(job, token, outcome.retryInMs);
    });
  },
};

export { SummaryWorker };
export type { SummaryJob };

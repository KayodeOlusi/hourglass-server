import { lib } from "../../../lib";
import { dao } from "../../../db/dao";
import { isUniqueViolation } from "../../../db/dao/helpers";
import { CreateSummaryBody } from "../../../lib/validators/summary";
import {
  NotFoundException,
  ResourceExistsException,
  TooManyRequestsException,
  UnprocessableEntityException,
} from "../../../lib/errors";
import { services } from "../index";

const DAILY_LIMIT = 20;
const CREDITS_RETRY_MS = 15 * 60 * 1000;
const CREDITS_MAX_WAIT_MS = 24 * 60 * 60 * 1000;

async function findOwnSummary(userId: string, id: string) {
  const summary = await dao.Summaries.findById(id);
  if (!summary || summary.userId !== userId) {
    throw new NotFoundException("Summary not found");
  }
  return summary;
}

// The transcript is cleared on every final outcome, so it isn't kept longer than needed.
async function fail(summaryId: string, error: string) {
  await dao.Summaries.update(summaryId, {
    status: "FAILED",
    error,
    transcript: null,
    completedAt: new Date(),
  });
}

async function enqueue(summaryId: string) {
  await lib.queue.add("summary", { summaryId }, { jobId: summaryId });
}

const SummaryService = {
  async create(userId: string, body: CreateSummaryBody) {
    if (body.id) {
      const existing = await dao.Summaries.findById(body.id);
      if (existing?.userId === userId) {
        if (existing.status === "PENDING") await enqueue(existing.id);
        return { summary: existing, created: false };
      }
      if (existing) {
        throw new ResourceExistsException("A summary with this id already exists");
      }
    }

    const event = await services.EventService.get(userId, body.event_id);
    if (!lib.recurrence.occursOn(event, body.occurrence_date)) {
      throw new UnprocessableEntityException("The event doesn't happen on occurrence_date");
    }

    const since = new Date(Date.now() - lib.time.DAY_MS);
    if ((await dao.Summaries.countSince(userId, since)) >= DAILY_LIMIT) {
      throw new TooManyRequestsException(
        `You can request up to ${DAILY_LIMIT} summaries a day`,
      );
    }

    const summary = await dao.Summaries.create({
      id: body.id,
      userId,
      eventId: event.id,
      occurrenceDate: lib.time.fromDateString(body.occurrence_date),
      transcript: body.transcript,
    }).catch(error => {
      if (isUniqueViolation(error)) {
        throw new ResourceExistsException("A summary with this id already exists");
      }
      throw error;
    });

    await enqueue(summary.id);
    return { summary, created: true };
  },

  async get(userId: string, id: string) {
    return await findOwnSummary(userId, id);
  },

  // Run by the summary worker. Throws when the job should be retried, and returns retryInMs when it
  // should wait longer than the queue's backoff allows.
  async process(
    summaryId: string,
    finalAttempt: boolean,
  ): Promise<{ retryInMs: number } | void> {
    const summary = await dao.Summaries.findById(summaryId);
    if (!summary || summary.status === "COMPLETED" || summary.status === "FAILED") return;

    const event = await dao.Events.findById(summary.eventId);
    if (!event || !summary.transcript) {
      return await fail(summaryId, "The event was deleted before it could be summarized");
    }

    await dao.Summaries.update(summaryId, { status: "PROCESSING" });

    let result: Awaited<ReturnType<typeof lib.ai.summarizeTranscript>>;
    try {
      result = await lib.ai.summarizeTranscript({
        transcript: summary.transcript,
        eventTitle: event.title,
        eventDescription: event.description,
        occurrenceDate: lib.time.toDateString(summary.occurrenceDate),
      });
    } catch (error) {
      // Topping up can take hours, so wait for it. After a day, fail so the transcript isn't kept.
      const waited = Date.now() - summary.createdAt.getTime();
      if (lib.ai.isOutOfCredits(error) && waited < CREDITS_MAX_WAIT_MS) {
        lib.logger.error(
          `Anthropic credit balance is too low. Summary ${summaryId} will retry in 15 minutes`,
        );
        await dao.Summaries.update(summaryId, { status: "PENDING" });
        return { retryInMs: CREDITS_RETRY_MS };
      }
      if (finalAttempt || !lib.ai.isRetryable(error)) {
        lib.logger.error(`Summary ${summaryId} failed`, error as Error);
        return await fail(summaryId, "The summary couldn't be created. Try again later");
      }
      await dao.Summaries.update(summaryId, { status: "PENDING" });
      throw error;
    }

    if (!result.ok) return await fail(summaryId, result.reason);
    if (!(await dao.Events.findById(event.id))) {
      return await fail(summaryId, "The event was deleted before it could be summarized");
    }

    const { title, content } = result;
    await dao.transaction(async tx => {
      const note = await dao.Notes.create(
        {
          userId: summary.userId,
          eventId: summary.eventId,
          occurrenceDate: summary.occurrenceDate,
          title,
          content,
          source: "ai_summary",
        },
        tx,
      );
      await dao.Summaries.update(
        summaryId,
        {
          status: "COMPLETED",
          noteId: note.id,
          transcript: null,
          error: null,
          completedAt: new Date(),
        },
        tx,
      );
    });
  },
};

export { SummaryService };

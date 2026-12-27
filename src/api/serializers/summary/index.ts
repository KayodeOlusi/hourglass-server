import { Summary } from "@prisma/client";

const SummarySerializer = {
  toPublic(summary: Summary) {
    return {
      id: summary.id,
      event_id: summary.eventId,
      occurrence_date: summary.occurrenceDate.toISOString().slice(0, 10),
      status: summary.status,
      error: summary.error,
      note_id: summary.noteId,
      created_at: summary.createdAt,
      completed_at: summary.completedAt,
    };
  },
};

export { SummarySerializer };

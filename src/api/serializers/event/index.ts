import { Event } from "@prisma/client";
import { Occurrence } from "../../../lib/pkg/recurrence";

const EventSerializer = {
  toPublic(event: Event) {
    return {
      id: event.id,
      title: event.title,
      description: event.description,
      event_link: event.eventLink,
      link_platform: event.linkPlatform,
      start_time: event.startTime,
      end_time: new Date(event.startTime.getTime() + event.durationMinutes * 60 * 1000),
      duration_minutes: event.durationMinutes,
      timezone: event.timezone,
      recurrence_rule: event.recurrenceRule,
      is_recurring: event.recurrenceRule !== null,
      reminder_minutes: event.reminderMinutes,
      created_at: event.createdAt,
      updated_at: event.updatedAt,
      deleted_at: event.deletedAt,
    };
  },

  // One entry on the Home screen: when this instance happens, plus the event it belongs to.
  toOccurrence(occurrence: Occurrence & { event: Event }) {
    return {
      occurrence_date: occurrence.occurrenceDate,
      starts_at: occurrence.startsAt,
      ends_at: occurrence.endsAt,
      event: EventSerializer.toPublic(occurrence.event),
    };
  },
};

export { EventSerializer };

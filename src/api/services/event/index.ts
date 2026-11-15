import { Event, LinkPlatform, UserSettings } from "@prisma/client";
import { lib } from "../../../lib";
import { dao } from "../../../db/dao";
import { isUniqueViolation } from "../../../db/dao/helpers";
import { Schedule } from "../../../lib/pkg/recurrence";
import {
  CreateEventBody,
  OccurrencesQuery,
  UpdateEventBody,
} from "../../../lib/validators/event";
import {
  BadRequestException,
  NotFoundException,
  ResourceExistsException,
  UnprocessableEntityException,
} from "../../../lib/errors";

const { DAY_MS } = lib.time;
const DEFAULT_RANGE_DAYS = 30;
const MAX_RANGE_DAYS = 366;
const DEFAULT_OCCURRENCE_LIMIT = 100;
// Rows are picked with this much slack each side: an occurrence can last a day, and FLOATING can move it by
// a zone offset. The exact range check happens after expansion.
const QUERY_MARGIN_MS = 2 * DAY_MS;

const PLATFORM_HOSTS: [LinkPlatform, string[]][] = [
  ["zoom", ["zoom.us", "zoom.com"]],
  ["meet", ["meet.google.com"]],
  ["teams", ["teams.microsoft.com", "teams.live.com"]],
  ["webex", ["webex.com"]],
];

function detectPlatform(link?: string | null): LinkPlatform | null {
  if (!link) return null;
  const host = new URL(link).hostname.toLowerCase();
  const match = PLATFORM_HOSTS.find(([, hosts]) =>
    hosts.some(known => host === known || host.endsWith(`.${known}`)),
  );
  return match ? match[0] : "other";
}

function scheduleColumns(schedule: Schedule) {
  if (!lib.recurrence.firstOccurrence(schedule)) {
    throw new UnprocessableEntityException(
      "recurrence_rule produces no occurrences on or after start_time",
    );
  }
  return {
    ...schedule,
    lastOccurrenceAt: lib.recurrence.lastOccurrence(schedule),
  };
}

function displayZone(event: Event, settings: UserSettings) {
  return settings.timezoneBehavior === "FLOATING"
    ? settings.timezone
    : event.timezone;
}

function normalizeRule(rule?: string | null) {
  return rule ? lib.recurrence.normalizeRule(rule) : null;
}

async function findOwnEvent(userId: string, id: string) {
  const event = await dao.Events.findById(id);
  if (!event || event.userId !== userId)
    throw new NotFoundException("Event not found");
  return event;
}

async function occurrencesBetween(userId: string, from: Date, to: Date) {
  const [settings, events] = await Promise.all([
    dao.UserSettings.findOrCreate(userId),
    dao.Events.findActiveBetween(
      userId,
      new Date(from.getTime() - QUERY_MARGIN_MS),
      new Date(to.getTime() + QUERY_MARGIN_MS),
    ),
  ]);

  return events
    .flatMap(event =>
      lib.recurrence
        .occurrencesBetween(event, from, to, displayZone(event, settings))
        .map(occurrence => ({ ...occurrence, event })),
    )
    .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime());
}

const EventService = {
  async create(userId: string, body: CreateEventBody) {
    if (body.id) {
      const existing = await dao.Events.findById(body.id, {
        withDeleted: true,
      });
      if (existing?.userId === userId && !existing.deletedAt)
        return { event: existing, created: false };
      if (existing)
        throw new ResourceExistsException(
          "An event with this id already exists",
        );
    }

    const settings = await dao.UserSettings.findOrCreate(userId);
    const schedule = scheduleColumns({
      startTime: new Date(body.start_time),
      durationMinutes:
        body.duration_minutes ?? settings.defaultEventDurationMinutes,
      timezone: body.timezone ?? settings.timezone,
      recurrenceRule: normalizeRule(body.recurrence_rule),
    });

    const event = await dao.Events.create({
      id: body.id,
      userId,
      title: body.title,
      description: body.description,
      eventLink: body.event_link,
      linkPlatform: detectPlatform(body.event_link),
      reminderMinutes:
        body.reminder_minutes === undefined
          ? settings.defaultReminderMinutes
          : body.reminder_minutes,
      ...schedule,
    }).catch(error => {
      if (isUniqueViolation(error))
        throw new ResourceExistsException(
          "An event with this id already exists",
        );
      throw error;
    });
    return { event, created: true };
  },

  async upsert(userId: string, body: CreateEventBody & { id: string }) {
    const existing = await dao.Events.findById(body.id, { withDeleted: true });
    if (!existing) return (await EventService.create(userId, body)).event;
    if (existing.userId !== userId) {
      throw new ResourceExistsException("An event with this id already exists");
    }
    if (existing.deletedAt) return existing;
    return await EventService.update(userId, body.id, body);
  },

  async list(userId: string) {
    return await dao.Events.findByUserId(userId);
  },

  async get(userId: string, id: string) {
    return await findOwnEvent(userId, id);
  },

  async update(userId: string, id: string, body: UpdateEventBody) {
    const event = await findOwnEvent(userId, id);

    const schedule = scheduleColumns({
      startTime: body.start_time ? new Date(body.start_time) : event.startTime,
      durationMinutes: body.duration_minutes ?? event.durationMinutes,
      timezone: body.timezone ?? event.timezone,
      recurrenceRule:
        body.recurrence_rule === undefined
          ? event.recurrenceRule
          : normalizeRule(body.recurrence_rule),
    });

    return await dao.Events.update(id, {
      title: body.title,
      description: body.description,
      reminderMinutes: body.reminder_minutes,
      ...(body.event_link !== undefined && {
        eventLink: body.event_link,
        linkPlatform: detectPlatform(body.event_link),
      }),
      ...schedule,
    });
  },

  async delete(userId: string, id: string) {
    await findOwnEvent(userId, id);
    await dao.Events.delete(id);
  },

  async deleteIfExists(userId: string, id: string) {
    const event = await dao.Events.findById(id);
    if (event?.userId === userId) await dao.Events.delete(id);
  },

  async occurrences(userId: string, query: OccurrencesQuery) {
    const from = query.from ? new Date(query.from) : new Date();
    const to = query.to
      ? new Date(query.to)
      : new Date(from.getTime() + DEFAULT_RANGE_DAYS * DAY_MS);

    if (to <= from) throw new BadRequestException("to must be after from");
    if (to.getTime() - from.getTime() > MAX_RANGE_DAYS * DAY_MS) {
      throw new BadRequestException(
        `The range can be at most ${MAX_RANGE_DAYS} days`,
      );
    }

    const occurrences = await occurrencesBetween(userId, from, to);
    return occurrences.slice(0, query.limit ?? DEFAULT_OCCURRENCE_LIMIT);
  },

  occurrencesBetween,
};

export { EventService };

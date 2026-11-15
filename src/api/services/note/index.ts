import { lib } from "../../../lib";
import { dao } from "../../../db/dao";
import { isUniqueViolation } from "../../../db/dao/helpers";
import {
  CreateNoteBody,
  ListNotesQuery,
  UpdateNoteBody,
} from "../../../lib/validators/note";
import {
  NotFoundException,
  ResourceExistsException,
  UnprocessableEntityException,
} from "../../../lib/errors";
import { services } from "../index";

const DEFAULT_PAGE_SIZE = 20;

function toDateColumn(date: string) {
  return new Date(`${date}T00:00:00.000Z`);
}

async function findOwnNote(userId: string, id: string) {
  const note = await dao.Notes.findById(id);
  if (!note || note.userId !== userId)
    throw new NotFoundException("Note not found");
  return note;
}

const NoteService = {
  async create(userId: string, body: CreateNoteBody) {
    if (body.id) {
      const existing = await dao.Notes.findById(body.id, { withDeleted: true });
      if (existing?.userId === userId && !existing.deletedAt)
        return { note: existing, created: false };
      if (existing)
        throw new ResourceExistsException("A note with this id already exists");
    }

    const event = await services.EventService.get(userId, body.event_id);
    if (!lib.recurrence.occursOn(event, body.occurrence_date)) {
      throw new UnprocessableEntityException(
        "The event doesn't happen on occurrence_date",
      );
    }

    const note = await dao.Notes.create({
      id: body.id,
      userId,
      eventId: event.id,
      occurrenceDate: toDateColumn(body.occurrence_date),
      title: body.title,
      content: body.content,
    }).catch(error => {
      if (isUniqueViolation(error))
        throw new ResourceExistsException("A note with this id already exists");
      throw error;
    });
    return { note, created: true };
  },

  async upsert(userId: string, body: CreateNoteBody & { id: string }) {
    const existing = await dao.Notes.findById(body.id, { withDeleted: true });
    if (!existing) return (await NoteService.create(userId, body)).note;
    if (existing.userId !== userId) {
      throw new ResourceExistsException("A note with this id already exists");
    }
    if (existing.deletedAt) return existing;
    return await dao.Notes.update(body.id, {
      title: body.title,
      content: body.content,
    });
  },

  async list(userId: string, query: ListNotesQuery) {
    const limit = query.limit ?? DEFAULT_PAGE_SIZE;
    const rows = await dao.Notes.findByUserId(userId, {
      eventId: query.event_id,
      occurrenceDate: query.occurrence_date
        ? toDateColumn(query.occurrence_date)
        : undefined,
      cursor: query.cursor,
      limit,
    });

    const notes = rows.slice(0, limit);
    return {
      notes,
      nextCursor: rows.length > limit ? notes[notes.length - 1].id : null,
    };
  },

  async get(userId: string, id: string) {
    return await findOwnNote(userId, id);
  },

  async update(userId: string, id: string, body: UpdateNoteBody) {
    await findOwnNote(userId, id);
    return await dao.Notes.update(id, {
      title: body.title,
      content: body.content,
    });
  },

  async delete(userId: string, id: string) {
    await findOwnNote(userId, id);
    await dao.Notes.delete(id);
  },

  async deleteIfExists(userId: string, id: string) {
    const note = await dao.Notes.findById(id);
    if (note?.userId === userId) await dao.Notes.delete(id);
  },
};

export { NoteService };

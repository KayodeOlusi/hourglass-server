import { Prisma } from "@prisma/client";
import { prisma } from "../../prisma/client";
import {
  changedAfter,
  excludeDeleted,
  FindOptions,
  isUuid,
  SyncPosition,
  syncOrder,
  Db,
} from "../helpers";

// The event's title rides along on every note: the notes list shows it as a tag.
const withEvent = { event: { select: { id: true, title: true } } } satisfies Prisma.NoteInclude;

type NoteWithEvent = Prisma.NoteGetPayload<{ include: typeof withEvent }>;

type NoteFilter = {
  eventId?: string;
  occurrenceDate?: Date;
  cursor?: string;
  limit: number;
};

const Notes = {
  async findById(id: string, options?: FindOptions) {
    if (!isUuid(id)) return null;
    return await prisma.note.findUnique({
      where: { id, ...excludeDeleted(options) },
      include: withEvent,
    });
  },
  // Newest edits first. Takes one extra row so the caller can tell whether another page exists.
  async findByUserId(userId: string, filter: NoteFilter) {
    return await prisma.note.findMany({
      where: {
        userId,
        deletedAt: null,
        eventId: filter.eventId,
        occurrenceDate: filter.occurrenceDate,
      },
      include: withEvent,
      orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
      take: filter.limit + 1,
      ...(filter.cursor && { cursor: { id: filter.cursor }, skip: 1 }),
    });
  },
  async findChanged(userId: string, after: SyncPosition | null, settledBefore: Date, limit: number) {
    return await prisma.note.findMany({
      where: { userId, ...changedAfter(after, settledBefore) },
      include: withEvent,
      orderBy: syncOrder,
      take: limit,
    });
  },
  async countByUserId(userId: string) {
    return await prisma.note.count({ where: { userId, deletedAt: null } });
  },
  async create(data: Prisma.NoteUncheckedCreateInput, db: Db = prisma) {
    return await db.note.create({ data, include: withEvent });
  },
  async update(id: string, data: Prisma.NoteUpdateInput) {
    return await prisma.note.update({ where: { id }, data, include: withEvent });
  },
  async delete(id: string) {
    return await prisma.note.update({ where: { id }, data: { deletedAt: new Date() } });
  },
};

export { Notes };
export type { NoteWithEvent };

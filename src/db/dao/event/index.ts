import { Prisma } from "@prisma/client";
import { prisma } from "../../prisma/client";
import {
  changedAfter,
  excludeDeleted,
  FindOptions,
  isUuid,
  SyncPosition,
  syncOrder,
} from "../helpers";

const Events = {
  async findById(id: string, options?: FindOptions) {
    if (!isUuid(id)) return null;
    return await prisma.event.findUnique({ where: { id, ...excludeDeleted(options) } });
  },
  async findByUserId(userId: string) {
    return await prisma.event.findMany({
      where: { userId, deletedAt: null },
      orderBy: { startTime: "asc" },
    });
  },
  // Events that can have an occurrence between `from` and `to`. Exact matching happens after RRULE expansion.
  async findActiveBetween(userId: string, from: Date, to: Date) {
    return await prisma.event.findMany({
      where: {
        userId,
        deletedAt: null,
        startTime: { lte: to },
        OR: [{ lastOccurrenceAt: null }, { lastOccurrenceAt: { gte: from } }],
      },
    });
  },
  async findChanged(userId: string, after: SyncPosition | null, settledBefore: Date, limit: number) {
    return await prisma.event.findMany({
      where: { userId, ...changedAfter(after, settledBefore) },
      orderBy: syncOrder,
      take: limit,
    });
  },
  async countByUserId(userId: string) {
    return await prisma.event.count({ where: { userId, deletedAt: null } });
  },
  async create(data: Prisma.EventUncheckedCreateInput) {
    return await prisma.event.create({ data });
  },
  async update(id: string, data: Prisma.EventUpdateInput) {
    return await prisma.event.update({ where: { id }, data });
  },
  // Its notes go with it: they belong to the event's occurrences and would point at nothing.
  async delete(id: string) {
    const now = new Date();

    return await prisma.$transaction([
      prisma.note.updateMany({ where: { eventId: id, deletedAt: null }, data: { deletedAt: now } }),
      prisma.event.update({ where: { id }, data: { deletedAt: now } }),
    ]);
  },
};

export { Events };

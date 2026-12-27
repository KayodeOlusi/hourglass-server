import { Prisma } from "@prisma/client";
import { prisma } from "../../prisma/client";
import { Db, isUuid } from "../helpers";

const Summaries = {
  async findById(id: string) {
    if (!isUuid(id)) return null;
    return await prisma.summary.findUnique({ where: { id } });
  },
  async countSince(userId: string, since: Date) {
    return await prisma.summary.count({
      where: { userId, createdAt: { gte: since } },
    });
  },
  async create(data: Prisma.SummaryUncheckedCreateInput) {
    return await prisma.summary.create({ data });
  },
  async update(
    id: string,
    data: Prisma.SummaryUncheckedUpdateInput,
    db: Db = prisma,
  ) {
    return await db.summary.update({ where: { id }, data });
  },
};

export { Summaries };

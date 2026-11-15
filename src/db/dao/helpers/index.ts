import { Prisma } from "@prisma/client";

type FindOptions = {
  withDeleted?: boolean;
};

// Either the shared client or the `tx` handed out by dao.transaction, so writes can join a transaction.
type Db = Prisma.TransactionClient;

// Getters skip soft-deleted rows unless the caller explicitly asks for them.
function excludeDeleted(options: FindOptions = {}) {
  return options.withDeleted ? {} : { deletedAt: null };
}

function isUniqueViolation(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002";
}

// Postgres rejects a malformed value for a uuid column with an error, so getters check first and
// treat a bad id from a URL like any id that doesn't exist.
function isUuid(value: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(value);
}

type SyncPosition = { updatedAt: Date; id: string };

// Rows (deleted ones too) after `after` in (updatedAt, id) order, up to `settledBefore`.
function changedAfter(after: SyncPosition | null, settledBefore: Date) {
  return {
    updatedAt: { lte: settledBefore },
    ...(after && {
      OR: [
        { updatedAt: { gt: after.updatedAt } },
        { updatedAt: after.updatedAt, id: { gt: after.id } },
      ],
    }),
  };
}

const syncOrder = [{ updatedAt: "asc" as const }, { id: "asc" as const }];

export { excludeDeleted, isUniqueViolation, isUuid, changedAfter, syncOrder };
export type { FindOptions, Db, SyncPosition };

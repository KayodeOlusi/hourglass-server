import { Event, UserSettings } from "@prisma/client";
import { ValidationError } from "yup";
import { lib } from "../../../lib";
import { dao } from "../../../db/dao";
import { isUuid, SyncPosition } from "../../../db/dao/helpers";
import { NoteWithEvent } from "../../../db/dao/note";
import { BadRequestException } from "../../../lib/errors";
import { EventValidatorSchema } from "../../../lib/validators/event";
import { NoteValidatorSchema } from "../../../lib/validators/note";
import { SyncBody, SyncValidatorSchema } from "../../../lib/validators/sync";
import { UserValidatorSchema } from "../../../lib/validators/user";
import { services } from "../index";

const SETTLE_MS = 5000;
const PAGE_SIZE = { events: 500, notes: 200 };
const VALIDATE = { abortEarly: false, stripUnknown: true };

type Cursor = { events: SyncPosition | null; notes: SyncPosition | null };

type ChangeResult = {
  table: string | null;
  id: string | null;
  status: "applied" | "deleted" | "rejected" | "failed";
  code?: number;
  error?: string;
  event?: Event;
  note?: NoteWithEvent;
  settings?: UserSettings;
};

function toPosition(raw: unknown): SyncPosition | null {
  if (raw === null) return null;
  if (
    !Array.isArray(raw) ||
    typeof raw[0] !== "string" ||
    typeof raw[1] !== "string" ||
    isNaN(Date.parse(raw[0])) ||
    !isUuid(raw[1])
  ) {
    throw new Error("Malformed cursor position");
  }
  return { updatedAt: new Date(raw[0]), id: raw[1] };
}

function decodeCursor(value?: string | null): Cursor {
  if (!value) return { events: null, notes: null };
  try {
    const raw = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
    return { events: toPosition(raw.events), notes: toPosition(raw.notes) };
  } catch {
    throw new BadRequestException(
      "Invalid sync cursor. Sync again without one to start over",
    );
  }
}

function encodeCursor(cursor: Cursor) {
  const position = (p: SyncPosition | null) =>
    p ? [p.updatedAt.toISOString(), p.id] : null;
  const raw = {
    events: position(cursor.events),
    notes: position(cursor.notes),
  };
  return Buffer.from(JSON.stringify(raw)).toString("base64url");
}

function lastPosition(rows: { updatedAt: Date; id: string }[]) {
  const last = rows.at(-1);
  return last ? { updatedAt: last.updatedAt, id: last.id } : null;
}

async function applyChange(
  userId: string,
  input: unknown,
): Promise<ChangeResult> {
  const raw = (input ?? {}) as { table?: unknown; id?: unknown };
  const base = {
    table: typeof raw.table === "string" ? raw.table : null,
    id: typeof raw.id === "string" ? raw.id : null,
  };

  try {
    const change = await SyncValidatorSchema.Change.validate(input, VALIDATE);
    const data = change.data ?? {};

    if (change.table === "settings") {
      if (change.action === "DELETE") return { ...base, status: "applied" };
      const body = await UserValidatorSchema.UpdateSettings.validate(
        data,
        VALIDATE,
      );
      const settings = await services.UserService.updateSettings(userId, body);
      return { ...base, status: "applied", settings };
    }

    const id = change.id;
    if (!id || !isUuid(id)) throw new BadRequestException("id must be a UUID");

    if (change.table === "events") {
      if (change.action === "DELETE") {
        await services.EventService.deleteIfExists(userId, id);
        return { ...base, status: "applied" };
      }
      const body = await EventValidatorSchema.Create.validate(data, VALIDATE);
      const event = await services.EventService.upsert(userId, { ...body, id });
      return {
        ...base,
        status: event.deletedAt ? "deleted" : "applied",
        event,
      };
    }

    if (change.action === "DELETE") {
      await services.NoteService.deleteIfExists(userId, id);
      return { ...base, status: "applied" };
    }
    const body = await NoteValidatorSchema.Create.validate(data, VALIDATE);
    const note = await services.NoteService.upsert(userId, { ...body, id });
    return { ...base, status: note.deletedAt ? "deleted" : "applied", note };
  } catch (error) {
    if (error instanceof ValidationError) {
      return {
        ...base,
        status: "rejected",
        code: 400,
        error: error.errors.join(", "),
      };
    }
    const code = (error as { code?: unknown }).code;
    if (error instanceof Error && typeof code === "number" && code < 500) {
      return { ...base, status: "rejected", code, error: error.message };
    }

    const detail =
      error instanceof Error ? (error.stack ?? error.message) : String(error);
    lib.logger.error(
      `Sync change failed (user ${userId}, ${base.table ?? "?"} ${base.id ?? "?"})\n${detail}`,
    );
    return {
      ...base,
      status: "failed",
      code: code === 503 ? 503 : 500,
      error: "Couldn't apply this change. Retry it on the next sync",
    };
  }
}

const SyncService = {
  async sync(userId: string, body: SyncBody) {
    const cursor = decodeCursor(body.cursor);
    await services.UserService.getProfile(userId);

    const results: ChangeResult[] = [];
    for (const change of body.changes)
      results.push(await applyChange(userId, change));

    const settledBefore = new Date(Date.now() - SETTLE_MS);
    const [events, notes, settings, user] = await Promise.all([
      dao.Events.findChanged(
        userId,
        cursor.events,
        settledBefore,
        PAGE_SIZE.events,
      ),
      dao.Notes.findChanged(
        userId,
        cursor.notes,
        settledBefore,
        PAGE_SIZE.notes,
      ),
      services.UserService.getSettings(userId),
      services.UserService.getProfile(userId),
    ]);

    return {
      results,
      events,
      notes,
      settings,
      user,
      cursor: encodeCursor({
        events: lastPosition(events) ?? cursor.events,
        notes: lastPosition(notes) ?? cursor.notes,
      }),
      hasMore:
        events.length === PAGE_SIZE.events || notes.length === PAGE_SIZE.notes,
    };
  },
};

export { SyncService };
export type { ChangeResult };

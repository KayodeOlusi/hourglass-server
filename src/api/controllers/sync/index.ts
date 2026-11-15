import { Request, Response } from "express";
import { services } from "../../services";
import { ChangeResult } from "../../services/sync";
import { ApiBuilders } from "../../builders";
import { serializers } from "../../serializers";
import { handleError } from "../../../utils/handlers";
import { HttpStatusCodes } from "../../../typings/enums/http-codes";

function serializeResult({ event, note, settings, ...result }: ChangeResult) {
  const record = event
    ? serializers.EventSerializer.toPublic(event)
    : note
      ? serializers.NoteSerializer.toPublic(note)
      : settings
        ? serializers.UserSettingsSerializer.toPublic(settings)
        : undefined;
  return { ...result, record };
}

const syncController = {
  async sync(req: Request, res: Response) {
    try {
      const sync = await services.SyncService.sync(res.locals.user.id, req.body);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Synced successfully",
        data: {
          results: sync.results.map(serializeResult),
          events: sync.events.map(serializers.EventSerializer.toPublic),
          notes: sync.notes.map(serializers.NoteSerializer.toPublic),
          settings: serializers.UserSettingsSerializer.toPublic(sync.settings),
          user: serializers.UserSerializer.toPublic(sync.user),
          cursor: sync.cursor,
          has_more: sync.hasMore,
        },
      });
    } catch (e) {
      return handleError(e, res);
    }
  },
};

export { syncController };

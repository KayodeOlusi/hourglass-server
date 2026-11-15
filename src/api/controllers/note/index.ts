import { Request, Response } from "express";
import { services } from "../../services";
import { ApiBuilders } from "../../builders";
import { serializers } from "../../serializers";
import { handleError } from "../../../utils/handlers";
import { HttpStatusCodes } from "../../../typings/enums/http-codes";

const noteController = {
  async create(req: Request, res: Response) {
    try {
      const { note, created } = await services.NoteService.create(res.locals.user.id, req.body);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: created ? HttpStatusCodes.RESOURCE_CREATED : HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: created ? "Note created successfully" : "Note already exists",
        data: serializers.NoteSerializer.toPublic(note),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async list(req: Request, res: Response) {
    try {
      const { notes, nextCursor } = await services.NoteService.list(res.locals.user.id, res.locals.query);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Notes fetched successfully",
        data: {
          notes: notes.map(serializers.NoteSerializer.toPublic),
          next_cursor: nextCursor,
        },
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async get(req: Request, res: Response) {
    try {
      const note = await services.NoteService.get(res.locals.user.id, req.params.id as string);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Note fetched successfully",
        data: serializers.NoteSerializer.toPublic(note),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const note = await services.NoteService.update(
        res.locals.user.id,
        req.params.id as string,
        req.body,
      );

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Note updated successfully",
        data: serializers.NoteSerializer.toPublic(note),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async delete(req: Request, res: Response) {
    try {
      await services.NoteService.delete(res.locals.user.id, req.params.id as string);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Note deleted successfully",
        data: null,
      });
    } catch (e) {
      return handleError(e, res);
    }
  },
};

export { noteController };

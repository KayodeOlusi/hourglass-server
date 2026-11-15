import { Request, Response } from "express";
import { services } from "../../services";
import { ApiBuilders } from "../../builders";
import { serializers } from "../../serializers";
import { handleError } from "../../../utils/handlers";
import { HttpStatusCodes } from "../../../typings/enums/http-codes";

const eventController = {
  async create(req: Request, res: Response) {
    try {
      const { event, created } = await services.EventService.create(res.locals.user.id, req.body);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: created ? HttpStatusCodes.RESOURCE_CREATED : HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: created ? "Event created successfully" : "Event already exists",
        data: serializers.EventSerializer.toPublic(event),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async list(req: Request, res: Response) {
    try {
      const events = await services.EventService.list(res.locals.user.id);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Events fetched successfully",
        data: events.map(serializers.EventSerializer.toPublic),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async occurrences(req: Request, res: Response) {
    try {
      const occurrences = await services.EventService.occurrences(res.locals.user.id, res.locals.query);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Occurrences fetched successfully",
        data: occurrences.map(serializers.EventSerializer.toOccurrence),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async get(req: Request, res: Response) {
    try {
      const event = await services.EventService.get(res.locals.user.id, req.params.id as string);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Event fetched successfully",
        data: serializers.EventSerializer.toPublic(event),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async update(req: Request, res: Response) {
    try {
      const event = await services.EventService.update(
        res.locals.user.id,
        req.params.id as string,
        req.body,
      );

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Event updated successfully",
        data: serializers.EventSerializer.toPublic(event),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async delete(req: Request, res: Response) {
    try {
      await services.EventService.delete(res.locals.user.id, req.params.id as string);

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Event deleted successfully",
        data: null,
      });
    } catch (e) {
      return handleError(e, res);
    }
  },
};

export { eventController };

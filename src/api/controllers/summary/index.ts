import { Request, Response } from "express";
import { services } from "../../services";
import { ApiBuilders } from "../../builders";
import { serializers } from "../../serializers";
import { handleError } from "../../../utils/handlers";
import { HttpStatusCodes } from "../../../typings/enums/http-codes";

const summaryController = {
  async create(req: Request, res: Response) {
    try {
      const { summary, created } = await services.SummaryService.create(
        res.locals.user.id,
        req.body,
      );

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: created ? HttpStatusCodes.ACCEPTED : HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: created ? "Summary requested" : "Summary already requested",
        data: serializers.SummarySerializer.toPublic(summary),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },

  async get(req: Request, res: Response) {
    try {
      const summary = await services.SummaryService.get(
        res.locals.user.id,
        req.params.id as string,
      );

      return ApiBuilders.buildResponse(res, {
        status: true,
        code: HttpStatusCodes.SUCCESSFUL_REQUEST,
        message: "Summary fetched successfully",
        data: serializers.SummarySerializer.toPublic(summary),
      });
    } catch (e) {
      return handleError(e, res);
    }
  },
};

export { summaryController };

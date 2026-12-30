import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getParam } from "../../shared/params.js";
import {
  followUpCreateSchema,
  followUpListQuerySchema,
  followUpRescheduleSchema,
  followUpUpdateSchema
} from "./schemas.js";
import {
  cancelFollowUp,
  completeFollowUp,
  createFollowUp,
  getFollowUp,
  listFollowUps,
  rescheduleFollowUp,
  updateFollowUp
} from "./service.js";

export const followUpsRouter = Router();

followUpsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = followUpListQuerySchema.parse(req.query);
    res.json({ followUps: await listFollowUps(query) });
  })
);

followUpsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = followUpCreateSchema.parse(req.body);
    res.status(201).json({ followUp: await createFollowUp(body) });
  })
);

followUpsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ followUp: await getFollowUp(getParam(req, "id")) });
  })
);

followUpsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = followUpUpdateSchema.parse(req.body);
    res.json({ followUp: await updateFollowUp(getParam(req, "id"), body) });
  })
);

followUpsRouter.patch(
  "/:id/complete",
  asyncHandler(async (req, res) => {
    res.json({ followUp: await completeFollowUp(getParam(req, "id")) });
  })
);

followUpsRouter.patch(
  "/:id/reschedule",
  asyncHandler(async (req, res) => {
    const body = followUpRescheduleSchema.parse(req.body);
    res.json({ followUp: await rescheduleFollowUp(getParam(req, "id"), body) });
  })
);

followUpsRouter.patch(
  "/:id/cancel",
  asyncHandler(async (req, res) => {
    res.json({ followUp: await cancelFollowUp(getParam(req, "id")) });
  })
);

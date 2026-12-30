import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { activityQuerySchema } from "./schemas.js";
import { listActivities } from "./service.js";

export const activityRouter = Router();

activityRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = activityQuerySchema.parse(req.query);
    res.json({ activity: await listActivities(query) });
  })
);

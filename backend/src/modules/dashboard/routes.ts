import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getDashboard } from "./service.js";

export const dashboardRouter = Router();

dashboardRouter.get(
  "/",
  asyncHandler(async (_req, res) => {
    res.json(await getDashboard());
  })
);

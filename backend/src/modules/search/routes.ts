import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { searchQuerySchema } from "./schemas.js";
import { searchCrm } from "./service.js";

export const searchRouter = Router();

searchRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = searchQuerySchema.parse(req.query);
    res.json(await searchCrm(query.q));
  })
);

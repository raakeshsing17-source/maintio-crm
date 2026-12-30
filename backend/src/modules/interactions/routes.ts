import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getParam } from "../../shared/params.js";
import { interactionCreateSchema, interactionListQuerySchema, interactionUpdateSchema } from "./schemas.js";
import {
  createInteraction,
  deleteInteraction,
  getInteraction,
  listInteractions,
  updateInteraction
} from "./service.js";

export const interactionsRouter = Router();

interactionsRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = interactionListQuerySchema.parse(req.query);
    res.json({ interactions: await listInteractions(query) });
  })
);

interactionsRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = interactionCreateSchema.parse(req.body);
    res.status(201).json({ interaction: await createInteraction(body) });
  })
);

interactionsRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ interaction: await getInteraction(getParam(req, "id")) });
  })
);

interactionsRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = interactionUpdateSchema.parse(req.body);
    res.json({ interaction: await updateInteraction(getParam(req, "id"), body) });
  })
);

interactionsRouter.delete(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ interaction: await deleteInteraction(getParam(req, "id")) });
  })
);

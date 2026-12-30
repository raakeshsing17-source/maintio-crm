import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getParam } from "../../shared/params.js";
import {
  opportunityCreateSchema,
  opportunityListQuerySchema,
  opportunityStageSchema,
  opportunityUpdateSchema
} from "./schemas.js";
import {
  archiveOpportunity,
  createOpportunity,
  getOpportunity,
  listOpportunities,
  updateOpportunity,
  updateOpportunityStage
} from "./service.js";

export const opportunitiesRouter = Router();

opportunitiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = opportunityListQuerySchema.parse(req.query);
    res.json({ opportunities: await listOpportunities(query) });
  })
);

opportunitiesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = opportunityCreateSchema.parse(req.body);
    res.status(201).json({ opportunity: await createOpportunity(body) });
  })
);

opportunitiesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ opportunity: await getOpportunity(getParam(req, "id")) });
  })
);

opportunitiesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = opportunityUpdateSchema.parse(req.body);
    res.json({ opportunity: await updateOpportunity(getParam(req, "id"), body) });
  })
);

opportunitiesRouter.patch(
  "/:id/stage",
  asyncHandler(async (req, res) => {
    const body = opportunityStageSchema.parse(req.body);
    res.json({ opportunity: await updateOpportunityStage(getParam(req, "id"), body) });
  })
);

opportunitiesRouter.patch(
  "/:id/archive",
  asyncHandler(async (req, res) => {
    res.json({ opportunity: await archiveOpportunity(getParam(req, "id")) });
  })
);

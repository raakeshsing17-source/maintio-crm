import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getParam } from "../../shared/params.js";
import { personCreateSchema, personListQuerySchema, personUpdateSchema } from "./schemas.js";
import { archivePerson, createPerson, getPerson, listPeople, restorePerson, updatePerson } from "./service.js";

export const peopleRouter = Router();

peopleRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = personListQuerySchema.parse(req.query);
    res.json({ people: await listPeople(query) });
  })
);

peopleRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = personCreateSchema.parse(req.body);
    res.status(201).json({ person: await createPerson(body) });
  })
);

peopleRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ person: await getPerson(getParam(req, "id")) });
  })
);

peopleRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = personUpdateSchema.parse(req.body);
    res.json({ person: await updatePerson(getParam(req, "id"), body) });
  })
);

peopleRouter.patch(
  "/:id/archive",
  asyncHandler(async (req, res) => {
    res.json({ person: await archivePerson(getParam(req, "id")) });
  })
);

peopleRouter.patch(
  "/:id/restore",
  asyncHandler(async (req, res) => {
    res.json({ person: await restorePerson(getParam(req, "id")) });
  })
);

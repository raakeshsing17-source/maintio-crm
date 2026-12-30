import { Router } from "express";
import { asyncHandler } from "../../shared/async-handler.js";
import { getParam } from "../../shared/params.js";
import {
  companyCreateSchema,
  companyFacilitySchema,
  companyFacilityUpdateSchema,
  companyListQuerySchema,
  companyUpdateSchema
} from "./schemas.js";
import {
  archiveCompany,
  createCompany,
  createCompanyFacility,
  getCompany,
  listCompanies,
  restoreCompany,
  updateCompany,
  updateCompanyFacility
} from "./service.js";

export const companiesRouter = Router();

companiesRouter.get(
  "/",
  asyncHandler(async (req, res) => {
    const query = companyListQuerySchema.parse(req.query);
    res.json({ companies: await listCompanies(query) });
  })
);

companiesRouter.post(
  "/",
  asyncHandler(async (req, res) => {
    const body = companyCreateSchema.parse(req.body);
    res.status(201).json({ company: await createCompany(body) });
  })
);

companiesRouter.post(
  "/:id/sub-companies",
  asyncHandler(async (req, res) => {
    const body = companyCreateSchema.parse({ ...req.body, parentCompanyId: getParam(req, "id") });
    res.status(201).json({ company: await createCompany(body) });
  })
);

companiesRouter.post(
  "/:id/facilities",
  asyncHandler(async (req, res) => {
    const body = companyFacilitySchema.parse(req.body);
    res.status(201).json({ facility: await createCompanyFacility(getParam(req, "id"), body) });
  })
);

companiesRouter.patch(
  "/:id/facilities/:facilityId",
  asyncHandler(async (req, res) => {
    const body = companyFacilityUpdateSchema.parse(req.body);
    res.json({ facility: await updateCompanyFacility(getParam(req, "id"), getParam(req, "facilityId"), body) });
  })
);

companiesRouter.get(
  "/:id",
  asyncHandler(async (req, res) => {
    res.json({ company: await getCompany(getParam(req, "id")) });
  })
);

companiesRouter.patch(
  "/:id",
  asyncHandler(async (req, res) => {
    const body = companyUpdateSchema.parse(req.body);
    res.json({ company: await updateCompany(getParam(req, "id"), body) });
  })
);

companiesRouter.patch(
  "/:id/archive",
  asyncHandler(async (req, res) => {
    res.json({ company: await archiveCompany(getParam(req, "id")) });
  })
);

companiesRouter.patch(
  "/:id/restore",
  asyncHandler(async (req, res) => {
    res.json({ company: await restoreCompany(getParam(req, "id")) });
  })
);

import { z } from "zod";
import { booleanQuery, optionalString } from "../../shared/validation.js";

export const companyCreateSchema = z.object({
  parentCompanyId: optionalString,
  name: z.string().trim().min(1),
  website: optionalString,
  industry: optionalString,
  location: optionalString,
  notes: optionalString
});

export const companyUpdateSchema = companyCreateSchema.partial();

export const companyFacilitySchema = z.object({
  name: z.string().trim().min(1),
  location: optionalString,
  implementationStatus: z.enum(["not_started", "planned", "pilot", "implemented", "on_hold"]).default("not_started"),
  notes: optionalString
});

export const companyFacilityUpdateSchema = companyFacilitySchema.partial();

export const companyListQuerySchema = z.object({
  search: optionalString,
  industry: optionalString,
  location: optionalString,
  includeArchived: booleanQuery
});

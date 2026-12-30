import { OpportunityStage, OpportunityStatus } from "@prisma/client";
import { z } from "zod";
import { optionalDate, optionalString } from "../../shared/validation.js";

export const opportunityCreateSchema = z.object({
  companyId: z.string().min(1),
  mainPersonId: optionalString,
  productService: z.string().trim().min(1),
  dealValue: z.coerce.number().nonnegative().optional(),
  currency: z.string().trim().min(1).default("INR"),
  stage: z.nativeEnum(OpportunityStage).optional(),
  probability: z.coerce.number().int().min(0).max(100).optional(),
  expectedCloseDate: optionalDate,
  notes: optionalString,
  status: z.nativeEnum(OpportunityStatus).optional()
});

export const opportunityUpdateSchema = opportunityCreateSchema.omit({ companyId: true }).partial();

export const opportunityStageSchema = z.object({
  stage: z.nativeEnum(OpportunityStage),
  probability: z.coerce.number().int().min(0).max(100).optional(),
  status: z.nativeEnum(OpportunityStatus).optional()
});

export const opportunityListQuerySchema = z.object({
  search: optionalString,
  companyId: optionalString,
  stage: z.nativeEnum(OpportunityStage).optional(),
  status: z.nativeEnum(OpportunityStatus).optional()
});

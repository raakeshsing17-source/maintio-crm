import { ContactStatus, DecisionLevel } from "@prisma/client";
import { z } from "zod";
import { booleanQuery, optionalString } from "../../shared/validation.js";

export const personCreateSchema = z.object({
  companyId: z.string().min(1),
  name: z.string().trim().min(1),
  designation: optionalString,
  department: optionalString,
  phone: optionalString,
  phoneNumbers: z.array(z.string().trim().min(1).max(100)).max(10).optional(),
  whatsapp: optionalString,
  email: optionalString,
  linkedin: optionalString,
  decisionLevel: z.nativeEnum(DecisionLevel).optional(),
  contactStatus: z.nativeEnum(ContactStatus).optional(),
  notes: optionalString
});

export const personUpdateSchema = personCreateSchema.omit({ companyId: true }).partial();

export const personListQuerySchema = z.object({
  search: optionalString,
  companyId: optionalString,
  decisionLevel: z.nativeEnum(DecisionLevel).optional(),
  contactStatus: z.nativeEnum(ContactStatus).optional(),
  includeArchived: booleanQuery
});

import { InteractionType } from "@prisma/client";
import { z } from "zod";
import { optionalDate, optionalString, requiredDate } from "../../shared/validation.js";
import { followUpCreateSchema } from "../follow-ups/schemas.js";

export const interactionCreateSchema = z.object({
  companyId: z.string().min(1),
  completeFollowUpId: optionalString,
  personId: optionalString,
  date: requiredDate.default(() => new Date()),
  type: z.nativeEnum(InteractionType),
  subject: optionalString,
  notes: optionalString,
  outcome: optionalString,
  nextFollowUp: followUpCreateSchema.omit({ companyId: true, personId: true, interactionId: true }).optional()
});

export const interactionUpdateSchema = interactionCreateSchema
  .omit({ companyId: true, nextFollowUp: true, completeFollowUpId: true })
  .partial();

export const interactionListQuerySchema = z.object({
  companyId: optionalString,
  personId: optionalString,
  type: z.nativeEnum(InteractionType).optional(),
  from: optionalDate,
  to: optionalDate
});

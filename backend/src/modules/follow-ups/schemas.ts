import { FollowUpPriority, FollowUpStatus } from "@prisma/client";
import { z } from "zod";
import { optionalString, requiredDate } from "../../shared/validation.js";

export const followUpCreateSchema = z.object({
  companyId: z.string().min(1),
  personId: optionalString,
  interactionId: optionalString,
  actionRequired: z.string().trim().min(1),
  dueDate: requiredDate,
  priority: z.nativeEnum(FollowUpPriority).optional(),
  status: z.nativeEnum(FollowUpStatus).optional(),
  notes: optionalString
});

export const followUpUpdateSchema = followUpCreateSchema
  .omit({ companyId: true, interactionId: true })
  .extend({ status: z.nativeEnum(FollowUpStatus).optional() })
  .partial();

export const followUpListQuerySchema = z.object({
  view: z.enum(["today", "overdue", "upcoming", "completed", "all"]).default("all"),
  priority: z.nativeEnum(FollowUpPriority).optional(),
  companyId: optionalString,
  personId: optionalString
});

export const followUpRescheduleSchema = z.object({
  dueDate: requiredDate
});

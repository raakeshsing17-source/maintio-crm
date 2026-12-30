import { ActivityType } from "@prisma/client";
import { z } from "zod";
import { optionalDate, optionalString } from "../../shared/validation.js";

export const activityQuerySchema = z.object({
  companyId: optionalString,
  personId: optionalString,
  type: z.nativeEnum(ActivityType).optional(),
  from: optionalDate,
  to: optionalDate
});

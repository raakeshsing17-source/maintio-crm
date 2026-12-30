import { z } from "zod";

export const communicationProviderSchema = z.enum(["whatsapp", "telegram", "email"]);

export const listMessagesQuerySchema = z.object({
  provider: communicationProviderSchema.optional(),
  direction: z.enum(["outbound", "inbound"]).optional(),
  companyId: z.string().optional(),
  personId: z.string().optional(),
  search: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(50)
});

export const sendMessageSchema = z.object({
  provider: communicationProviderSchema,
  to: z.string().trim().min(1),
  subject: z.string().trim().max(200).optional(),
  body: z.string().trim().min(1).max(4000),
  companyId: z.string().optional(),
  personId: z.string().optional(),
  dryRun: z.boolean().optional().default(false)
});

export const whatsappWebhookSchema = z.object({}).passthrough();
export const telegramWebhookSchema = z.object({}).passthrough();

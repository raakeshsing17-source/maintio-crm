import { Router } from "express";
import { prisma } from "../../db.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { requireAuth } from "../../shared/auth.js";
import { HttpError } from "../../shared/errors.js";
import { env } from "../../shared/env.js";
import { logActivity } from "../activity/service.js";
import { getProviderReadiness, sendWithProvider } from "./providers.js";
import { listMessagesQuerySchema, sendMessageSchema, telegramWebhookSchema, whatsappWebhookSchema } from "./schemas.js";

export const communicationsRouter = Router();

communicationsRouter.get(
  "/status",
  asyncHandler(async (_req, res) => {
    res.json(getProviderReadiness());
  })
);

communicationsRouter.get(
  "/messages",
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = listMessagesQuerySchema.parse(req.query);
    const search = query.search?.trim();

    const messages = await prisma.communicationMessage.findMany({
      where: {
        provider: query.provider,
        direction: query.direction,
        companyId: query.companyId,
        personId: query.personId,
        OR: search
          ? [
              { body: { contains: search, mode: "insensitive" } },
              { subject: { contains: search, mode: "insensitive" } },
              { to: { contains: search, mode: "insensitive" } },
              { from: { contains: search, mode: "insensitive" } }
            ]
          : undefined
      },
      include: {
        company: { select: { id: true, name: true } },
        person: { select: { id: true, name: true, designation: true } }
      },
      orderBy: { createdAt: "desc" },
      take: query.limit
    });

    res.json({ messages });
  })
);

communicationsRouter.post(
  "/send",
  requireAuth,
  asyncHandler(async (req, res) => {
    const body = sendMessageSchema.parse(req.body);
    const dryRun = body.dryRun || !env.COMMUNICATION_SEND_ENABLED;

    if (body.companyId) await assertCompanyExists(body.companyId);
    if (body.personId) await assertPersonExists(body.personId);

    const message = await prisma.communicationMessage.create({
      data: {
        provider: body.provider,
        direction: "outbound",
        status: dryRun ? "dry_run" : "queued",
        to: body.to,
        from: getConfiguredSender(body.provider),
        subject: body.subject,
        body: body.body,
        companyId: body.companyId,
        personId: body.personId
      }
    });

    if (dryRun) {
      res.status(201).json({ message, dryRun: true, sent: false });
      return;
    }

    try {
      const result = await sendWithProvider(body);
      const sentMessage = await prisma.communicationMessage.update({
        where: { id: message.id },
        data: {
          status: "sent",
          providerMessageId: result.providerMessageId,
          providerPayload: result.raw as object,
          sentAt: new Date()
        }
      });

      await logActivity({
        type: "communication_message_sent",
        title: `${readableProvider(body.provider)} message sent`,
        description: body.subject ?? body.body.slice(0, 120),
        companyId: body.companyId,
        personId: body.personId
      });

      res.status(201).json({ message: sentMessage, dryRun: false, sent: true });
    } catch (error) {
      const failedMessage = await prisma.communicationMessage.update({
        where: { id: message.id },
        data: {
          status: "failed",
          errorMessage: error instanceof Error ? error.message : "Provider send failed."
        }
      });
      res.status(502).json({ error: failedMessage.errorMessage, message: failedMessage, sent: false });
    }
  })
);

communicationsRouter.get(
  "/webhooks/whatsapp",
  asyncHandler(async (req, res) => {
    const mode = req.query["hub.mode"];
    const token = req.query["hub.verify_token"];
    const challenge = req.query["hub.challenge"];

    if (!env.WHATSAPP_VERIFY_TOKEN) throw new HttpError(501, "WhatsApp webhook verify token is not configured.");
    if (mode === "subscribe" && token === env.WHATSAPP_VERIFY_TOKEN && typeof challenge === "string") {
      res.status(200).send(challenge);
      return;
    }

    throw new HttpError(403, "WhatsApp webhook verification failed.");
  })
);

communicationsRouter.post(
  "/webhooks/whatsapp",
  asyncHandler(async (req, res) => {
    const payload = whatsappWebhookSchema.parse(req.body);
    const inboundMessages = extractWhatsappMessages(payload);

    for (const item of inboundMessages) {
      const message = await prisma.communicationMessage.create({
        data: {
          provider: "whatsapp",
          direction: "inbound",
          status: "received",
          from: item.from,
          to: env.WHATSAPP_PHONE_NUMBER_ID,
          body: item.body,
          providerMessageId: item.id,
          providerPayload: payload,
          receivedAt: new Date(item.timestamp ? Number(item.timestamp) * 1000 : Date.now())
        }
      });
      await logInboundActivity("whatsapp", message.body);
    }

    res.json({ received: inboundMessages.length });
  })
);

communicationsRouter.post(
  "/webhooks/telegram",
  asyncHandler(async (req, res) => {
    if (env.TELEGRAM_WEBHOOK_SECRET) {
      const secret = req.header("x-telegram-bot-api-secret-token");
      if (secret !== env.TELEGRAM_WEBHOOK_SECRET) throw new HttpError(403, "Telegram webhook secret token mismatch.");
    }

    const payload = telegramWebhookSchema.parse(req.body);
    const inbound = extractTelegramMessage(payload);
    if (!inbound) {
      res.json({ received: 0 });
      return;
    }

    await prisma.communicationMessage.create({
      data: {
        provider: "telegram",
        direction: "inbound",
        status: "received",
        from: inbound.from,
        to: inbound.chatId,
        body: inbound.body,
        providerMessageId: inbound.id,
        providerPayload: payload,
        receivedAt: inbound.date ? new Date(inbound.date * 1000) : new Date()
      }
    });
    await logInboundActivity("telegram", inbound.body);

    res.json({ received: 1 });
  })
);

async function assertCompanyExists(companyId: string) {
  const company = await prisma.company.findUnique({ where: { id: companyId }, select: { id: true } });
  if (!company) throw new HttpError(404, "Company not found.");
}

async function assertPersonExists(personId: string) {
  const person = await prisma.person.findUnique({ where: { id: personId }, select: { id: true } });
  if (!person) throw new HttpError(404, "Person not found.");
}

function getConfiguredSender(provider: "whatsapp" | "telegram" | "email") {
  if (provider === "whatsapp") return env.WHATSAPP_PHONE_NUMBER_ID;
  if (provider === "telegram") return env.TELEGRAM_BOT_TOKEN ? "telegram-bot" : undefined;
  return env.SMTP_FROM_EMAIL;
}

function extractWhatsappMessages(payload: any) {
  const entries = Array.isArray(payload.entry) ? payload.entry : [];
  return entries.flatMap((entry: any) =>
    (entry.changes ?? []).flatMap((change: any) =>
      (change.value?.messages ?? [])
        .filter((message: any) => message.type === "text" && message.text?.body)
        .map((message: any) => ({
          id: message.id ? String(message.id) : undefined,
          from: message.from ? String(message.from) : undefined,
          body: String(message.text.body),
          timestamp: message.timestamp
        }))
    )
  );
}

function extractTelegramMessage(payload: any) {
  const message = payload.message ?? payload.edited_message ?? payload.channel_post;
  const text = message?.text ?? message?.caption;
  if (!message || !text) return undefined;

  return {
    id: message.message_id ? String(message.message_id) : undefined,
    from: message.from?.username ?? message.from?.id?.toString(),
    chatId: message.chat?.id?.toString(),
    body: String(text),
    date: typeof message.date === "number" ? message.date : undefined
  };
}

async function logInboundActivity(provider: "whatsapp" | "telegram", body: string) {
  await logActivity({
    type: "communication_message_received",
    title: `${readableProvider(provider)} message received`,
    description: body.slice(0, 120)
  });
}

function readableProvider(provider: "whatsapp" | "telegram" | "email") {
  if (provider === "whatsapp") return "WhatsApp";
  if (provider === "telegram") return "Telegram";
  return "Email";
}



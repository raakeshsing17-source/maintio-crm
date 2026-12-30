import crypto from "node:crypto";
import { Router } from "express";
import { prisma } from "../../db.js";
import { asyncHandler } from "../../shared/async-handler.js";
import { HttpError } from "../../shared/errors.js";
import { env } from "../../shared/env.js";
import { logActivity } from "../activity/service.js";
import { telegramWebhookSchema, whatsappWebhookSchema } from "./schemas.js";

export const communicationsWebhookRouter = Router();

communicationsWebhookRouter.get(
  "/whatsapp",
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

communicationsWebhookRouter.post(
  "/whatsapp",
  asyncHandler(async (req, res) => {
    verifyWhatsappSignature(req.body, req.header("x-hub-signature-256"));
    const payload = whatsappWebhookSchema.parse(req.body);
    const inboundMessages = extractWhatsappMessages(payload);

    for (const item of inboundMessages) {
      await prisma.communicationMessage.create({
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
      await logInboundActivity("whatsapp", item.body);
    }

    res.json({ received: inboundMessages.length });
  })
);

communicationsWebhookRouter.post(
  "/telegram",
  asyncHandler(async (req, res) => {
    if (!env.TELEGRAM_WEBHOOK_SECRET) throw new HttpError(501, "Telegram webhook secret is not configured.");
    const secret = req.header("x-telegram-bot-api-secret-token");
    if (secret !== env.TELEGRAM_WEBHOOK_SECRET) throw new HttpError(403, "Telegram webhook secret token mismatch.");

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

function verifyWhatsappSignature(payload: unknown, signatureHeader?: string) {
  if (!env.WHATSAPP_APP_SECRET) throw new HttpError(501, "WhatsApp app secret is not configured.");
  if (!signatureHeader?.startsWith("sha256=")) throw new HttpError(403, "WhatsApp signature is missing.");

  const expected = `sha256=${crypto.createHmac("sha256", env.WHATSAPP_APP_SECRET).update(JSON.stringify(payload)).digest("hex")}`;
  const received = signatureHeader;
  const expectedBuffer = Buffer.from(expected);
  const receivedBuffer = Buffer.from(received);
  if (expectedBuffer.length !== receivedBuffer.length || !crypto.timingSafeEqual(expectedBuffer, receivedBuffer)) {
    throw new HttpError(403, "WhatsApp signature verification failed.");
  }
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
    title: `${provider === "whatsapp" ? "WhatsApp" : "Telegram"} message received`,
    description: body.slice(0, 120)
  });
}

import nodemailer from "nodemailer";
import { env } from "../../shared/env.js";

type Provider = "whatsapp" | "telegram" | "email";

type SendInput = {
  provider: Provider;
  to: string;
  subject?: string;
  body: string;
};

type SendResult = {
  providerMessageId?: string;
  raw: unknown;
};

export function getProviderReadiness() {
  return {
    sendEnabled: env.COMMUNICATION_SEND_ENABLED,
    authConfigured: Boolean(env.AUTH_ADMIN_USERNAME && env.AUTH_ADMIN_PASSWORD && env.AUTH_SESSION_SECRET),
    providers: {
      whatsapp: {
        configured: Boolean(env.WHATSAPP_ACCESS_TOKEN && env.WHATSAPP_PHONE_NUMBER_ID),
        webhookVerificationConfigured: Boolean(env.WHATSAPP_VERIFY_TOKEN),
        requiredEnv: ["WHATSAPP_ACCESS_TOKEN", "WHATSAPP_PHONE_NUMBER_ID", "WHATSAPP_VERIFY_TOKEN"]
      },
      telegram: {
        configured: Boolean(env.TELEGRAM_BOT_TOKEN),
        webhookVerificationConfigured: Boolean(env.TELEGRAM_WEBHOOK_SECRET),
        requiredEnv: ["TELEGRAM_BOT_TOKEN", "TELEGRAM_WEBHOOK_SECRET"]
      },
      email: {
        configured: Boolean(env.SMTP_HOST && env.SMTP_PORT && env.SMTP_FROM_EMAIL),
        webhookVerificationConfigured: false,
        requiredEnv: ["SMTP_HOST", "SMTP_PORT", "SMTP_SECURE", "SMTP_USER", "SMTP_PASS", "SMTP_FROM_EMAIL", "SMTP_FROM_NAME"]
      }
    }
  };
}

export async function sendWithProvider(input: SendInput): Promise<SendResult> {
  if (input.provider === "whatsapp") return sendWhatsapp(input);
  if (input.provider === "telegram") return sendTelegram(input);
  return sendEmail(input);
}

async function sendWhatsapp(input: SendInput): Promise<SendResult> {
  if (!env.WHATSAPP_ACCESS_TOKEN || !env.WHATSAPP_PHONE_NUMBER_ID) {
    throw new Error("WhatsApp Cloud API credentials are not configured.");
  }

  const response = await fetch(`https://graph.facebook.com/${env.WHATSAPP_GRAPH_VERSION}/${env.WHATSAPP_PHONE_NUMBER_ID}/messages`, {
    body: JSON.stringify({
      messaging_product: "whatsapp",
      recipient_type: "individual",
      to: normalizePhone(input.to),
      type: "text",
      text: { preview_url: false, body: input.body }
    }),
    headers: {
      Authorization: `Bearer ${env.WHATSAPP_ACCESS_TOKEN}`,
      "Content-Type": "application/json"
    },
    method: "POST"
  });
  const raw = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(readProviderError(raw, `WhatsApp send failed with ${response.status}`));

  return { providerMessageId: raw.messages?.[0]?.id, raw };
}

async function sendTelegram(input: SendInput): Promise<SendResult> {
  if (!env.TELEGRAM_BOT_TOKEN) throw new Error("Telegram bot token is not configured.");

  const response = await fetch(`https://api.telegram.org/bot${env.TELEGRAM_BOT_TOKEN}/sendMessage`, {
    body: JSON.stringify({ chat_id: input.to, text: input.body, disable_web_page_preview: true }),
    headers: { "Content-Type": "application/json" },
    method: "POST"
  });
  const raw = await response.json().catch(() => ({}));
  if (!response.ok || raw.ok === false) throw new Error(readProviderError(raw, `Telegram send failed with ${response.status}`));

  return { providerMessageId: raw.result?.message_id ? String(raw.result.message_id) : undefined, raw };
}

async function sendEmail(input: SendInput): Promise<SendResult> {
  if (!env.SMTP_HOST || !env.SMTP_PORT || !env.SMTP_FROM_EMAIL) {
    throw new Error("SMTP credentials are not configured.");
  }

  const transporter = nodemailer.createTransport({
    host: env.SMTP_HOST,
    port: env.SMTP_PORT,
    secure: env.SMTP_SECURE,
    auth: env.SMTP_USER && env.SMTP_PASS ? { user: env.SMTP_USER, pass: env.SMTP_PASS } : undefined,
    disableFileAccess: true,
    disableUrlAccess: true
  });
  const from = env.SMTP_FROM_NAME ? `${quoteDisplayName(env.SMTP_FROM_NAME)} <${env.SMTP_FROM_EMAIL}>` : env.SMTP_FROM_EMAIL;
  const info = await transporter.sendMail({
    from,
    to: input.to,
    subject: input.subject ?? "Message from Maintio CRM",
    text: input.body
  });

  return { providerMessageId: typeof info.messageId === "string" ? info.messageId : undefined, raw: info };
}

function normalizePhone(value: string) {
  return value.replace(/[^0-9]/g, "");
}

function quoteDisplayName(value: string) {
  return `"${value.replace(/["\\]/g, "")}"`;
}

function readProviderError(raw: any, fallback: string) {
  return raw?.error?.message ?? raw?.description ?? raw?.message ?? fallback;
}

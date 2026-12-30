import crypto from "node:crypto";
import type { NextFunction, Request, RequestHandler, Response } from "express";
import { z } from "zod";
import { HttpError } from "./errors.js";
import { env } from "./env.js";

const TOKEN_TTL_SECONDS = 8 * 60 * 60;
const ROLE_ADMIN = "admin" as const;

const tokenPayloadSchema = z.object({
  exp: z.number(),
  iat: z.number(),
  role: z.literal(ROLE_ADMIN),
  sub: z.string().min(1)
});

type AuthUser = {
  role: typeof ROLE_ADMIN;
  username: string;
};

declare global {
  namespace Express {
    interface Request {
      auth?: AuthUser;
    }
  }
}

function base64UrlEncode(value: string | Buffer) {
  return Buffer.from(value).toString("base64url");
}

function getAuthSecret() {
  if (!env.AUTH_SESSION_SECRET) {
    throw new HttpError(503, "Local admin auth is not configured. Set AUTH_ADMIN_USERNAME, AUTH_ADMIN_PASSWORD, and AUTH_SESSION_SECRET.");
  }

  return env.AUTH_SESSION_SECRET;
}

function signPayload(payload: string) {
  return crypto.createHmac("sha256", getAuthSecret()).update(payload).digest("base64url");
}

function safeEqual(left: string, right: string) {
  const leftBuffer = Buffer.from(left);
  const rightBuffer = Buffer.from(right);

  if (leftBuffer.length !== rightBuffer.length) return false;
  return crypto.timingSafeEqual(leftBuffer, rightBuffer);
}

function validateAgentApiKey(value: string) {
  return Boolean(env.CRM_AGENT_API_KEY && safeEqual(value, env.CRM_AGENT_API_KEY));
}

export function isAuthConfigured() {
  return Boolean(env.AUTH_ADMIN_USERNAME && env.AUTH_ADMIN_PASSWORD && env.AUTH_SESSION_SECRET);
}

export function createAdminSessionToken(username: string) {
  const now = Math.floor(Date.now() / 1000);
  const payload = base64UrlEncode(
    JSON.stringify({
      exp: now + TOKEN_TTL_SECONDS,
      iat: now,
      role: ROLE_ADMIN,
      sub: username
    })
  );
  const signature = signPayload(payload);

  return `${payload}.${signature}`;
}

export function verifySessionToken(token: string): AuthUser {
  const [payload, signature, extra] = token.split(".");
  if (!payload || !signature || extra) {
    throw new HttpError(401, "Invalid session token");
  }

  const expectedSignature = signPayload(payload);
  if (!safeEqual(signature, expectedSignature)) {
    throw new HttpError(401, "Invalid session token");
  }

  let parsedPayload: unknown;
  try {
    parsedPayload = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
  } catch {
    throw new HttpError(401, "Invalid session token");
  }

  const data = tokenPayloadSchema.parse(parsedPayload);
  const now = Math.floor(Date.now() / 1000);
  if (data.exp <= now) {
    throw new HttpError(401, "Session expired");
  }

  return { role: data.role, username: data.sub };
}

export function validateAdminCredentials(username: string, password: string) {
  const adminUsername = env.AUTH_ADMIN_USERNAME;
  const adminPassword = env.AUTH_ADMIN_PASSWORD;

  if (!adminUsername || !adminPassword || !env.AUTH_SESSION_SECRET) return false;

  return safeEqual(username, adminUsername) && safeEqual(password, adminPassword);
}

export const requireAuth: RequestHandler = (req: Request, _res: Response, next: NextFunction) => {
  const agentKey = req.header("x-crm-agent-key");
  if (agentKey && validateAgentApiKey(agentKey)) {
    req.auth = { role: ROLE_ADMIN, username: "crm-agent" };
    next();
    return;
  }
  if (!isAuthConfigured()) {
    next(new HttpError(503, "Local admin auth is not configured. Set AUTH_ADMIN_USERNAME, AUTH_ADMIN_PASSWORD, and AUTH_SESSION_SECRET."));
    return;
  }

  const header = req.header("authorization") ?? "";
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) {
    next(new HttpError(401, "Authentication required"));
    return;
  }

  try {
    req.auth = verifySessionToken(match[1]);
    next();
  } catch (error) {
    next(error);
  }
};

export const requireAdmin: RequestHandler = (req, _res, next) => {
  if (req.auth?.role !== ROLE_ADMIN) {
    next(new HttpError(403, "Admin access required"));
    return;
  }

  next();
};





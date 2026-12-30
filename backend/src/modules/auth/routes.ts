import { Router } from "express";
import { z } from "zod";
import { asyncHandler } from "../../shared/async-handler.js";
import { createAdminSessionToken, isAuthConfigured, requireAuth, validateAdminCredentials } from "../../shared/auth.js";
import { HttpError } from "../../shared/errors.js";

const loginSchema = z.object({
  password: z.string().min(1),
  username: z.string().min(1)
});

export const authRouter = Router();

authRouter.post(
  "/login",
  asyncHandler(async (req, res) => {
    const body = loginSchema.parse(req.body);

    if (!isAuthConfigured()) {
      throw new HttpError(503, "Local admin auth is not configured. Set AUTH_ADMIN_USERNAME, AUTH_ADMIN_PASSWORD, and AUTH_SESSION_SECRET.");
    }

    if (!validateAdminCredentials(body.username, body.password)) {
      throw new HttpError(401, "Invalid username or password");
    }

    res.json({
      token: createAdminSessionToken(body.username),
      user: {
        role: "admin",
        username: body.username
      }
    });
  })
);

authRouter.get("/me", requireAuth, (req, res) => {
  res.json({ user: req.auth });
});


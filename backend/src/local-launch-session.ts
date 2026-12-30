import { createAdminSessionToken, isAuthConfigured } from "./shared/auth.js";
import { env } from "./shared/env.js";

if (!isAuthConfigured()) {
  throw new Error("Local admin authentication is not configured.");
}

const session = {
  token: createAdminSessionToken(env.AUTH_ADMIN_USERNAME!),
  user: { role: "admin", username: env.AUTH_ADMIN_USERNAME! }
};

process.stdout.write(new URLSearchParams({ "maintio-session": JSON.stringify(session) }).toString());

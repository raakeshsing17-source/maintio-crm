import cors from "cors";
import express from "express";
import helmet from "helmet";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { activityRouter } from "./modules/activity/routes.js";
import { authRouter } from "./modules/auth/routes.js";
import { companiesRouter } from "./modules/companies/routes.js";
import { communicationsRouter } from "./modules/communications/routes.js";
import { communicationsWebhookRouter } from "./modules/communications/webhooks.js";
import { dataRouter } from "./modules/data/routes.js";
import { dashboardRouter } from "./modules/dashboard/routes.js";
import { followUpsRouter } from "./modules/follow-ups/routes.js";
import { importsRouter } from "./modules/imports/routes.js";
import { interactionsRouter } from "./modules/interactions/routes.js";
import { opportunitiesRouter } from "./modules/opportunities/routes.js";
import { peopleRouter } from "./modules/people/routes.js";
import { searchRouter } from "./modules/search/routes.js";
import { workbenchRouter } from "./modules/workbench/routes.js";
import { requireAuth } from "./shared/auth.js";
import { errorHandler, notFoundHandler } from "./shared/errors.js";
import { env } from "./shared/env.js";

export const app = express();
const frontendDistPath = fileURLToPath(new URL("../../../frontend/dist", import.meta.url));

app.use(helmet());
app.use(cors({ origin: env.FRONTEND_ORIGIN }));
app.use(express.json({ limit: "6mb" }));

app.get("/health", (_req, res) => {
  res.json({ status: "ok", service: "maintio-crm-backend" });
});

app.use("/api/auth", authRouter);
app.use("/api/communications/webhooks", communicationsWebhookRouter);
app.use("/api", requireAuth);
app.use("/api/dashboard", dashboardRouter);
app.use("/api/companies", companiesRouter);
app.use("/api/people", peopleRouter);
app.use("/api/interactions", interactionsRouter);
app.use("/api/follow-ups", followUpsRouter);
app.use("/api/opportunities", opportunitiesRouter);
app.use("/api/activity", activityRouter);
app.use("/api/search", searchRouter);
app.use("/api/imports", importsRouter);
app.use("/api/workbench", workbenchRouter);
app.use("/api/communications", communicationsRouter);
app.use("/api/data", dataRouter);

app.use("/api", notFoundHandler);
app.use(express.static(frontendDistPath));
app.get("*", (_req, res) => {
  res.sendFile(path.join(frontendDistPath, "index.html"));
});

app.use(notFoundHandler);
app.use(errorHandler);

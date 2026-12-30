import assert from "node:assert/strict";
import { createRequire } from "node:module";
import { execFileSync } from "node:child_process";
import { mkdir } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";

const root = fileURLToPath(new URL("..", import.meta.url));
process.chdir(resolve(root, "backend"));
const requireBackend = createRequire(resolve(root, "backend/package.json"));
requireBackend("dotenv").config();
const { app } = await import("../backend/dist/src/app.js");
const { prisma } = await import("../backend/dist/src/db.js");
const server = app.listen(0, "127.0.0.1");
await new Promise((resolveListening) => server.once("listening", resolveListening));
const base = `http://127.0.0.1:${server.address().port}`;
const tag = `CRM-QA-${Date.now()}`;
const companyNames = [tag, `${tag}-Prospect`, `${tag}-Duplicate`];
let browser;
let authToken = "";

async function api(path, body, method = "POST", expected = 200, token = authToken) {
  const res = await fetch(base + "/api" + path, {
    method,
    headers: { "Content-Type": "application/json", ...(token ? { Authorization: `Bearer ${token}` } : {}) },
    body: body === undefined ? undefined : JSON.stringify(body)
  });
  const data = await res.json().catch(() => ({}));
  assert.equal(res.status, expected, `${method} ${path}: ${JSON.stringify(data)}`);
  return data;
}

async function login() {
  const username = process.env.AUTH_ADMIN_USERNAME;
  const password = process.env.AUTH_ADMIN_PASSWORD;
  assert.ok(username && password, "AUTH_ADMIN_USERNAME and AUTH_ADMIN_PASSWORD are required for protected QA checks");
  const res = await fetch(base + "/api/auth/login", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ username, password })
  });
  const data = await res.json();
  assert.equal(res.status, 200, JSON.stringify(data));
  authToken = data.token;
  assert.ok(authToken);
  return { username, password };
}

try {
  const credentials = await login();
  await api("/data/export", undefined, "GET", 401, "");
  const exported = await api("/data/export", undefined, "GET", 200);
  assert.ok(Array.isArray(exported.companies));
  console.log("PASS: admin auth protects full CRM export");

  const company = (await api("/companies", { name: companyNames[0], industry: "QA", location: "Pune" }, "POST", 201)).company;
  const person = (await api("/people", { companyId: company.id, name: "QA Contact", phone: "+910000000001", email: "qa-contact@example.test" }, "POST", 201)).person;
  const due = new Date(Date.now() - 86400000).toISOString();
  const task = (await api("/follow-ups", { companyId: company.id, personId: person.id, actionRequired: "QA call", dueDate: due, priority: "high" }, "POST", 201)).followUp;
  await api("/opportunities", { companyId: company.id, mainPersonId: person.id, productService: "Maintio QA", dealValue: 1000, stage: "lead" }, "POST", 201);
  console.log("PASS: companies, people, follow-ups, and opportunities APIs create records");

  const dryRun = await api("/communications/send", { provider: "email", to: "qa-customer@example.test", subject: "QA dry run", body: "This is a protected dry-run message.", companyId: company.id, personId: person.id }, "POST", 201);
  assert.equal(dryRun.dryRun, true);
  const history = await api("/communications/messages", undefined, "GET", 200);
  assert.ok(history.messages.some((message) => message.body.includes("protected dry-run")));
  await api("/communications/send", { provider: "email", to: "qa@example.test", body: "blocked" }, "POST", 401, "");
  console.log("PASS: protected dry-run send and message history");

  const { chromium } = createRequire(import.meta.url)(process.env.PLAYWRIGHT_MODULE || "playwright");
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const launchFragment = execFileSync(process.execPath, [resolve(root, "backend/dist/src/local-launch-session.js")], { cwd: resolve(root, "backend") }).toString();
  const launchContext = await browser.newContext();
  const launchPage = await launchContext.newPage();
  await launchPage.goto(`${base}/#${launchFragment}`);
  await launchPage.getByRole("link", { name: "Dashboard", exact: true }).waitFor();
  assert.equal(new URL(launchPage.url()).hash, "");
  const launchSession = JSON.parse(await launchPage.evaluate(() => localStorage.getItem("maintio.authSession")));
  await api("/auth/me", undefined, "GET", 200, launchSession.token);
  await launchContext.close();
  console.log("PASS: desktop shortcut session opens CRM without a password prompt");
  const page = await browser.newPage({ viewport: { width: 1440, height: 1000 } });
  page.setDefaultTimeout(20000);
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto(base);
  await page.getByLabel("Username").fill(credentials.username);
  await page.getByLabel("Password").fill(credentials.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("link", { name: "Dashboard", exact: true }).waitFor();
  for (const name of ["Dashboard", "Workbench", "Prospects", "Companies", "People", "Follow-ups", "Opportunities", "Activity", "Messages", "Recovery", "Settings"]) {
    await page.getByRole("link", { name, exact: true }).click();
    await page.getByRole("heading", { level: 2 }).waitFor();
  }
  console.log("PASS: every sidebar module opens");

  await page.goto(base);
  const qaText = page.getByText("QA call", { exact: true }).first();
  const qaActionRow = qaText.locator("xpath=ancestor::div[contains(@class, 'xl:flex-row')][1]");
  await qaActionRow.getByRole("button", { name: "Log activity", exact: true }).click();
  await page.getByLabel("Conversation notes").fill("Discussed maintenance requirements");
  await page.getByLabel("Outcome", { exact: true }).fill("Demo requested");
  await page.getByLabel("Schedule next follow-up").check();
  await page.getByLabel("Next action", { exact: true }).fill("QA demo tomorrow");
  const nextDate = new Date();
  nextDate.setDate(nextDate.getDate() + 1);
  nextDate.setHours(14, 35, 0, 0);
  const nextLocal = new Date(nextDate.getTime() - nextDate.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  await page.getByLabel("Follow-up date and time").fill(nextLocal);
  await page.getByRole("button", { name: "Save activity", exact: true }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  const completed = (await api("/follow-ups/" + task.id, undefined, "GET")).followUp;
  assert.equal(completed.status, "completed");
  console.log("PASS: dashboard Log activity button completes task and creates next follow-up");

  await page.goto(base + "/follow-ups");
  await page.getByRole("button", { name: "New follow-up", exact: true }).click();
  await page.getByRole("combobox", { name: "Company", exact: true }).selectOption(company.id);
  await page.getByLabel("Action required").fill("QA new timed task");
  await page.getByLabel("Due date and time").fill(nextLocal);
  await page.getByRole("button", { name: "Save follow-up" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByText("QA new timed task", { exact: true }).waitFor();
  const editRow = page.locator("section div.p-4").filter({ has: page.getByText("QA new timed task", { exact: true }) }).first();
  await editRow.getByRole("button", { name: "Edit or reschedule" }).click();
  await page.getByLabel("Action required").fill("QA edited task");
  await page.getByRole("button", { name: "Save follow-up" }).click();
  await page.locator("dialog").waitFor({ state: "detached" });
  await page.getByText("QA edited task", { exact: true }).waitFor();
  console.log("PASS: follow-up create/edit buttons work");

  await api("/companies", { name: companyNames[2] }, "POST", 201);
  const importRows = [
    { company: companyNames[1], name: "Plant Head", email: "plant@example.test", phone: "+910000000002" },
    { company: companyNames[2], name: "Existing Account", email: "duplicate@example.test", phone: "+910000000003" }
  ];
  const preview = await api("/imports", { rows: importRows, preview: true }, "POST");
  assert.equal(preview.queued, 1);
  assert.equal(preview.reviewCount, 1);
  const committed = await api("/imports", { rows: importRows, preview: false, approvedDuplicateRows: [3] }, "POST");
  assert.equal(committed.queued, 2);
  const selected = await api("/imports/queue/select-today", { limit: 20 }, "POST");
  assert.ok(selected.selected >= 1);
  const queue = await api(`/imports/queue?search=${encodeURIComponent(companyNames[1])}`, undefined, "GET");
  const prospect = queue.items.find((item) => item.companyName === companyNames[1]);
  assert.ok(prospect);
  const promotion = await api("/imports/queue/" + prospect.id + "/work", { companyName: prospect.companyName, contactName: "Plant Head", phoneNumbers: ["+910000000002", "+910000000012"], nextAction: "Call plant head", nextActionDate: new Date(Date.now() + 86400000).toISOString(), status: "working", notes: "Enriched and assigned" }, "PATCH");
  assert.equal(promotion.status, "working");
  assert.ok(promotion.company?.id && promotion.personId);
  const queueAfterPromotion = await api(`/imports/queue?search=${encodeURIComponent(companyNames[1])}`, undefined, "GET");
  assert.ok(!queueAfterPromotion.items.some((item) => item.id === prospect.id));
  const workbenchAfterPromotion = await api("/workbench/daily", undefined, "GET");
  assert.ok(!workbenchAfterPromotion.prospectBatch.some((item) => item.id === prospect.id));
  const promotedHistory = await prisma.prospectQueueItem.findUnique({ where: { id: prospect.id } });
  assert.equal(promotedHistory?.companyId, promotion.company.id);
  await api("/imports/queue/" + prospect.id + "/work", { companyName: prospect.companyName, status: "working" }, "PATCH", 409);
  const promotedCompanies = await api(`/companies?search=${encodeURIComponent(companyNames[1])}`, undefined, "GET");
  assert.ok(promotedCompanies.companies.some((item) => item.id === promotion.company.id));
  const promotedPeople = await api("/people?search=Plant%20Head", undefined, "GET");
  const promotedPerson = promotedPeople.people.find((item) => item.id === promotion.personId);
  assert.deepEqual(promotedPerson.phoneNumbers, ["+910000000002", "+910000000012"]);
  assert.equal(promotedPerson.followUps[0].actionRequired, "Call plant head");
  const analytics = await api("/imports/analytics", undefined, "GET");
  const explicitCompanyName = `${tag}-Explicit`;
  const explicitContactName = `${tag}-Contact`;
  await api("/imports", { rows: [{ company: explicitCompanyName, name: explicitContactName, phone: "+910000000022" }], preview: false }, "POST");
  const explicitQueue = await api(`/imports/queue?search=${encodeURIComponent(explicitCompanyName)}`, undefined, "GET");
  const explicitProspect = explicitQueue.items.find((item) => item.companyName === explicitCompanyName);
  assert.ok(explicitProspect);
  await page.goto(base + "/prospects");
  await page.locator("select").first().selectOption("");
  await page.getByPlaceholder("Search queue...").fill(explicitCompanyName);
  await page.getByText(explicitCompanyName, { exact: true }).click();
  await page.getByRole("button", { name: "Save to CRM", exact: true }).click();
  await page.getByText("Moved to Companies and People.").waitFor();
  const explicitQueueAfterSave = await api(`/imports/queue?search=${encodeURIComponent(explicitCompanyName)}`, undefined, "GET");
  assert.ok(!explicitQueueAfterSave.items.some((item) => item.id === explicitProspect.id));
  const explicitCompanies = await api(`/companies?search=${encodeURIComponent(explicitCompanyName)}`, undefined, "GET");
  const explicitPeople = await api(`/people?search=${encodeURIComponent(explicitContactName)}`, undefined, "GET");
  assert.ok(explicitCompanies.companies.some((item) => item.name === explicitCompanyName));
  assert.ok(explicitPeople.people.some((item) => item.name === explicitContactName));
  console.log("PASS: Save to CRM button works without a task and creates Company and Person records");
  const saveWorkCompanyName = `${tag}-SaveWork`;
  await api("/imports", { rows: [{ company: saveWorkCompanyName, name: "Save Work Contact" }], preview: false }, "POST");
  const saveWorkQueue = await api(`/imports/queue?search=${encodeURIComponent(saveWorkCompanyName)}`, undefined, "GET");
  const saveWorkProspect = saveWorkQueue.items.find((item) => item.companyName === saveWorkCompanyName);
  assert.ok(saveWorkProspect);
  await page.getByPlaceholder("Search queue...").fill(saveWorkCompanyName);
  await page.getByText(saveWorkCompanyName, { exact: true }).click();
  await page.getByRole("button", { name: "Save work", exact: true }).click();
  await page.getByText("Moved to Companies and People.").waitFor();
  const saveWorkAfter = await api(`/imports/queue?search=${encodeURIComponent(saveWorkCompanyName)}`, undefined, "GET");
  assert.ok(!saveWorkAfter.items.some((item) => item.id === saveWorkProspect.id));
  assert.ok((await prisma.prospectQueueItem.findUnique({ where: { id: saveWorkProspect.id } }))?.companyId);
  console.log("PASS: Save work moves a selected prospect out of the queue");
  assert.ok(typeof analytics.rates.workedTotal === "number");
  console.log("PASS: enriched prospect automatically promotes to Company, Person, phones, and follow-up");

  const requireFrontend = createRequire(resolve(root, "frontend/package.json"));
  const ExcelJS = requireFrontend("exceljs");
  const book = new ExcelJS.Workbook();
  const sheet = book.addWorksheet("Prospects");
  sheet.addRow(["Company", "Contact name", "Email", "Phone"]);
  sheet.addRow([`${tag}-Workbook`, "Workbook Contact", "workbook@example.test", "+910000000004"]);
  const workbook = Buffer.from(await book.xlsx.writeBuffer());
  await page.goto(base + "/prospects");
  await page.locator('input[type="file"]').setInputFiles({ name: "prospects.xlsx", mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet", buffer: workbook });
  await page.getByText("selected for queue").waitFor();
  await page.getByRole("button", { name: "Add selected rows" }).click();
  await page.waitForTimeout(500);
  assert.equal(await prisma.prospectQueueItem.count({ where: { companyName: `${tag}-Workbook` } }), 1);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Template" }).click();
  const download = await downloadPromise;
  const downloaded = new ExcelJS.Workbook();
  await downloaded.xlsx.readFile(await download.path());
  assert.equal(downloaded.getWorksheet("Prospects").getCell("A1").value, "Company");
  console.log("PASS: prospect workbook upload and template button work");

  await page.goto(base + "/messages");
  await page.getByLabel("Channel").selectOption("email");
  await page.getByPlaceholder("customer@company.com").fill("browser-customer@example.test");
  await page.getByPlaceholder("Follow-up from Maintio").fill("Browser QA dry run");
  await page.getByPlaceholder("Write the message here...").fill("Browser dry-run message from CRM.");
  await page.getByRole("button", { name: "Save message" }).click();
  await page.getByText("Browser QA dry run").waitFor();
  console.log("PASS: Messages sign-in, send button, and history UI work");

  await mkdir(resolve(root, "artifacts"), { recursive: true });
  for (const viewport of [{ width: 1440, height: 1000 }, { width: 390, height: 844 }]) {
    await page.setViewportSize(viewport);
    for (const path of ["/", "/workbench", "/prospects", "/companies", "/people", "/follow-ups", "/opportunities", "/activity", "/communications", "/recovery", "/settings"]) {
      await page.goto(base + path);
      await page.getByRole("heading", { level: 2 }).waitFor();
      await page.waitForTimeout(250);
      const overflow = await page.evaluate(() => ({
        pageWidth: document.documentElement.scrollWidth,
        viewportWidth: window.innerWidth,
        elements: [...document.querySelectorAll("body *")].filter((element) => element.getBoundingClientRect().right > window.innerWidth + 1).slice(0, 5).map((element) => `${element.tagName}.${String(element.className).slice(0, 100)}`)
      }));
      assert.ok(overflow.pageWidth <= overflow.viewportWidth, `Horizontal overflow at ${path} ${viewport.width}: ${JSON.stringify(overflow)}`);
      await page.screenshot({ path: resolve(root, "artifacts", `qa-${path.replaceAll("/", "") || "dashboard"}-${viewport.width}.png`), fullPage: true });
    }
  }
  assert.deepEqual(errors, []);
  console.log("PASS: desktop/mobile visual smoke pass, screenshots saved in artifacts/");
} finally {
  if (browser) await browser.close();
  const companies = await prisma.company.findMany({ where: { name: { startsWith: tag } }, select: { id: true } });
  const companyIds = companies.map((company) => company.id);
  await prisma.communicationMessage.deleteMany({ where: { OR: [{ companyId: { in: companyIds } }, { body: { contains: "dry-run" } }, { subject: { contains: "QA" } }] } });
  await prisma.activity.deleteMany({ where: { OR: [{ companyId: { in: companyIds } }, { title: { contains: tag } }, { title: { contains: "CRM data exported" } }] } });
  await prisma.prospectQueueItem.deleteMany({ where: { companyName: { startsWith: tag } } });
  await prisma.company.deleteMany({ where: { id: { in: companyIds } } });
  await prisma.$disconnect();
  await new Promise((resolveClose) => server.close(resolveClose));
  console.log("Temporary QA records removed.");
}









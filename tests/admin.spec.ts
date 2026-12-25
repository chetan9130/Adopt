import { test, expect } from "@playwright/test";
import { buildReport, csv } from "../lib/admin-report";

const BELLA = "10000000-0000-4000-8000-000000000005"; // Private owner (account 2)
const ORG = "00000000-0000-4000-9000-000000000001";

test("administrators control listings, shelters, text and applications, within limits", async ({ request }) => {
  const post = async (body: any, status = 200) => {
    const r = await request.post("/api/platform", { data: body });
    expect(r.status(), JSON.stringify(body) + " " + (await r.text())).toBe(status);
  };
  const as = (role: number) => post({ action: "demo", role });
  const get = async (view = "") => (await request.get("/api/platform" + (view && "?view=" + view))).json();
  await as(1);
  await post({ action: "apply", pet: BELLA, message: "Hello" });
  const bella = (await get()).pets.find((p: any) => p.id === BELLA);
  const edit = { ...bella, action: "listing", asAdmin: true, name: "Bella Rose", fee: 0, submit: true };
  const orgEdit = { action: "orgProfile", id: ORG, name: "Second Chance", description: "New text" };
  // Neither members, other shelters nor moderators get administrator powers.
  for (const role of [1, 3, 5]) {
    await as(role);
    await post(edit, 403);
    await post({ action: "siteSettings", hero_title: "Hacked" }, 403);
    await post({ action: "userEdit", id: "00000000-0000-4000-8000-000000000002", display_name: "X" }, 403);
    if (role !== 3) await post(orgEdit, 403);
  }
  await as(5);
  const app = (await get("admin")).applications.find((a: any) => a.pet === BELLA).id;
  await post({ action: "shortlist", id: app }, 409);
  await as(4);
  await post(edit);
  await post(orgEdit);
  await post({ action: "siteSettings", hero_title: "Meet your match", "page:/faq": "## New question\n\nNew answer", "page:/nope": "x" });
  await as(0);
  const site = await get();
  expect(site.pets.find((p: any) => p.id === BELLA)).toMatchObject({ name: "Bella Rose", status: "available" });
  expect(site.organizations[0].description).toBe("New text");
  expect(site.settings["page:/nope"]).toBeUndefined();
  expect(await (await request.get("/faq")).text()).toContain("New answer");
  expect(await (await request.get("/")).text()).toContain("Meet your match");
  // Acting for the caregiver
  await as(4);
  await post({ action: "shortlist", id: app });
  await post({ action: "meeting", id: app, meeting: new Date(Date.now() + 86400000).toISOString(), details: "Vet clinic" });
  await as(5);
  await post({ action: "confirm", id: app }, 409); // moderators cannot act for the applicant
  await as(4);
  await post({ action: "confirm", id: app });
  await post({ action: "accept", id: app });
  await post({ action: "signAgreement", id: app, name: "Admin", consent: true }, 403);
  await post({ action: "handover", id: app }, 409);
  for (const role of [1, 2]) {
    await as(role);
    await post({ action: "signAgreement", id: app, name: "Person", consent: true });
  }
  await as(4);
  await post({ action: "handover", id: app });
  const admin = await get("admin");
  expect(admin.adoptions.some((a: any) => a.pet === BELLA)).toBe(true);
  expect(admin.audit.some((a: any) => a.details === "completed (by administrator)")).toBe(true);
  expect((await request.get("/api/deliver")).status()).toBe(403);
  expect((await request.post("/api/deliver", { data: {}, headers: { origin: "https://evil.example" } })).status()).toBe(403);
  expect((await request.post("/api/deliver", { data: {} })).status()).toBe(200);
});

test("administrators add shelters, pets and applications and run each process", async ({ request }) => {
  const post = async (body: any, status = 200) => {
    const r = await request.post("/api/platform", { data: body });
    expect(r.status(), JSON.stringify(body) + " " + (await r.text())).toBe(status);
  };
  const as = (role: number) => post({ action: "demo", role });
  const get = async (view = "") => (await request.get("/api/platform" + (view && "?view=" + view))).json();
  await as(4);
  const emails = Object.fromEntries((await get("admin")).users.map((u: any) => [u.id.slice(-1), u.email]));
  const shelter = { action: "organization", asAdmin: true, name: "Harbor Rescue", description: "Coastal rescue", owner_email: emails[2] };
  const pet = {
    action: "listing", asAdmin: true, submit: true, name: "Pepper", species: "Dog", breed: "Collie", city: "Austin, TX", postal: "78701",
    months: 12, sex: "Female", size: "Medium", story: "Gentle", photos: ["/media/hero.webp"], compat: [],
  };
  for (const role of [1, 3, 5]) {
    await as(role);
    await post(shelter, 403);
    await post(pet, 403);
    await post({ action: "orgOwner", id: ORG, owner_email: emails[1] }, 403);
    await post({ action: "apply", asAdmin: true, pet: BELLA, applicant_email: emails[2], message: "x" }, 403);
  }
  await as(5);
  await post({ action: "inviteStaff", org: ORG, email: "x@example.com" }, 403);
  await post({ action: "opportunity", org: ORG, title: "x", description: "x" }, 403);
  // Shelter
  await as(4);
  await post({ ...shelter, owner_email: "nobody@example.com" }, 404);
  await post(shelter);
  let admin = await get("admin");
  const org = admin.organizations.find((o: any) => o.name === "Harbor Rescue");
  expect(org).toMatchObject({ status: "approved", owner_email: emails[2] });
  // Team
  await post({ action: "staff", org: org.id, email: emails[3] });
  await post({ action: "updateStaff", org: org.id, person: "00000000-0000-4000-8000-000000000003", role: "manager" });
  await post({ action: "inviteStaff", org: org.id, email: "new@example.com" });
  admin = await get("admin");
  expect(admin.staff.find((s: any) => s.org === org.id).role).toBe("manager");
  const invite = admin.invites.find((i: any) => i.org === org.id);
  await post({ action: "revokeInvite", id: invite.id });
  await post({ action: "removeStaff", org: org.id, person: "00000000-0000-4000-8000-000000000003" });
  // Volunteering
  await post({ action: "opportunity", org: org.id, title: "Dog walker", description: "Weekend walks" });
  const job = (await get("admin")).opportunities.find((o: any) => o.org === org.id);
  await as(1);
  await post({ action: "volunteer", id: job.id, opportunity: job.id, message: "I can help" });
  await as(4);
  const helper = (await get("admin")).volunteering.find((v: any) => v.opportunity === job.id);
  expect(helper.person_email).toBe(emails[1]);
  await post({ action: "volunteerDecision", id: helper.id, status: "approved" });
  await post({ action: "opportunity", id: job.id, open: false });
  // Pets: published at once for a shelter, saved as a draft, or listed for a private owner
  await post({ ...pet, org: org.id });
  await post({ ...pet, name: "Drafty", submit: false, owner_email: emails[2] });
  admin = await get("admin");
  const pepper = admin.pets.find((p: any) => p.name === "Pepper");
  expect(pepper).toMatchObject({ status: "available", org: org.id, owner_email: emails[2] });
  const drafty = admin.pets.find((p: any) => p.name === "Drafty");
  expect(drafty).toMatchObject({ status: "draft", org: null, owner_email: emails[2] });
  await as(5);
  await post({ action: "listingDecision", id: drafty.id, decision: "approve", asAdmin: true }, 403);
  await as(4);
  await post({ action: "listingDecision", id: drafty.id, decision: "approve", asAdmin: true });
  await post({ action: "listingDecision", id: drafty.id, decision: "archive", reason: "Paused" });
  await post({ action: "listingDecision", id: drafty.id, decision: "approve", asAdmin: true });
  // Adoption for someone who applied in person, with other applicants waiting
  await post({ action: "apply", asAdmin: true, pet: pepper.id, applicant_email: emails[2], message: "x" }, 409);
  await post({ action: "apply", asAdmin: true, pet: pepper.id, applicant_email: emails[1], message: "Applied at the shelter", applicant_details: { full_name: "Sam Lee" } });
  await as(3);
  await post({ action: "apply", pet: pepper.id, message: "Me too" });
  await as(4);
  const apps = (await get("admin")).applications.filter((a: any) => a.pet === pepper.id);
  const app = apps.find((a: any) => a.applicant_email === emails[1]).id;
  await post({ action: "requestInfo", id: app, reply: "Do you have a fence?" });
  await post({ action: "respond", id: app, reply: "Yes, by phone" });
  await post({ action: "meeting", id: app, meeting: new Date(Date.now() + 86400000).toISOString(), details: "Shelter" });
  await post({ action: "confirm", id: app });
  await post({ action: "accept", id: app });
  await post({ action: "handover", id: app }, 409);
  await post({ action: "handover", id: app, paper: true }, 400);
  const up = await request.post("/api/upload", {
    multipart: { private: "true", file: { name: "signed.pdf", mimeType: "application/pdf", buffer: Buffer.from("%PDF-1.4") } },
  });
  const agreement = (await up.json()).url;
  await post({ action: "handover", id: app, paper: true, agreement });
  admin = await get("admin");
  expect(admin.pets.find((p: any) => p.id === pepper.id).status).toBe("adopted");
  expect(admin.adoptions.find((a: any) => a.pet === pepper.id)).toMatchObject({ agreement, adopter_email: emails[1] });
  expect(admin.applications.filter((a: any) => a.pet === pepper.id).map((a: any) => a.status).sort()).toEqual(["closed", "completed"]);
  await post({ action: "orgOwner", id: org.id, owner_email: emails[3] });
  expect((await get("admin")).organizations.find((o: any) => o.id === org.id).owner_email).toBe(emails[3]);
});

test("an administrator adds a shelter and a pet in the browser, and stays signed in", async ({ page }) => {
  // A slow connection must never show the sign-in form to someone who is signed in.
  await page.route("**/api/platform*", async (route) => {
    await new Promise((r) => setTimeout(r, 700));
    await route.continue();
  });
  await page.goto("/admin/login");
  await page.locator('input[name="email"]').fill("admin@adoptdontshop.com");
  await page.locator('input[name="password"]').fill("Admin@Adopt2026!");
  await page.getByRole("button", { name: "Sign in to Admin Console" }).click();
  await expect(page.getByRole("button", { name: /Available pets/ })).toBeVisible();
  await page.reload();
  await expect(page.getByText("Opening the admin dashboard…")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Administrator Sign In" })).toHaveCount(0);
  await page.getByRole("button", { name: "Add shelter" }).click();
  await page.getByLabel("Organization name").fill("Hilltop Rescue");
  await page.getByLabel("About your organization").fill("Small rescue in the hills");
  await page.getByRole("button", { name: "Add shelter" }).last().click();
  await expect(page.getByRole("status")).toContainText("Shelter added and approved");
  const card = page.locator("article", { hasText: "Hilltop Rescue" });
  await card.getByRole("button", { name: "Team & volunteers" }).click();
  await card.getByLabel("Invite email").fill("helper@example.com");
  await card.getByRole("button", { name: "Send invite" }).click();
  await expect(card.getByText("Pending invite: helper@example.com")).toBeVisible();
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: test.info().outputPath("shelter.png"), fullPage: true });
  await page.getByRole("button", { name: "Add pet" }).click();
  await page.getByLabel("Pet name").fill("Ziggy");
  await page.getByLabel("Breed", { exact: true }).fill("Beagle");
  await page.getByLabel("City and region").fill("Austin, TX");
  await page.locator('input[name="postal"]').fill("78701");
  await page.getByLabel("Age in months").fill("8");
  await page.locator('select[name="species"]').selectOption("Dog");
  await page.locator('select[name="sex"]').selectOption("Male");
  await page.locator('select[name="size"]').selectOption("Small");
  await page.locator('select[name="org"]').selectOption({ label: "Hilltop Rescue" });
  await page.getByLabel("Pet story").fill("Loves long walks");
  await page.locator('input[name="photos"]').setInputFiles("public/media/logo.png");
  await page.screenshot({ path: test.info().outputPath("add-pet.png"), fullPage: true });
  await page.getByRole("button", { name: "Publish now" }).click();
  await expect(page.getByRole("status")).toContainText("Pet added and published");
  await page.getByRole("button", { name: "Add application" }).click();
  await expect(page.locator('select[name="pet"]')).toContainText("Ziggy");
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/admin/listings?edit=new", "/admin/shelters?edit=new", "/admin/applications?edit=new"]) {
    await page.goto(path);
    await expect(page.locator("form.panel")).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  await page.goto("/pets");
  await expect(page.getByText("Ziggy").first()).toBeVisible();
});

test("members and administrators have separate sign-ins in the browser", async ({ page }) => {
  // A member stays a member: the panel shows only its own sign-in.
  await page.goto("/signin");
  await expect(page.getByRole("button", { name: "Adopter", exact: true })).toBeVisible();
  await expect(page.getByRole("button", { name: "Administrator", exact: true })).toHaveCount(0);
  await page.getByRole("button", { name: "Adopter", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await expect(page.getByRole("link", { name: "Open admin dashboard" })).toHaveCount(0);
  await page.goto("/admin/listings");
  await expect(page.getByRole("heading", { name: "Administrator Sign In" })).toBeVisible();
  await expect(page.locator(".adminShell")).toHaveCount(0);
  expect((await page.request.get("/api/platform?view=admin")).status()).toBe(403);
  await page.locator('input[name="email"]').fill("admin@adoptdontshop.com");
  await page.locator('input[name="password"]').fill("Admin@Adopt2026!");
  await page.getByRole("button", { name: "Sign in to Admin Console" }).click();
  await expect(page.locator(".adminShell")).toBeVisible();
  // Signing in as a member ends the admin session.
  await page.goto("/signin");
  await page.getByRole("button", { name: "Adopter", exact: true }).click();
  await expect(page).toHaveURL(/\/dashboard$/);
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "Administrator Sign In" })).toBeVisible();
  // An administrator account is refused by the member sign-in.
  await page.goto("/signin");
  await page.route("**/api/platform", async (route) => {
    const body = route.request().postDataJSON();
    await route.continue(body?.action === "demo" && body.role === 1 ? { postData: { action: "demo", role: 4 } } : {});
  });
  await page.getByRole("button", { name: "Adopter", exact: true }).click();
  await expect(page.getByText("This is an administrator account.")).toBeVisible();
  expect((await page.request.get("/api/platform?view=admin")).status()).toBe(401);
});

test("report figures count each record once and exports are spreadsheet-safe", () => {
  const now = Date.parse("2026-12-25T12:00:00Z"),
    ago = (d: number) => new Date(now - d * 86400000).toISOString();
  const data = {
    counts: { pendingPets: 1, pendingOrgs: 0, openReports: 0, openContacts: 0, failedEmails: 0 },
    appCounts: { submitted: 1 },
    pets: [
      { id: "a", status: "adopted", species: "Dog", city: "Pune", created: ago(40), org: "o" },
      { id: "b", status: "available", species: "Cat", city: "Pune", created: ago(7), org: null },
      { id: "c", status: "pending", species: "Dog", city: "Pune", created: ago(5), updated: ago(5), org: "o" },
    ],
    applications: [
      { id: "1", pet: "a", status: "completed", created: ago(20), applicant_details: {} },
      { id: "2", pet: "b", status: "submitted", created: ago(0), applicant_details: {} },
      { id: "3", pet: "b", status: "completed", created: ago(3), applicant_details: { intent: "foster" } },
      { id: "4", pet: "a", status: "closed", created: ago(45), applicant_details: {} },
    ],
    adoptions: [{ application: "1", pet: "a", completed_at: ago(10) }],
    fosters: [{ started: ago(2), ended: null }],
    users: [], reports: [], contacts: [],
    organizations: [{ id: "o", name: "Rescue", status: "approved" }],
  };
  for (const days of [7, 30, 90, 365, 0] as const) {
    const r = buildReport(data, days, now);
    for (const k of ["listings", "applications", "adoptions"] as const)
      expect(r.trend.reduce((s, t) => s + t[k], 0), `${days} ${k}`).toBe(r.totals[k].now);
  }
  const r = buildReport(data, 30, now);
  expect(r.totals.applications).toEqual({ now: 3, before: 1 });
  expect(r).toMatchObject({ successful: 1, adoptApplications: 2, successRate: 0.5, daysToAdopt: 10, daysListed: 30, activeFosters: 1 });
  expect(r.organizations[0]).toMatchObject({ available: 0, applications: 1, adoptions: 1 });
  expect(r.attention[0].slice(1, 3)).toEqual([1, 1]);
  expect(csv([["=1+1", 'a "b", c', -5]])).toBe('\ufeff\'=1+1,"a ""b"", c",-5');
});

test("the admin panel is part of the site, with section addresses, page editing and a report", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/admin");
  await page.locator('input[name="email"]').fill("admin@adoptdontshop.com");
  await page.locator('input[name="password"]').fill("Admin@Adopt2026!");
  await page.getByRole("button", { name: "Sign in to Admin Console" }).click();
  await page.getByRole("button", { name: "Analytics report", exact: true }).click();
  await expect(page).toHaveURL(/\/admin\/analytics$/);
  await expect(page.getByText("Needs attention")).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Report CSV" }).click();
  expect((await download).suggestedFilename()).toMatch(/^adoption-report-.*\.csv$/);
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.screenshot({ path: test.info().outputPath("report.png"), fullPage: true });
  await page.getByRole("button", { name: "Users", exact: true }).click();
  await expect(page.getByPlaceholder(/Search email/)).toBeVisible();
  await page.goBack();
  await expect(page.getByText("Needs attention")).toBeVisible();
  // The same sign-in works on the main site, and leads back to the right editor.
  await page.goto("/pets/" + BELLA);
  await expect(page.getByText("Signed in as administrator")).toBeVisible();
  await page.screenshot({ path: test.info().outputPath("site-bar.png") });
  await page.getByRole("link", { name: "Edit this page" }).click();
  await page.getByLabel("Pet name").fill("Bella Blue");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByRole("status")).toContainText("Listing updated");
  await page.goto("/about");
  await page.getByRole("link", { name: "Edit this page" }).click();
  await page.getByLabel(/Page text/).fill("We help pets in our town.");
  await page.getByRole("button", { name: "Save page" }).click();
  await expect(page.getByRole("status")).toContainText("Page saved");
  await page.screenshot({ path: test.info().outputPath("pages.png") });
  await page.goto("/about");
  await expect(page.getByText("We help pets in our town.")).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/admin", "/admin/analytics", "/admin/pages"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth), path).toBeLessThanOrEqual(0);
  }
  expect(problems).toEqual([]);
});

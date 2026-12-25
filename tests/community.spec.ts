import { test, expect, APIRequestContext } from "@playwright/test";
import { rank, readWish } from "../lib/match";

const BUDDY = "10000000-0000-4000-8000-000000000001"; // Second Chance Rescue (account 3)
const LUNA = "10000000-0000-4000-8000-000000000002";
const BELLA = "10000000-0000-4000-8000-000000000005"; // Private owner (account 2)
const ORG = "00000000-0000-4000-9000-000000000001";

const client = (request: APIRequestContext) => {
  const post = async (body: any, status = 200) => {
    const r = await request.post("/api/platform", { data: body });
    expect(r.status(), JSON.stringify(body) + " " + (await r.text())).toBe(status);
  };
  const as = (role: number) => post({ action: "demo", role });
  const get = async (view = "") =>
    (await request.get("/api/platform" + (view && "?view=" + view))).json();
  /** Takes an application from submitted to accepted. */
  const accept = async (pet: string, adopter: number, caregiver: number, intent: string) => {
    await as(adopter);
    await post({ action: "apply", pet, message: "A calm home.", applicant_details: { intent, full_name: "Sam Lee" } });
    const id = (await get("dashboard")).applications.find(
      (a: any) => a.pet === pet && a.status === "submitted" && !a.caregiver,
    ).id;
    await as(caregiver);
    await post({ action: "shortlist", id });
    await post({ action: "meeting", id, meeting: new Date(Date.now() + 86400000).toISOString(), details: "Park" });
    await as(adopter);
    await post({ action: "confirm", id });
    await as(caregiver);
    await post({ action: "homeCheck", id });
    await post({ action: "accept", id });
    return id;
  };
  const sign = (id: string, status = 200) =>
    post({ action: "signAgreement", id, name: "Test Person", consent: true }, status);
  return { post, as, get, accept, sign };
};

test("messages are private to the enquirer and caregiver, and can be blocked", async ({ request }) => {
  const c = client(request);
  await c.post({ action: "message", pet: BUDDY, body: "Hi" }, 401);
  await c.as(1);
  await c.post({ action: "message", pet: BUDDY, body: "Is Buddy good on a lead?" });
  const thread = (await c.get("dashboard")).conversations[0].id;
  await c.as(2);
  expect((await c.get("dashboard")).conversations).toHaveLength(0);
  expect((await c.get("dashboard")).messages).toHaveLength(0);
  await c.post({ action: "message", conversation: thread, body: "Intruder" }, 404);
  await c.post({ action: "blockConversation", id: thread, on: true }, 404);
  await c.as(4);
  expect((await c.get("dashboard")).messages).toHaveLength(0);
  await c.as(3);
  await c.post({ action: "message", pet: BUDDY, body: "My own pet" }, 409);
  let d = await c.get("dashboard");
  expect(d.conversations[0].unread).toBe(1);
  expect(d.notifications.some((n: any) => n.event === "New message about Buddy")).toBe(true);
  await c.post({ action: "readConversation", id: thread });
  await c.post({ action: "message", conversation: thread, body: "Yes, very." });
  expect((await c.get("dashboard")).conversations[0].unread).toBe(0);
  await c.post({ action: "blockConversation", id: thread, on: true });
  await c.as(1);
  expect((await c.get("dashboard")).messages.map((m: any) => m.body)).toEqual(["Is Buddy good on a lead?", "Yes, very."]);
  await c.post({ action: "message", conversation: thread, body: "Hello?" }, 403);
  await c.post({ action: "blockConversation", id: thread, on: false }, 403);
});

test("handover needs both acceptances and schedules follow-ups", async ({ request }) => {
  const c = client(request);
  const id = await c.accept(BELLA, 1, 2, "adopt");
  await c.post({ action: "handover", id }, 409);
  await c.sign(id);
  await c.sign(id, 409);
  await c.post({ action: "handover", id }, 409);
  await c.as(3);
  await c.sign(id, 404);
  await c.as(1);
  await c.sign(id);
  // Withdrawing and being accepted again starts a fresh agreement.
  await c.post({ action: "withdraw", id });
  await c.as(2);
  await c.post({ action: "reopen", id });
  const second = await c.accept(BELLA, 1, 2, "adopt");
  await c.post({ action: "handover", id: second }, 409);
  await c.sign(second);
  await c.as(1);
  await c.sign(second);
  await c.as(2);
  await c.post({ action: "handover", id: second });
  const d = await c.get("dashboard");
  expect(d.pets.find((p: any) => p.id === BELLA).status).toBe("adopted");
  expect(d.adoptions).toHaveLength(1);
  expect(d.followups).toHaveLength(3);
  await c.post({ action: "followup", id: d.followups[0].id, note: "Not mine" }, 409);
  await c.as(1);
  await c.post({ action: "followup", id: d.followups[0].id, note: "Bella is doing well." });
  await c.as(2);
  expect((await c.get("dashboard")).followups.some((f: any) => f.note === "Bella is doing well.")).toBe(true);
});

test("a foster placement never records an adoption and frees the pet when it ends", async ({ request }) => {
  const c = client(request);
  const id = await c.accept(LUNA, 1, 3, "foster");
  await c.sign(id);
  await c.as(1);
  await c.sign(id);
  await c.as(3);
  await c.post({ action: "handover", id });
  let d = await c.get("dashboard");
  expect(d.pets.find((p: any) => p.id === LUNA).status).toBe("hold");
  expect(d.adoptions.some((a: any) => a.pet === LUNA)).toBe(false);
  expect(d.followups.some((f: any) => f.application === id)).toBe(false);
  await c.as(1);
  await c.post({ action: "deleteAccount", confirm: "DELETE" }, 409);
  await c.post({ action: "endFoster", id }, 404);
  await c.as(3);
  await c.post({ action: "endFoster", id });
  expect((await c.get("dashboard")).pets.find((p: any) => p.id === LUNA).status).toBe("available");
  // The same pet can then be adopted.
  await c.accept(LUNA, 2, 3, "adopt");
});

test("volunteering, articles and contact messages respect roles", async ({ request }) => {
  const c = client(request);
  await c.as(1);
  await c.post({ action: "opportunity", org: ORG, title: "No", description: "No" }, 403);
  const demo = (await c.get()).opportunities[0];
  await c.post({ action: "volunteer", opportunity: demo.id, message: "Happy to help" });
  await c.post({ action: "volunteer", opportunity: demo.id, message: "Again" }, 400);
  const mine = (await c.get("dashboard")).volunteering[0];
  await c.post({ action: "volunteerDecision", id: mine.id, status: "approved" }, 403);
  await c.as(2);
  expect((await c.get("dashboard")).volunteering).toHaveLength(0);
  await c.post({ action: "volunteerDecision", id: mine.id, status: "approved" }, 404);
  await c.as(3);
  await c.post({ action: "opportunity", org: ORG, title: "Driver", description: "Drive pets to the vet" });
  await c.post({ action: "volunteerDecision", id: mine.id, status: "approved" });
  await c.post({ action: "article", title: "Nope", body: "x", published: true }, 403);
  await c.as(0);
  await c.post({ action: "contact", kind: "abuse", name: "A", email: "bad", message: "x" }, 400);
  await c.post({ action: "contact", kind: "abuse", name: "A", email: "a@example.test", message: "Please check" });
  await c.as(5);
  const inbox = (await c.get("admin")).contacts;
  expect(inbox[0]).toMatchObject({ kind: "abuse", handled: false });
  await c.post({ action: "handleContact", id: inbox[0].id, handled: true });
  const base = { action: "article", body: "## Hi\n\n<script>alert(1)</script>", published: true };
  await c.post({ ...base, title: "Live one" });
  await c.post({ ...base, title: "Later one", publish_at: new Date(Date.now() + 86400000).toISOString() });
  await c.post({ ...base, title: "Draft one", published: false });
  await c.as(0);
  const titles = (await c.get()).articles.map((a: any) => a.title);
  expect(titles).toContain("Live one");
  expect(titles).not.toContain("Later one");
  expect(titles).not.toContain("Draft one");
  expect((await request.get("/resources/live-one")).status()).toBe(200);
  expect((await request.get("/resources/draft-one")).status()).toBe(404);
});

test("pages have their own metadata, unknown pages are 404 and the sitemap lists pets", async ({ request }) => {
  const pet = await (await request.get("/pets/" + BUDDY)).text();
  expect(pet).toContain("<title>Meet Buddy, Labrador Mix in Austin, TX");
  expect(pet).toContain('property="og:image"');
  expect(await (await request.get("/faq")).text()).toContain("<title>Frequently asked questions");
  expect(await (await request.get("/dashboard")).text()).toContain('content="noindex"');
  for (const path of ["/nope", "/pets/nope", "/shelters/nope"])
    expect((await request.get(path)).status(), path).toBe(404);
  expect(await (await request.get("/sitemap.xml")).text()).toContain("/pets/" + BUDDY);
  expect(await (await request.get("/robots.txt")).text()).toContain("Disallow: /dashboard");
});

test("companion matching reads preferences and never claims unknown facts", () => {
  const pets = [
    { id: 1, status: "available", species: "Dog", breed: "Indie", city: "Pune, MH", size: "Small", months: 30, energy: "Low", compat: ["Children"] },
    { id: 2, status: "available", species: "Dog", breed: "Beagle", city: "Delhi, DL", size: "Large", months: 30, energy: "", compat: [] },
    { id: 3, status: "adopted", species: "Dog", breed: "Indie", city: "Pune, MH", size: "Small", months: 30, energy: "Low", compat: ["Children"] },
    { id: 4, status: "available", species: "Cat", breed: "Tabby", city: "Pune, MH", size: "Small", months: 30, energy: "Low", compat: [] },
  ];
  const wish = readWish(
    "I live in a small apartment in Pune and want a friendly, low-maintenance dog that is comfortable around children.",
    pets,
  );
  expect(wish).toMatchObject({ species: "Dog", city: "Pune, MH", energy: "Low", compat: ["Children"] });
  const results = rank(wish, pets);
  expect(results.map((r) => r.pet.id)).toEqual([1, 2]);
  expect(results[1].unknown).toEqual(["energy level", "how they are with children"]);
  expect(readWish("I have a dog and want a cat", pets)).toMatchObject({ species: "Cat", compat: ["Dogs"] });
  expect(readWish("A cat that is good with dogs", pets)).toMatchObject({ species: "Cat", compat: ["Dogs"] });
});

test("signing in returns to the pet, and questions, matching and mobile pages work in the browser", async ({ page }) => {
  const problems: string[] = [];
  page.on("pageerror", (e) => problems.push(e.message));
  await page.goto("/pets/10000000-0000-4000-8000-000000000003");
  await page.getByRole("button", { name: "Adopt Me" }).click();
  await page.getByRole("button", { name: "Adopter", exact: true }).click();
  await expect(page.getByRole("button", { name: "Submit adoption application" })).toBeVisible();
  await page.getByRole("button", { name: "Ask a Question" }).click();
  await page.getByLabel("Your question about Milo").fill("Does Milo like cats?");
  await page.getByRole("button", { name: "Send question" }).click();
  await expect(page.getByRole("status")).toContainText("Question sent");
  await page.goto("/dashboard?tab=Messages");
  await page.getByRole("button", { name: /Milo/ }).click();
  await page.getByLabel("Your message").fill("Or rabbits?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.locator(".bubbles")).toContainText("Or rabbits?");
  await page.goto("/match");
  await page.getByLabel("Your home and preferences").fill("I want a dog in Austin");
  await page.getByRole("button", { name: "Find matches" }).click();
  await expect(page.getByText("We looked for: Dogs, Austin, TX.")).toBeVisible();
  await expect(page.locator(".petCard").first()).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  for (const path of ["/", "/pets", "/pets/" + BUDDY, "/match", "/resources", "/resources/introducing-a-new-cat", "/volunteer", "/shelters/" + ORG, "/contact", "/report-abuse", "/faq", "/privacy", "/dashboard?tab=Messages", "/dashboard?tab=Profile", "/dashboard?tab=Applications", "/list"]) {
    await page.goto(path);
    await expect(page.locator("h1").first()).toBeVisible();
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth - innerWidth),
      path + " scrolls sideways",
    ).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 1280, height: 900 });
  for (const [name, path] of [["profile", "/pets/" + BUDDY], ["messages", "/dashboard?tab=Messages"], ["home", "/"], ["resources", "/resources"]]) {
    await page.goto(path);
    await expect(page.locator("h1, h2").first()).toBeVisible();
    await page.waitForLoadState("networkidle");
    await page.screenshot({ path: test.info().outputPath(name + ".png"), fullPage: true });
  }
  expect(problems).toEqual([]);
});

test("people can download their data and delete their account", async ({ request }) => {
  const c = client(request);
  await c.as(2);
  await c.post({ action: "listing", name: "Pip", species: "Dog", breed: "Indie", city: "Austin, TX", postal: "78701", months: 5, sex: "Male", size: "Small", vaccinated: "Yes", sterilized: "No", fee: "25", photos: [], submit: false });
  const data = await c.get("export");
  expect(data.account.email).toBe("owner@example.test");
  expect(data.listings.find((p: any) => p.name === "Pip")).toMatchObject({ vaccinated: true, sterilized: false, house_trained: null, fee_cents: 2500 });
  await c.as(3);
  await c.post({ action: "deleteAccount", confirm: "DELETE" }, 409); // owns an organization
  await c.as(4);
  await c.post({ action: "deleteAccount", confirm: "DELETE" }, 409); // administrator
  // Account 1 has no accepted application or foster placement left by this point.
  await c.as(1);
  await c.post({ action: "deleteAccount", confirm: "nope" }, 400);
  await c.post({ action: "deleteAccount", confirm: "DELETE" });
  await c.post({ action: "favorite", pet: BUDDY, on: true }, 403);
  const gone = await c.get("export");
  expect(gone.account.email).toContain("@deleted.invalid");
  expect(gone.messages.every((m: any) => m.body === "[deleted]")).toBe(true);
  expect(gone.favorites).toEqual([]);
});

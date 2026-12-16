import { test, expect } from "@playwright/test";

test("moderator, admin permissions, moderation feedback, suspension, and audit history", async ({
  request,
}) => {
  const send = async (body: Record<string, unknown>, expectedOk = true) => {
    const r = await request.post("/api/platform", { data: body });
    const v = await r.json();
    expect(r.ok(), JSON.stringify(v)).toBe(expectedOk);
    return { status: r.status(), body: v };
  };
  const login = (role: number) => send({ action: "demo", role });
  const adminData = async () =>
    (await request.get("/api/platform?view=admin")).json();
  const dash = async () =>
    (await request.get("/api/platform?view=dashboard")).json();

  // Adopter cannot access admin view
  await login(1);
  expect((await request.get("/api/platform?view=admin")).status()).toBe(403);

  // Private owner creates a pending listing
  await login(2);
  await send({
    action: "listing",
    name: "Noodle",
    species: "Dog",
    breed: "Corgi",
    city: "Austin, TX",
    postal: "78701",
    months: 14,
    sex: "Male",
    size: "Small",
    story: "Playful corgi",
    photos: ["/media/buddy.webp"],
    submit: true,
  });
  const petId = (await dash()).pets.find((p: any) => p.name === "Noodle").id;

  // Guest cannot see pending listing in public catalog
  await login(0);
  const guestCatalog = await (await request.get("/api/platform")).json();
  expect(guestCatalog.pets.some((p: any) => p.id === petId)).toBe(false);

  // Moderator can access admin view and request changes (reason required)
  await login(5);
  const modAdmin = await adminData();
  expect(modAdmin.counts.pendingPets).toBeGreaterThanOrEqual(1);
  await send(
    { action: "listingDecision", id: petId, decision: "request_changes" },
    false,
  );
  await send({
    action: "listingDecision",
    id: petId,
    decision: "request_changes",
    reason: "Add vaccination details",
  });

  // Moderator cannot change roles or site settings (admin-only)
  const roleAttempt = await send(
    {
      action: "userRole",
      id: "00000000-0000-4000-8000-000000000001",
      role: "moderator",
    },
    false,
  );
  expect(roleAttempt.status).toBe(403);
  const settingsAttempt = await send(
    { action: "siteSettings", shop_url: "https://shop.example.test" },
    false,
  );
  expect(settingsAttempt.status).toBe(403);

  // Owner sees review feedback, edits and resubmits
  await login(2);
  const petDraft = (await dash()).pets.find((p: any) => p.id === petId);
  expect(petDraft.status).toBe("changes_requested");
  expect(petDraft.review_notes).toBe("Add vaccination details");
  await send({
    action: "listing",
    id: petId,
    name: "Noodle",
    species: "Dog",
    breed: "Corgi",
    city: "Austin, TX",
    postal: "78701",
    months: 14,
    sex: "Male",
    size: "Small",
    health: "Fully vaccinated",
    story: "Playful corgi",
    photos: ["/media/buddy.webp"],
    submit: true,
  });

  // Moderator approves listing -> now visible to guests
  await login(5);
  await send({ action: "listingDecision", id: petId, decision: "approve" });
  await login(0);
  const pubAfter = await (await request.get("/api/platform")).json();
  expect(pubAfter.pets.some((p: any) => p.id === petId)).toBe(true);

  // Admin can update site settings, suspend & restore accounts, and inspect audit logs
  await login(4);
  await send({
    action: "siteSettings",
    shop_url: "https://shop.example.test",
  });
  await send({
    action: "userSuspend",
    id: "00000000-0000-4000-8000-000000000001",
    suspended: true,
    reason: "Policy violation test",
  });

  // Suspended user is blocked from mutations
  await login(1);
  const blocked = await send(
    { action: "favorite", pet: petId, on: true },
    false,
  );
  expect(blocked.status).toBe(403);

  // Admin restores user and verifies audit trail
  await login(4);
  await send({
    action: "userSuspend",
    id: "00000000-0000-4000-8000-000000000001",
    suspended: false,
  });
  const finalAdmin = await adminData();
  expect(finalAdmin.settings.shop_url).toBe("https://shop.example.test");
  expect(finalAdmin.audit.some((a: any) => a.action === "userSuspend")).toBe(
    true,
  );
  expect(
    finalAdmin.moderationDecisions.some((m: any) => m.target_id === petId),
  ).toBe(true);
});

test("concurrent acceptance, duplicate applications, repeated handover, and email retry queue", async ({
  request,
}) => {
  const send = async (body: Record<string, unknown>, expectedOk = true) => {
    const r = await request.post("/api/platform", { data: body });
    const v = await r.json();
    expect(r.ok(), JSON.stringify(v)).toBe(expectedOk);
    return v;
  };
  const login = (role: number) => send({ action: "demo", role });
  const dash = async () =>
    (await request.get("/api/platform?view=dashboard")).json();

  // Adopter saves search for Rabbit alerts
  await login(1);
  await send({
    action: "saveSearch",
    filters: { species: "Other" },
    enabled: true,
  });

  // Owner creates & admin approves a new pet ("Clover")
  await login(2);
  await send({
    action: "listing",
    name: "Clover",
    species: "Other",
    breed: "Dutch Rabbit",
    city: "Denver, CO",
    postal: "80202",
    months: 10,
    sex: "Female",
    size: "Small",
    story: "Gentle house rabbit",
    photos: ["/media/milo.webp"],
    submit: true,
  });
  const petId = (await dash()).pets.find((p: any) => p.name === "Clover").id;
  await login(4);
  await send({ action: "listingDecision", id: petId, decision: "approve" });

  // Simulate failed email delivery, then retry and deliver cleanly
  const failRes = await request.post("/api/deliver", {
    data: { simulateFail: true },
  });
  expect(failRes.ok()).toBeTruthy();
  const failJson = await failRes.json();
  expect(failJson.failed).toBeGreaterThanOrEqual(1);

  const adminBefore = await (
    await request.get("/api/platform?view=admin")
  ).json();
  const failedJob = adminBefore.outbox.find((j: any) => j.status === "failed");
  expect(failedJob).toBeTruthy();
  await send({ action: "retryEmail", id: failedJob.id });

  const okRes = await request.post("/api/deliver", { data: {} });
  expect(okRes.ok()).toBeTruthy();
  const okJson = await okRes.json();
  expect(okJson.sent).toBeGreaterThanOrEqual(1);

  // Two applicants apply; duplicate by same applicant fails
  await login(1);
  await send({ action: "apply", pet: petId, message: "Adopter 1 home" });
  await send({ action: "apply", pet: petId, message: "Duplicate" }, false);
  const app1 = (await dash()).applications.find((a: any) => a.pet === petId).id;

  await login(5);
  await send({ action: "apply", pet: petId, message: "Applicant 2 home" });
  const app2 = (await dash()).applications.find((a: any) => a.pet === petId).id;

  // Owner proposes meetings for both, both confirm
  await login(2);
  const future = new Date(Date.now() + 86400000).toISOString();
  await send({
    action: "meeting",
    id: app1,
    meeting: future,
    details: "Meet at park",
  });
  await send({
    action: "meeting",
    id: app2,
    meeting: future,
    details: "Meet at clinic",
  });

  await login(1);
  await send({ action: "confirm", id: app1 });
  await login(5);
  await send({ action: "confirm", id: app2 });

  // Concurrent acceptance attempts: exactly one must succeed
  await login(2);
  const [r1, r2] = await Promise.all([
    request.post("/api/platform", { data: { action: "accept", id: app1 } }),
    request.post("/api/platform", { data: { action: "accept", id: app2 } }),
  ]);
  const winners = [
    r1.ok() ? app1 : null,
    r2.ok() ? app2 : null,
  ].filter(Boolean) as string[];
  expect(winners).toHaveLength(1);
  const winnerId = winners[0];

  // Handover creates adoption record, closes other app, and rejects repeated handover
  await send({ action: "handover", id: winnerId });
  await send({ action: "handover", id: winnerId }, false);

  await login(4);
  const adminAfter = await (
    await request.get("/api/platform?view=admin")
  ).json();
  expect(
    adminAfter.adoptions.some((ar: any) => ar.pet === petId),
  ).toBe(true);
});

test("browser smoke test: separate admin login and admin dashboard modules", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/admin/login");
  await expect(
    page.getByRole("heading", { name: "Administrator Sign In" }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("admin-login.png"),
    fullPage: true,
  });

  // Wrong password rejected
  await page.locator('input[name="email"]').fill("admin@adoptdontshop.com");
  await page.locator('input[name="password"]').fill("wrong-password");
  await page.getByRole("button", { name: "Sign in to Admin Console" }).click();
  await expect(page.locator(".adminLoginError")).toContainText(
    "Invalid administrator",
  );

  // Valid admin credentials sign in and open /admin
  await page.locator('input[name="password"]').fill("Admin@Adopt2026!");
  await page.getByRole("button", { name: "Sign in to Admin Console" }).click();
  await expect(
    page.getByRole("heading", { name: "Admin dashboard" }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: /Available pets/ }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("admin-overview.png"),
    fullPage: true,
  });

  await page.getByRole("button", { name: "Pet listings", exact: true }).click();
  await expect(page.getByPlaceholder(/Search name, breed/)).toBeVisible();
  await page
    .getByRole("button", { name: "Settings & audit logs", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Public site settings" }),
  ).toBeVisible();
});

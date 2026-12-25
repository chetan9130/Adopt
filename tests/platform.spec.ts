import { test, expect } from "@playwright/test";
test("homepage renders pet imagery and search at three viewport sizes", async ({
  page,
}) => {
  for (const [width, height] of [
    [1440, 900],
    [768, 1024],
    [390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: "Every Pet Deserves a Home" }),
    ).toBeVisible();
    await expect(page.locator(".featuredUrgent")).toBeVisible();
    await expect(page.locator(".petGrid .petCard")).toHaveCount(4);
    await expect(
      page.getByRole("heading", { name: "Happy Tails" }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    expect(
      await page
        .locator(".petPhoto img")
        .first()
        .evaluate((im: HTMLImageElement) => im.complete && im.naturalWidth > 0),
    ).toBeTruthy();
    await page.screenshot({
      path: test.info().outputPath("home-" + width + ".png"),
      fullPage: true,
    });
  }
  await page.getByRole("link", { name: "Find a Cat" }).click();
  await expect(page.locator(".resultGrid .petCard")).toHaveCount(2);
  await page.getByLabel("City or ZIP code").fill("Chicago");
  await page.getByRole("button", { name: "Find pets" }).click();
  await expect(page.locator(".resultGrid .petCard")).toHaveCount(1);
  await page.getByRole("link", { name: "Meet Luna" }).click();
  await expect(page.getByRole("heading", { name: "Meet Luna" })).toBeVisible();
});
test("review, permissions, alerts, withdrawal, meetings and transactional handover", async ({
  request,
}) => {
  const send = async (b: any, ok = true) => {
    const r = await request.post("/api/platform", { data: b });
    const v = await r.json();
    expect(r.ok(), JSON.stringify(v)).toBe(ok);
    return v;
  };
  const login = (role: number) => send({ action: "demo", role });
  const dash = async () =>
    (await request.get("/api/platform?view=dashboard")).json();
  await send({ action: "newsletter", email: "inbox@example.test" });
  await send({ action: "newsletter", email: "inbox@example.test" });
  await login(1);
  const buddy = "10000000-0000-4000-8000-000000000001";
  await send({ action: "favorite", pet: buddy, on: true });
  expect((await dash()).favorites[0].name).toBe("Buddy");
  for (let i = 0; i < 2; i++)
    await send({
      action: "saveSearch",
      filters: { species: "Cat" },
      enabled: true,
    });
  await login(2);
  await send({
    action: "listing",
    name: "Cleo",
    species: "Cat",
    breed: "Tabby",
    city: "Austin, TX",
    postal: "78701",
    months: 9,
    size: "Small",
    sex: "Female",
    story: "Gentle companion",
    photos: ["/media/luna.webp"],
    submit: true,
  });
  const pet = (await dash()).pets.find((p: any) => p.name === "Cleo").id;
  await send({ action: "listingDecision", id: pet, approve: true }, false);
  await login(3);
  expect((await dash()).pets.some((p: any) => p.id === pet)).toBe(false);
  await login(4);
  await send({ action: "listingDecision", id: pet, approve: true });
  await login(1);
  expect(
    (await dash()).notifications.filter((n: any) => n.link === "/pets/" + pet),
  ).toHaveLength(1);
  await send({ action: "apply", pet, message: "I have a quiet home." });
  const app = (await dash()).applications[0].id;
  await login(3);
  expect((await dash()).applications).toHaveLength(0);
  await send({ action: "apply", pet, message: "Second applicant" });
  await login(2);
  await send({
    action: "requestInfo",
    id: app,
    reply: "Please describe your space.",
  });
  await login(1);
  await send({ action: "respond", id: app, reply: "A quiet apartment." });
  await login(2);
  await send({
    action: "meeting",
    id: app,
    meeting: new Date(Date.now() + 86400000).toISOString(),
    details: "At the rescue",
  });
  await login(1);
  await send({ action: "confirm", id: app });
  await login(2);
  await send({ action: "accept", id: app });
  expect((await dash()).pets.find((p: any) => p.id === pet).status).toBe(
    "hold",
  );
  await login(4);
  await send({ action: "apply", pet, message: "Late application" }, false);
  await login(1);
  await send({ action: "withdraw", id: app });
  await login(2);
  await send({ action: "reopen", id: app });
  expect((await dash()).pets.find((p: any) => p.id === pet).status).toBe(
    "available",
  );
  await login(1);
  await send({ action: "apply", pet, message: "Ready again" });
  const id = (await dash()).applications.find(
    (a: any) => a.status === "submitted",
  ).id;
  await login(2);
  await send({
    action: "meeting",
    id,
    meeting: new Date(Date.now() + 86400000).toISOString(),
    details: "Rescue visit",
  });
  await login(1);
  await send({ action: "confirm", id });
  await login(2);
  await send({ action: "accept", id });
  await send({ action: "handover", id }, false);
  await send({ action: "signAgreement", id: id, name: "Test Person", consent: true });
  await login(1);
  await send({ action: "signAgreement", id: id, name: "Test Person", consent: true });
  await login(2);
  await send({ action: "handover", id });
  await send({ action: "handover", id }, false);
  const final = await dash();
  expect(final.pets.find((p: any) => p.id === pet).status).toBe("adopted");
  expect(
    final.applications.filter((a: any) => a.status === "completed"),
  ).toHaveLength(1);
  expect(
    final.applications.find((a: any) => a.message === "Second applicant")
      .status,
  ).toBe("closed");
});

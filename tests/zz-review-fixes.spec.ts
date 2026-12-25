import { test, expect, APIRequestContext } from "@playwright/test";

const ORG = "00000000-0000-4000-9000-000000000001";

function client(request: APIRequestContext) {
  const send = async (body: Record<string, unknown>) => {
    const r = await request.post("/api/platform", { data: body });
    return { ok: r.ok(), status: r.status(), body: await r.json() };
  };
  return {
    send,
    login: (role: number) => send({ action: "demo", role }),
    dash: async () => (await request.get("/api/platform?view=dashboard")).json(),
    admin: async () => (await request.get("/api/platform?view=admin")).json(),
    catalog: async () => (await request.get("/api/platform")).json(),
  };
}

async function createListing(c: ReturnType<typeof client>, name: string) {
  await c.login(2);
  const r = await c.send({
    action: "listing",
    name,
    species: "Dog",
    breed: "Mutt",
    city: "Austin, TX",
    postal: "78701",
    months: 10,
    sex: "Male",
    size: "Small",
    photos: ["/media/buddy.webp"],
    submit: true,
  });
  expect(r.ok, JSON.stringify(r.body)).toBe(true);
  return (await c.dash()).pets.find((p: any) => p.name === name).id as string;
}

test("fix 1: un-archiving a declined listing does not publish it", async ({
  request,
}) => {
  const c = client(request);
  const id = await createListing(c, "ReviewFixOne");
  await c.login(5);
  expect(
    (
      await c.send({
        action: "listingDecision",
        id,
        decision: "decline",
        reason: "Policy",
      })
    ).ok,
  ).toBe(true);
  await c.login(2);
  await c.send({ action: "listingStatus", id, status: "archived" });
  await c.send({ action: "listingStatus", id, status: "available" });
  await c.login(0);
  expect((await c.catalog()).pets.some((p: any) => p.id === id)).toBe(false);

  // Moderator-archived listing cannot be un-archived by owner (403)
  await c.login(5);
  expect(
    (
      await c.send({
        action: "listingDecision",
        id,
        decision: "approve",
      })
    ).ok,
  ).toBe(true);
  expect(
    (
      await c.send({
        action: "listingDecision",
        id,
        decision: "archive",
        reason: "Mod archived",
      })
    ).ok,
  ).toBe(true);
  await c.login(2);
  const unarchive = await c.send({
    action: "listingStatus",
    id,
    status: "available",
  });
  expect(unarchive.status).toBe(403);
});

test("fix 2: moderators cannot change the status of an adopted pet", async ({
  request,
}) => {
  const c = client(request);
  const id = await createListing(c, "ReviewFixTwo");
  await c.login(5);
  expect(
    (await c.send({ action: "listingDecision", id, decision: "approve" })).ok,
  ).toBe(true);
  await c.login(1);
  expect(
    (await c.send({ action: "apply", pet: id, message: "Hello" })).ok,
  ).toBe(true);
  const appId = (await c.dash()).applications.find((a: any) => a.pet === id).id;
  await c.login(2);
  await c.send({
    action: "meeting",
    id: appId,
    meeting: new Date(Date.now() + 864e5).toISOString(),
    details: "Park",
  });
  await c.login(1);
  await c.send({ action: "confirm", id: appId });
  await c.login(2);
  await c.send({ action: "accept", id: appId });
  for (const role of [1, 2]) {
    await c.login(role);
    await c.send({ action: "signAgreement", id: appId, name: "Test Person", consent: true });
  }
  expect((await c.send({ action: "handover", id: appId })).ok).toBe(true);
  await c.login(5);
  const reject = await c.send({
    action: "listingDecision",
    id,
    decision: "decline",
    reason: "test",
  });
  expect(reject.ok).toBe(false);
  expect(reject.status).toBe(409);
  const approve = await c.send({
    action: "listingDecision",
    id,
    decision: "approve",
  });
  expect(approve.ok).toBe(false);
  expect(approve.status).toBe(409);
  expect((await c.admin()).pets.find((p: any) => p.id === id).status).toBe(
    "adopted",
  );
});

test("fix 3: admin site settings appear on the public site", async ({
  request,
  page,
}) => {
  const c = client(request);
  await c.login(4);
  expect(
    (
      await c.send({
        action: "siteSettings",
        shop_url: "https://shop.example.test/",
      })
    ).ok,
  ).toBe(true);
  await page.goto("/");
  await expect(page.locator("header a", { hasText: "Shop now" })).toHaveAttribute(
    "href",
    "https://shop.example.test/",
  );
  // Invalid shop_url rejected with 400
  const badUrl = await c.send({
    action: "siteSettings",
    shop_url: "javascript:alert(1)",
  });
  expect(badUrl.status).toBe(400);
  await c.send({ action: "siteSettings", shop_url: "" });
});

test("fix 4: an organization manager can update the organization profile", async ({
  request,
}) => {
  const c = client(request);
  await c.login(1);
  await c.login(3);
  expect(
    (
      await c.send({
        action: "staff",
        org: ORG,
        email: "adopter@example.test",
        role: "manager",
      })
    ).ok,
  ).toBe(true);
  await c.login(1);
  expect(
    (
      await c.send({
        action: "orgProfile",
        id: ORG,
        name: "Second Chance Rescue (edited)",
        description: "Edited",
      })
    ).ok,
  ).toBe(true);
  expect((await c.catalog()).organizations.map((o: any) => o.name)).toContain(
    "Second Chance Rescue (edited)",
  );
  await c.send({
    action: "orgProfile",
    id: ORG,
    name: "Second Chance Rescue",
    description:
      "A foster-based demo rescue dedicated to finding lasting homes.",
  });
  await c.login(3);
  await c.send({
    action: "removeStaff",
    org: ORG,
    person: "00000000-0000-4000-8000-000000000001",
  });
});

test("fix 5: failed emails stay queued with backoff and fail after 5 attempts", async ({
  request,
}) => {
  const c = client(request);
  const id = await createListing(c, "ReviewFixFive");
  // Drain any prior queued emails first
  await c.login(4);
  await request.post("/api/deliver", { data: {} });
  // Trigger a fresh notification/outbox row via approval
  expect(
    (await c.send({ action: "listingDecision", id, decision: "approve" })).ok,
  ).toBe(true);

  const before = (await c.admin()).outbox.find((j: any) => j.status === "queued");
  expect(before).toBeTruthy();

  // Attempt 1 fails -> stays queued with attempts = 1
  const r1 = await request.post("/api/deliver", {
    data: { simulateFail: true },
  });
  expect(r1.ok()).toBe(true);
  const after1 = (await c.admin()).outbox.find((j: any) => j.id === before.id);
  expect(after1.status).toBe("queued");
  expect(after1.attempts).toBe(1);

  // Attempts 2..5 -> becomes failed after 5th attempt
  for (let i = 0; i < 4; i++) {
    await request.post("/api/deliver", { data: { simulateFail: true } });
  }
  const after5 = (await c.admin()).outbox.find((j: any) => j.id === before.id);
  expect(after5.status).toBe("failed");
  expect(after5.attempts).toBe(5);
});

test("fix 6: staff invite is accepted by invitee and rejected for other users", async ({
  request,
}) => {
  const c = client(request);
  await c.login(3);
  expect(
    (
      await c.send({
        action: "inviteStaff",
        org: ORG,
        email: "adopter@example.test",
        role: "staff",
      })
    ).ok,
  ).toBe(true);

  // Adopter sees invite in myInvites
  await c.login(1);
  const myInv = (await c.dash()).myInvites.find((i: any) => i.org === ORG);
  expect(myInv).toBeTruthy();

  // Another user (owner) cannot accept adopter's invite (403)
  await c.login(2);
  const wrongUser = await c.send({ action: "acceptInvite", id: myInv.id });
  expect(wrongUser.status).toBe(403);

  // Adopter accepts invite and joins org
  await c.login(1);
  expect((await c.send({ action: "acceptInvite", id: myInv.id })).ok).toBe(
    true,
  );
  expect(
    (await c.dash()).organizations.some((o: any) => o.id === ORG && o.mine),
  ).toBe(true);

  // Cleanup membership
  await c.login(3);
  await c.send({
    action: "removeStaff",
    org: ORG,
    person: "00000000-0000-4000-8000-000000000001",
  });
});

test("fix 7: caregiver can decline an application and notify applicant", async ({
  request,
}) => {
  const c = client(request);
  const id = await createListing(c, "ReviewFixSeven");
  await c.login(5);
  expect(
    (await c.send({ action: "listingDecision", id, decision: "approve" })).ok,
  ).toBe(true);
  await c.login(1);
  expect(
    (await c.send({ action: "apply", pet: id, message: "Interested" })).ok,
  ).toBe(true);
  const appId = (await c.dash()).applications.find((a: any) => a.pet === id).id;

  await c.login(2);
  expect(
    (
      await c.send({
        action: "decline",
        id: appId,
        reason: "Needs fenced yard",
      })
    ).ok,
  ).toBe(true);

  await c.login(1);
  const d = await c.dash();
  expect(d.applications.find((a: any) => a.id === appId).status).toBe(
    "declined",
  );
  expect(
    d.notifications.some(
      (n: any) =>
        n.event === "Adoption update: declined" && n.link.includes(appId),
    ),
  ).toBe(true);
});

test("fix 9: suspended org pets hidden, private webp rejected, empty months rejected", async ({
  request,
}) => {
  const c = client(request);

  // 9a: Pets of a suspended organization disappear from public catalog
  await c.login(4);
  expect(
    (
      await c.send({
        action: "orgDecision",
        id: ORG,
        decision: "suspend",
        reason: "Audit suspension",
      })
    ).ok,
  ).toBe(true);
  await c.login(0);
  expect((await c.catalog()).pets.some((p: any) => p.org === ORG)).toBe(false);
  // Restore org
  await c.login(4);
  expect(
    (await c.send({ action: "orgDecision", id: ORG, decision: "approve" })).ok,
  ).toBe(true);

  // 9b: Private WebP upload is rejected (400)
  await c.login(2);
  const webpPrivate = await request.post("/api/upload", {
    multipart: {
      private: "true",
      file: {
        name: "bad.webp",
        mimeType: "image/webp",
        buffer: Buffer.from("RIFF....WEBP"),
      },
    },
  });
  expect(webpPrivate.status()).toBe(400);

  // 9f: Empty months value returns 400 with clear message
  const badMonths = await c.send({
    action: "listing",
    name: "BadMonthsPet",
    species: "Dog",
    breed: "Mutt",
    city: "Austin, TX",
    postal: "78701",
    months: "",
    sex: "Male",
    size: "Small",
    photos: ["/media/buddy.webp"],
    submit: false,
  });
  expect(badMonths.status).toBe(400);
  expect(badMonths.body.error).toContain("whole number");
});

test("adoption workflow sync: structured details, admin appCounts, and admin reopen_hold / close_application", async ({
  request,
}) => {
  const c = client(request);
  const id = await createListing(c, "SyncWorkflowPup");
  await c.login(5);
  expect(
    (await c.send({ action: "listingDecision", id, decision: "approve" })).ok,
  ).toBe(true);

  await c.login(1);
  expect(
    (
      await c.send({
        action: "apply",
        pet: id,
        message: "Experienced dog owner",
        applicant_details: {
          intent: "adopt",
          full_name: "Alex Morgan",
          phone: "555-0199",
          housing: "House with fenced yard",
          own_or_rent: "Own",
          other_pets: "None",
        },
      })
    ).ok,
  ).toBe(true);
  const appId = (await c.dash()).applications.find((a: any) => a.pet === id).id;

  // Move through meeting -> confirm -> accept (pet on hold)
  await c.login(2);
  await c.send({
    action: "meeting",
    id: appId,
    meeting: new Date(Date.now() + 864e5).toISOString(),
    details: "Meet at clinic",
  });
  await c.login(1);
  await c.send({ action: "confirm", id: appId });
  await c.login(2);
  await c.send({ action: "accept", id: appId });

  // Admin sees structured details, synced pet_status='hold', and appCounts.accepted >= 1
  await c.login(4);
  const adm1 = await c.admin();
  const appRec = adm1.applications.find((a: any) => a.id === appId);
  expect(appRec.applicant_details.full_name).toBe("Alex Morgan");
  expect(appRec.pet_status).toBe("hold");
  expect(adm1.appCounts.accepted).toBeGreaterThanOrEqual(1);

  // Admin releases hold -> pet returns to available & app returns to reviewing
  expect(
    (
      await c.send({
        action: "adminAppAction",
        id: appId,
        op: "reopen_hold",
        reason: "Caregiver requested hold release",
      })
    ).ok,
  ).toBe(true);
  const adm2 = await c.admin();
  const appAfterReopen = adm2.applications.find((a: any) => a.id === appId);
  expect(appAfterReopen.status).toBe("reviewing");
  expect(appAfterReopen.pet_status).toBe("available");

  // Admin closes application with audit reason
  expect(
    (
      await c.send({
        action: "adminAppAction",
        id: appId,
        op: "close_application",
        reason: "Duplicate inquiry resolved",
      })
    ).ok,
  ).toBe(true);
  const adm3 = await c.admin();
  expect(adm3.applications.find((a: any) => a.id === appId).status).toBe(
    "closed",
  );
  expect(
    adm3.audit.some(
      (a: any) => a.action === "adminAppAction" && a.record === appId,
    ),
  ).toBe(true);
});

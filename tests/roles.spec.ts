import { test, expect } from "@playwright/test";
test("organization staff boundaries, private files, reports and opt-in alerts", async ({
  request,
}) => {
  const post = async (
    action: string,
    fields: Record<string, unknown> = {},
    ok = true,
  ) => {
    const res = await request.post("/api/platform", {
      data: { action, ...fields },
    });
    expect(res.ok(), await res.text()).toBe(ok);
  };
  const login = (role: number) => post("demo", { role });
  const dash = async () =>
    (await request.get("/api/platform?view=dashboard")).json();
  await login(2);
  const file = await request.post("/api/upload", {
    multipart: {
      private: "true",
      file: {
        name: "verification.pdf",
        mimeType: "application/pdf",
        buffer: Buffer.from("%PDF-1.4\nDemo document"),
      },
    },
  });
  expect(file.ok()).toBeTruthy();
  const { url } = await file.json();
  await post("organization", {
    name: "Demo foster network",
    description: "A local foster team.",
    verification: url,
  });
  const org = (await dash()).organizations.find(
    (o: any) => o.name === "Demo foster network",
  ).id;
  await login(1);
  expect((await request.get("/api/document?key=" + url)).status()).toBe(403);
  expect((await dash()).organizations.some((o: any) => o.id === org)).toBe(
    false,
  );
  await post("orgDecision", { id: org, approve: true }, false);
  await login(4);
  expect((await request.get("/api/document?key=" + url)).ok()).toBeTruthy();
  await post("orgDecision", { id: org, approve: true });
  await login(2);
  await post("staff", { org, email: "adopter@example.test" });
  await login(1);
  expect(
    (await dash()).organizations.some((o: any) => o.id === org && o.mine),
  ).toBe(true);
  await post("listing", {
    name: "Juniper",
    org,
    breed: "Domestic Shorthair",
    species: "Cat",
    city: "Denver, CO",
    postal: "80202",
    months: 18,
    sex: "Female",
    size: "Small",
    story: "A friendly cat.",
    photos: ["/media/luna.webp"],
    submit: false,
  });
  const pet = (await dash()).pets.find((p: any) => p.name === "Juniper").id;
  await login(3);
  expect((await dash()).pets.some((p: any) => p.id === pet)).toBe(false);
  await login(2);
  expect((await dash()).pets.some((p: any) => p.id === pet)).toBe(true);
  await post("removeStaff", {
    org,
    person: "00000000-0000-4000-8000-000000000001",
  });
  await login(1);
  expect((await dash()).pets.some((p: any) => p.id === pet)).toBe(false);
  await post("report", {
    pet: "10000000-0000-4000-8000-000000000003",
    reason: "Please verify the listing.",
  });
  await login(4);
  const report = (await dash()).reports.find(
    (r: any) => r.reason === "Please verify the listing.",
  );
  await post("resolve", { id: report.id });
  expect((await dash()).reports.some((r: any) => r.id === report.id)).toBe(
    false,
  );
});
test("sign-in, dashboard and newsletter are usable through the browser", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await page.getByRole("button", { name: "Adopter", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Account", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("link", { name: "My dashboard" }).first().click();
  await expect(
    page.getByRole("heading", { name: "My dashboard" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Saved searches", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Newsletter email" })
    .fill("reader@example.test");
  await page.getByRole("button", { name: "Subscribe", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("subscribed");
});

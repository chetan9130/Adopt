import { test, expect } from "@playwright/test";

test("search combines radius, source, compatibility and animal attributes", async ({
  page,
}) => {
  await page.goto(
    "/pets?location=78701&distance=5&species=Dog&age=Adult&sex=Male&compat=Children&source=Shelter",
  );
  const cards = page.locator(".resultGrid .petCard");
  await expect(cards).toHaveCount(2);
  await expect(cards.filter({ hasText: "Archie" })).toBeVisible();
  await page
    .getByRole("combobox", { name: "Size", exact: true })
    .selectOption("Medium");
  await page.getByRole("button", { name: "Find pets" }).click();
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toContainText("Archie");
  await page
    .getByRole("combobox", { name: "Special needs" })
    .selectOption("yes");
  await page.getByRole("button", { name: "Find pets" }).click();
  await expect(
    page.getByRole("heading", { name: "No pets match these filters" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Clear filters" }).click();
  await expect(page.getByRole("link", { name: "Meet Buddy" })).toBeVisible();
});

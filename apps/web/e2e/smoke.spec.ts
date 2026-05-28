import { test, expect } from "@playwright/test";

test.describe("MuscleBuilder e2e", () => {
  test("homepage loads", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Dashboard/i })).toBeVisible();
  });

  test("calculator page via API", async ({ request }) => {
    const res = await request.post("http://localhost:8000/calc/1rm", {
      data: { weight: 100, reps: 5 },
    });
    expect(res.ok()).toBeTruthy();
    const body = await res.json();
    expect(body.average).toBeGreaterThan(100);
  });
});

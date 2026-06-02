import { test, expect } from "@playwright/test";
import path from "node:path";
const example = path.resolve("../data/samples/customers.csv");
test("overview, individual explanation and batch export", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (
      e.type() === "error" &&
      !e.text().includes("422 (Unprocessable Entity)")
    )
      errors.push(e.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Customer segments" }),
  ).toBeVisible();
  await expect(page.locator(".chart .recharts-area-curve")).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({ path: "../docs/overview.png", fullPage: true });
  await page.getByLabel("Segment field").selectOption("PaymentMethod");
  await expect(page.getByText("Electronic check")).toBeVisible();
  await page.getByRole("navigation").getByText("Predict risk").click();
  await page.getByRole("button", { name: "Predict risk" }).click();
  await expect(page.getByText("Top SHAP contributions")).toBeVisible();
  const info = await (await page.request.get("/api/v1/model-info")).json();
  const response = await page.request.post("/api/v1/predict", {
    data: info.sample,
  });
  expect(response.ok()).toBeTruthy();
  const { risk } = await response.json();
  await expect(page.locator(".result strong")).toHaveText(
    (100 * risk).toFixed(1) + "%",
  );
  await page.screenshot({ path: "../docs/prediction.png", fullPage: true });
  await page.getByLabel("Tenure", { exact: true }).fill("-1");
  expect(
    await page
      .getByLabel("Tenure", { exact: true })
      .evaluate((el) => el.matches(":invalid")),
  ).toBeTruthy();
  await page.getByText("Batch scoring", { exact: true }).first().click();
  await page.getByLabel("Customer CSV").setInputFiles({
    name: "bad.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("oops"),
  });
  await page.getByRole("button", { name: "Score batch" }).click();
  await expect(page.getByRole("alert")).toContainText("header");
  await page.getByLabel("Customer CSV").setInputFiles(example);
  await page.getByRole("button", { name: "Score batch" }).click();
  await expect(page.getByText(/3 predictions/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByText("Download predictions").click();
  expect((await download).suggestedFilename()).toEqual("predictions.csv");
  expect(errors).toEqual([]);
});
test("retention, drift, report and narrow screen", async ({ page }) => {
  await page.goto("/#Retention%20plan");
  await page.getByText("Compare thresholds").click();
  await expect(page.getByText("Expected net")).toBeVisible();
  await page.getByRole("navigation").getByText("Data drift").click();
  await page.getByText("Simulate drift").click();
  await expect(page.getByText(/Simulated data/)).toBeVisible();
  await page.getByRole("navigation").getByText("Model report").click();
  await expect(page.getByText("Model comparison")).toBeVisible();
  for (const width of [820, 390]) {
    await page.setViewportSize({ width, height: 844 });
    for (const a of await page
      .getByRole("navigation")
      .getByRole("link")
      .all()) {
      await a.click();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBeTruthy();
    }
  }
});
test("loading and failed startup", async ({ page }) => {
  let finish!: () => void;
  const wait = new Promise<void>((resolve) => (finish = resolve));
  await page.route("**/api/v1/metrics", async (route) => {
    await wait;
    await route.fulfill({
      status: 503,
      json: { error: { message: "Model unavailable" } },
    });
  });
  await page.goto("/");
  await expect(page.getByRole("status")).toBeVisible();
  finish();
  await expect(page.getByRole("alert")).toContainText("Model unavailable");
});

import { expect, test } from "@playwright/test";

test("Explore live distributions, search, and configure the workspace", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Customer segments" }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  for (const [width, height] of [
    [1440, 1000],
    [1280, 800],
    [820, 1024],
    [390, 844],
    [320, 680],
  ]) {
    await page.setViewportSize({ width, height });
    await expect
      .poll(() =>
        page
          .locator(".chart svg")
          .first()
          .evaluate((el) =>
            Math.abs(
              el.getBoundingClientRect().width -
                (el.closest(".chart")?.clientWidth || 0),
            ),
          ),
      )
      .toBeLessThan(4);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await page.screenshot({
      path: "../artifacts/ui-" + width + ".png",
      fullPage: true,
    });
  }
  await page.setViewportSize({ width: 1280, height: 860 });
  await page.getByLabel("Chart measure").selectOption("churned");
  await expect(page.locator(".key")).toContainText("Churned customers");
  await page.getByLabel("Mix breakdown").selectOption("PaymentMethod");
  await page.getByRole("button", { name: "Churned", exact: true }).click();
  const data = await (await page.request.get("/api/v1/analytics")).json();
  await expect(page.locator(".mix strong")).toHaveText(
    data.churned.toLocaleString("en-US"),
  );
  await expect(page.locator(".tracks li")).toHaveCount(
    data.segments.PaymentMethod.length,
  );
  await page.getByLabel("Toggle sidebar").click();
  await expect(page.getByRole("navigation")).toBeHidden();
  await page.getByLabel("Toggle sidebar").click();
  await page.getByRole("button", { name: "Settings", exact: true }).click();
  await page.getByLabel("Compact table rows").check();
  await page.keyboard.press("Escape");
  await page.reload();
  await expect(page.locator(".compact")).toBeVisible();
  await page.keyboard.press("Control+k");
  await page.getByLabel("Find a page").fill("unknown page");
  await expect(page.getByText(/No matching pages/)).toBeVisible();
  await page.getByLabel("Find a page").fill("model report");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Model comparison")).toBeVisible();
  await page.getByLabel("Sort candidates").selectOption("ap");
  await page.getByLabel("Error breakdown").selectOption("InternetService");
  await expect(page.getByText("Fiber optic", { exact: true })).toBeVisible();
  await page.screenshot({ path: "../artifacts/ui-report.png" });
  expect(errors).toEqual([]);
});

test("Filter a scored CSV without losing the batch and inspect the simulated plan", async ({
  page,
}) => {
  await page.goto("/#Batch%20scoring");
  await page
    .getByLabel("Customer CSV")
    .setInputFiles("../data/samples/customers.csv");
  await page.getByRole("button", { name: "Score batch" }).click();
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await page.screenshot({ path: "../artifacts/ui-batch.png" });
  await page.getByLabel("Risk segment").selectOption("High");
  await expect(
    page.getByRole("cell", { name: "Low", exact: true }),
  ).toHaveCount(0);
  await page.getByLabel("Risk segment").selectOption("All");
  await expect(page.locator("tbody tr")).toHaveCount(3);
  await page.getByRole("link", { name: "Retention plan" }).click();
  await page.getByRole("button", { name: "Compare thresholds" }).click();
  await expect(page.getByText("Expected net")).toBeVisible();
  await page.screenshot({ path: "../artifacts/ui-retention.png" });
  await page.getByRole("link", { name: "Data drift" }).click();
  await page
    .getByLabel("Optional CSV")
    .setInputFiles("../data/samples/customers.csv");
  await page.getByRole("button", { name: "Compare CSV" }).click();
  await expect(page.getByText(/Uploaded data/)).toBeVisible();
  await page.screenshot({ path: "../artifacts/ui-drift.png" });
});

test("Missing model retains template access and recovers on retry", async ({
  page,
}) => {
  const route = "**/api/v1/{analytics,model-info,metrics}";
  await page.route(route, (r) =>
    r.fulfill({
      status: 503,
      json: { error: { message: "Model unavailable" } },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("Model unavailable");
  await expect(page.getByRole("link", { name: "CSV template" })).toBeVisible();
  await page.unroute(route);
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByRole("heading", { name: "Customer segments" }),
  ).toBeVisible();
});

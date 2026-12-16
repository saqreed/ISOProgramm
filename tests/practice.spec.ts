import { expect, test } from "@playwright/test";

test("практический расчёт, графики, CSV и Word", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Практический расчёт" }).click();
  await page.getByRole("button", { name: "Загрузить вариант A" }).click();
  await expect(
    page.getByRole("definition").filter({ hasText: /^0,8438$/ }),
  ).toBeVisible();
  await expect(page.getByText("P95 = 360 мс", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Сохранить замер качества" }).click();
  await expect(page.getByText("Первый замер сохранён.", { exact: false })).toBeVisible();
  await expect(
    page.getByRole("img", { name: "Гистограмма задержек по интервалам" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /График прогноза/ }),
  ).toBeVisible();
  await page.getByLabel("Загрузить CSV или TXT").setInputFiles({
    name: "measurements.csv",
    mimeType: "text/csv",
    buffer: Buffer.from("latency_ms\n3,5\n2\n7\n"),
  });
  await expect(page.getByText("P95 = 7 мс", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Сохранить замер качества" }).click();
  await expect(page.getByRole("img", { name: /Динамика общего качества/ })).toBeVisible();
  const dynamics = page.getByRole("img", { name: /Динамика общего качества/ });
  const qualityLine = dynamics.locator("path").first();
  await expect(qualityLine).toHaveAttribute("d", /H.+V/);
  await page.getByRole("group", { name: "Динамика качества" }).getByRole("button", { name: "Плавно" }).click();
  await expect(qualityLine).toHaveAttribute("d", /C/);
  const history = await page.evaluate(() => JSON.parse(localStorage.getItem("kvalitet-quality-history-v1")!));
  expect(history).toHaveLength(2);
  expect(history.map((s: { elapsedHours: number }) => s.elapsedHours)).toEqual([0, 72]);
  expect(history[0].quality).toBeCloseTo(0.8438, 4);
  expect(history[1].quality).toBeGreaterThan(history[0].quality);
  await page.reload();
  await page.getByRole("button", { name: "Практический расчёт" }).click();
  await expect(page.getByText("P95 = 7 мс", { exact: true })).toBeVisible();
  await expect(page.getByText(/Шкала 0–1 · период 0–720 ч · замеров: 2/)).toBeVisible();
  const reportHref = await page
    .getByRole("link", { name: "Отчёт Word" })
    .getAttribute("href");
  const report = await page.request.get(new URL(reportHref!, page.url()).href);
  expect(report.ok()).toBe(true);
  expect((await report.body()).subarray(0, 2).toString()).toBe("PK");
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});

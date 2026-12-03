import { expect, test } from "@playwright/test";

test("основная оценка сравнивает измерения с требованиями и сохраняет профиль", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: "Оценка качества по требованиям" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "Оценка не завершена" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Загрузить пример SQuaRE" }).click();
  await expect(
    page.getByRole("heading", { name: "Требования не выполнены" }),
  ).toBeVisible();
  await expect(page.getByRole("row", { name: /PTb-1-G/ })).toContainText(
    "144,3 мс",
  );
  await page.getByRole("link", { name: "SCo-1-G", exact: true }).click();
  await page
    .getByRole("textbox", { name: /Элементы, доступные без разрешения/ })
    .fill("0");
  await expect(
    page.getByRole("heading", { name: "Требования выполнены" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Требования выполнены" }),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390);
});

test("3D-вид переключается на проекцию и показывает сечение при выбранном времени", async ({
  page,
}) => {
  await page.goto("/?view=practice");
  await page.getByRole("button", { name: "Загрузить вариант A" }).click();
  await expect(
    page.getByRole("img", { name: /Трёхмерная поверхность/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Проекция сверху" }).click();
  await expect(
    page.getByRole("img", { name: /Проекция сверху на время/ }),
  ).toBeVisible();
  await page
    .getByRole("textbox", { name: "Точное время среза, ч" })
    .fill("1,5");
  await expect(
    page.getByRole("img", {
      name: "Временные срезы надёжности, выбранный момент 1,5 ч",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Выбранный срез, 1,5 ч", { exact: true }),
  ).toBeVisible();
  await expect(
    page.getByText("Максимум за период", { exact: true }),
  ).toBeVisible();
  const chart = page.getByRole("img", { name: /Временные срезы надёжности/ });
  await expect(chart.locator("circle")).toHaveCount(9);
  await page
    .getByRole("group", { name: "Контрольные моменты" })
    .getByRole("button", { name: "0,25", exact: true })
    .click();
  await expect(
    page.getByText("Выбранный срез, 180 ч", { exact: true }),
  ).toBeVisible();
  await page.getByRole("slider", { name: "Время на проекции" }).focus();
  await page.keyboard.press("Home");
  await expect(page.getByText(/При t = 0 ч.*модель даёт/)).toContainText(
    "100 %",
  );
  await expect(
    page.getByRole("img", {
      name: "Временные срезы надёжности, выбранный момент 0 ч",
    }),
  ).toBeVisible();
});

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
  const plane = page.locator(".projection-plane");
  const initialPlane = await plane.getAttribute("points");
  await page.getByLabel("Точное время среза, ч").fill("0");
  await expect(plane).not.toHaveAttribute("points", initialPlane!);
  await page.getByRole("button", { name: "Проекция сверху" }).click();
  await expect(
    page.getByRole("img", { name: /Проекция сверху на время/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Надёжность λ" }).click();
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
  await expect(chart.locator(".slice-point")).toHaveCount(9);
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

test("лепестковая диаграмма меняет срез, проверяет ввод и сохраняет ряд", async ({
  page,
}) => {
  await page.goto("/?view=practice#time-slices");
  const section = page.locator("#time-slices");
  const chart = section.getByRole("img", {
    name: /Радиальный профиль нагрузки/,
  });
  await expect(chart).toBeInViewport();
  await expect(chart.locator(".slice-point")).toHaveCount(24);
  await expect(chart.getByText("U24", { exact: true })).toBeVisible();
  const polygon = chart.locator("polygon.selected");
  const before = await polygon.getAttribute("points");
  await section.getByRole("button", { name: "0,25", exact: true }).click();
  await expect(polygon).not.toHaveAttribute("points", before!);
  await section.getByLabel("Выбранный луч").selectOption("2");
  await expect(section.locator(".slice-value")).toHaveText("0,39");
  await section.getByText("Изменить ряд U03").click();
  const field = section.getByRole("textbox", { name: "180 ч", exact: true });
  const apply = section.getByRole("button", { name: "Применить" });
  await field.fill("1,1");
  await expect(apply).toBeDisabled();
  await field.fill("0,84");
  await apply.click();
  await expect(section.locator(".slice-value")).toHaveText("0,84");
  await page.reload();
  await section.getByLabel("Выбранный луч").selectOption("2");
  await section.getByLabel("Точное время среза, ч").fill("270");
  await expect(section.locator(".slice-value")).toHaveText("0,56");
  await section.getByText("Изменить ряд U03").click();
  await section.getByRole("button", { name: "Вернуть пример" }).click();
  await expect(section.locator(".slice-value")).toHaveText("0,335");
});

test("срез движется по оси времени, ракурс не меняет значения", async ({
  page,
}) => {
  await page.goto("/?view=practice#time-slices");
  const section = page.locator("#time-slices");
  const plane = section.locator(".radar-plane");
  const time = section.getByLabel("Точное время среза, ч");
  const value = section.locator(".slice-value");
  await time.fill("0");
  const bottom = Number(await plane.getAttribute("cy"));
  await time.fill("720");
  expect(Number(await plane.getAttribute("cy"))).toBeLessThan(bottom);
  await time.fill("45");
  await expect(value).toHaveText("0,6906");
  const depth = Number(await plane.getAttribute("ry"));
  await section.getByLabel("Угол обзора").press("End");
  expect(Number(await plane.getAttribute("ry"))).toBeGreaterThan(depth);
  await section.getByRole("button", { name: "Вид сверху" }).click();
  await expect(plane).toHaveCount(0);
  await expect(value).toHaveText("0,6906");
  await section.getByRole("button", { name: "Ступенями" }).click();
  await expect(value).toHaveText("0,65");
  await time.fill("180");
  await expect(value).toHaveText("0,91");
  await page.reload();
  await expect(
    section.getByRole("button", { name: "Ступенями" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("все срезы вращаются вместе, перетаскивание не меняет время или луч", async ({
  page,
}) => {
  await page.goto("/?view=practice#time-slices");
  const section = page.locator("#time-slices");
  const chart = section.getByRole("img", { name: /Радиальный профиль/ });
  const layers = chart.locator(".radar-layer");
  await expect(layers).toHaveCount(4);
  const current = chart.locator("polygon.selected");
  const other = layers.first().locator("polygon");
  const initial = await current.getAttribute("points");
  const initialOther = await other.getAttribute("points");
  const time = section.getByLabel("Точное время среза, ч");
  const ray = section.getByLabel("Выбранный луч");
  await ray.selectOption("3");
  await chart.evaluate((node) => node.scrollIntoView({ block: "center" }));
  const box = (await layers.first().boundingBox())!;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;
  await page.mouse.move(x, y);
  await page.mouse.down();
  await page.mouse.move(x + 95, y - 32, { steps: 6 });
  await page.mouse.up();
  await expect(current).not.toHaveAttribute("points", initial!);
  await expect(other).not.toHaveAttribute("points", initialOther!);
  await expect(time).toHaveValue("360");
  await expect(ray).toHaveValue("3");
  await section.getByRole("button", { name: "Сбросить ракурс" }).click();
  await expect(current).toHaveAttribute("points", initial!);
  await expect(other).toHaveAttribute("points", initialOther!);
  await layers.first().click();
  await expect(time).toHaveValue("0");
  await time.fill("90");
  await expect(layers).toHaveCount(5);
  await chart.press("ArrowRight");
  await expect(section.locator(".radar-interaction")).toContainText(
    "Поворот 5°",
  );
  await section.getByLabel("Все срезы").uncheck();
  await expect(layers).toHaveCount(0);
  await expect(time).toHaveValue("90");
  await expect(ray).toHaveValue("3");
});

import { expect, test, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const artifacts = process.env.QA_DIR || join(tmpdir(), "kvalitet-qa");
test.beforeEach(async ({ page }) => {
  await page.goto("/?view=assessments");
});
async function create(page: Page, name = "Тестовый продукт") {
  await page.getByRole("button", { name: "Новая оценка", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Название продукта", exact: true })
    .fill(name);
  await page
    .getByRole("button", { name: "Создать оценку", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Версия продукта *", exact: true })
    .fill("1.0");
  await page
    .getByRole("textbox", { name: "Эксперт *", exact: true })
    .fill("Тестовый эксперт");
}

test("complete all 40 questions, preserve result and lock after reload", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await create(page);
  await page
    .getByRole("button", { name: "Перейти к вопросам", exact: true })
    .click();
  for (let i = 0; i < 9; i++) {
    for (const button of await page
      .getByRole("button", { name: "8", exact: true })
      .all())
      await button.click();
    if (i === 0) {
      await page
        .getByRole("checkbox", { name: "Не применимо", exact: true })
        .first()
        .check();
      await expect(
        page.getByRole("textbox", { name: "Обоснование исключения *" }),
      ).toHaveAttribute("aria-invalid", "true");
      await page
        .getByRole("textbox", { name: "Обоснование исключения *" })
        .fill("Не относится к выбранному контексту.");
    }
    await page
      .getByRole("button", {
        name: i < 8 ? "Далее" : "К результатам",
        exact: true,
      })
      .click();
  }
  await expect(page.locator(".big-rating")).toHaveText("8/ 10");
  await expect(
    page.getByRole("button", { name: "Завершить оценку", exact: true }),
  ).toBeEnabled();
  await page
    .getByRole("button", { name: "Завершить оценку", exact: true })
    .click();
  await expect(
    page.getByText("Итоговый рейтинг", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page
    .getByRole("button", { name: "Открыть Тестовый продукт", exact: true })
    .click();
  await expect(page.locator(".big-rating")).toHaveText("8/ 10");
  await page
    .getByRole("tab", { name: "Паспорт продукта", exact: true })
    .click();
  await expect(
    page.getByRole("textbox", { name: "Название продукта *", exact: true }),
  ).toBeDisabled();
  expect(errors).toEqual([]);
});

test("publish methodology with validated weights and preserve existing assessment", async ({
  page,
}) => {
  await create(page);
  await page
    .getByRole("button", { name: "Настройки анкет", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Создать новую версию", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Название методики", exact: true })
    .fill("Методика команды");
  await page
    .getByRole("spinbutton", {
      name: "Вес: Функциональная пригодность",
      exact: true,
    })
    .fill("30");
  await expect(
    page.getByRole("button", { name: "Опубликовать v2" }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Распределить поровну", exact: true })
    .first()
    .click();
  await page
    .getByRole("checkbox", { name: "Критический вопрос", exact: true })
    .first()
    .check();
  await page.getByRole("button", { name: "Опубликовать v2" }).click();
  await expect(
    page.getByRole("combobox", { name: "Опубликованная версия" }),
  ).toContainText("Методика команды · v2");
  await page
    .getByRole("button", { name: "Экспертные анкеты", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Открыть Тестовый продукт", exact: true })
    .click();
  await expect(
    page.getByText("Базовая экспертная методика · версия 1 · шкала 1–10", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Все оценки", exact: true }).click();
  await page.getByRole("button", { name: "Новая оценка", exact: true }).click();
  const newestId = await page
    .getByRole("combobox", { name: "Методика", exact: true })
    .locator("option")
    .last()
    .getAttribute("value");
  expect(newestId).not.toBeNull();
  await expect(
    page.getByRole("combobox", { name: "Методика", exact: true }),
  ).toHaveValue(newestId!);
});

test("download JSON and CSV, import without duplicates, reject malformed file", async ({
  page,
  browser,
}) => {
  await page
    .getByRole("button", { name: "Посмотреть пример", exact: true })
    .click();
  const downloadEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "JSON", exact: true }).click();
  const download = await downloadEvent;
  const raw = await readFile((await download.path())!, "utf8");
  const data = JSON.parse(raw);
  expect(data.assessments).toHaveLength(1);
  expect(Object.keys(data.assessments[0].answers)).toHaveLength(40);
  const csvEvent = page.waitForEvent("download");
  await page.getByRole("button", { name: "CSV", exact: true }).click();
  const csv = await readFile((await (await csvEvent).path())!, "utf8");
  expect(csv).toContain("Общий рейтинг (1–10)");
  expect(csv).toContain("Демонстрационные данные");
  const fresh = await browser.newContext();
  const imported = await fresh.newPage();
  await imported.goto("http://127.0.0.1:4174/?view=assessments");
  const file = {
    name: "backup.json",
    mimeType: "application/json",
    buffer: Buffer.from(raw),
  };
  await imported
    .getByLabel("Выберите резервную копию JSON")
    .setInputFiles(file);
  await imported
    .getByRole("button", { name: "Добавить данные", exact: true })
    .click();
  await expect(
    imported.getByRole("button", {
      name: "Открыть Портал команды",
      exact: true,
    }),
  ).toBeVisible();
  await imported
    .getByLabel("Выберите резервную копию JSON")
    .setInputFiles(file);
  await imported
    .getByRole("button", { name: "Добавить данные", exact: true })
    .click();
  await expect(
    imported.getByRole("button", {
      name: "Открыть Портал команды",
      exact: true,
    }),
  ).toHaveCount(1);
  await imported.getByLabel("Выберите резервную копию JSON").setInputFiles({
    name: "bad.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(imported.getByRole("status")).toContainText("Структура файла");
  await expect(
    imported.getByRole("button", {
      name: "Открыть Портал команды",
      exact: true,
    }),
  ).toHaveCount(1);
  await fresh.close();
});

test("revisions, search and deletion with confirmation", async ({ page }) => {
  await page
    .getByRole("button", { name: "Посмотреть пример", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Создать ревизию", exact: true })
    .click();
  await page
    .getByRole("textbox", { name: "Название продукта *", exact: true })
    .fill("Новая ревизия");
  await page.getByRole("button", { name: "Все оценки", exact: true }).click();
  await page
    .getByRole("textbox", { name: "Поиск оценок", exact: true })
    .fill("Новая");
  await expect(
    page.getByRole("button", { name: "Открыть Портал команды", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Удалить Новая ревизия", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Удалить оценку?" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Удалить оценку", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Открыть Новая ревизия", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("textbox", { name: "Поиск оценок", exact: true })
    .fill("");
  await expect(
    page.getByRole("button", { name: "Открыть Портал команды", exact: true }),
  ).toBeVisible();
});

test("mobile layout and print report retain questions and avoid page overflow", async ({
  page,
}) => {
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({
    path: join(artifacts, "desktop-home.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Посмотреть пример", exact: true })
    .click();
  await page.screenshot({
    path: join(artifacts, "desktop-results.png"),
    fullPage: true,
  });
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: join(artifacts, "mobile-results.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Открыть меню", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Настройки анкет", exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Закрыть меню", exact: true })
    .last()
    .click();
  await page
    .getByRole("tab", { name: "Оценка характеристик", exact: true })
    .click();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({
    path: join(artifacts, "mobile-questions.png"),
    fullPage: true,
  });
  await page.getByRole("tab", { name: "Результаты", exact: true }).click();
  await page.evaluate(() => {
    window.print = () => {};
  });
  await page.getByRole("button", { name: "Печать / PDF", exact: true }).click();
  await expect(page.locator(".results details[open]")).toHaveCount(0);
  await page.evaluate(() =>
    document
      .querySelectorAll<HTMLDetailsElement>(".results details")
      .forEach((d) => {
        d.open = true;
      }),
  );
  await page.emulateMedia({ media: "print" });
  await page.pdf({
    path: join(artifacts, "report.pdf"),
    format: "A4",
    printBackground: true,
  });
  expect(
    (await readFile(join(artifacts, "report.pdf"))).length,
  ).toBeGreaterThan(15000);
});

test("damaged storage is preserved and concurrent tabs stop overwrites", async ({
  page,
  context,
}) => {
  const original = await page.evaluate(() =>
    localStorage.getItem("kvalitet-workspace-v1"),
  );
  await page.evaluate(() =>
    localStorage.setItem("kvalitet-workspace-v1", "{broken"),
  );
  await page.reload();
  await expect(page.getByRole("alert")).toContainText(
    "Исходная копия сохранена",
  );
  expect(
    await page.evaluate(() => localStorage.getItem("kvalitet-workspace-v1")),
  ).toBe("{broken");
  await page.getByLabel("Выберите резервную копию JSON").setInputFiles({
    name: "recovery.json",
    mimeType: "application/json",
    buffer: Buffer.from(original!),
  });
  await page
    .getByRole("button", { name: "Восстановить данные", exact: true })
    .click();
  await expect(page.locator("main")).not.toHaveAttribute("inert", "");
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).some(
        (key) =>
          key.startsWith("kvalitet-workspace-v1-recovery-") &&
          localStorage.getItem(key) === "{broken",
      ),
    ),
  ).toBe(true);
  const second = await context.newPage();
  await second.goto("http://127.0.0.1:4174/?view=assessments");
  await second
    .getByRole("button", { name: "Посмотреть пример", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("другой вкладке");
  await expect(page.locator("main")).toHaveAttribute("inert", "");
});

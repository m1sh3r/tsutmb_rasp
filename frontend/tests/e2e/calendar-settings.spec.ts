import {expect, test} from "@playwright/test";

import {setupApiMocks} from "./fixtures";

test("Calendar tab selects a date, checks room occupancy, and opens schedule", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#calendar");

  await expect(page.locator(".intro")).toContainText("НОЯБРЬ — ДЕКАБРЬ 2026");

  const decemberMonth = page.locator(".month").nth(1);

  await decemberMonth.getByRole("button", {name: /^10\b/}).click();

  await page.locator(".calendar-room input").fill("101 - К9");
  await page.getByRole("button", {name: "Проверить на выбранную дату"}).click();

  await expect(page.locator(".calendar-room-results")).toContainText(
    "Математический анализ"
  );

  await page.getByRole("button", {name: "Открыть расписание"}).click();
  await expect(page).toHaveURL(/date=2026-12-10.*#schedule$/);
});

test("Settings persist default group and mode across page reload", async ({page}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#settings");

  await expect(page.locator(".settings optgroup")).toHaveCount(2);

  await page.locator(".settings select").nth(0).selectOption("0402/1014");
  await page.locator(".settings select").nth(1).selectOption("week");

  const saved = await page.evaluate(() => localStorage.getItem("tsu-settings"));

  expect(saved).toContain('"group":"0402/1014"');
  expect(saved).toContain('"mode":"week"');

  await page.goto("/");
  await expect(page).toHaveURL(/group=0402%2F1014/);
  await expect(page).toHaveURL(/mode=week/);
  await expect(page.locator(".day-panel")).toContainText("Понедельник — суббота");
});

test("Sidebar navigation switches cleanly across all tabs", async ({page}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await page.getByRole("button", {exact: true, name: "Аудитории"}).click();
  await expect(page).toHaveURL(/#rooms$/);
  await expect(page.locator(".intro h1")).toHaveText("Аудитории");

  await page.getByRole("button", {exact: true, name: "Поиск"}).click();
  await expect(page).toHaveURL(/#search$/);
  await expect(page.locator(".intro h1")).toHaveText("Поиск занятий");

  await page.getByRole("button", {exact: true, name: "Календарь"}).click();
  await expect(page).toHaveURL(/#calendar$/);
  await expect(page.locator(".intro h1")).toHaveText("Календарь");

  await page.getByRole("button", {exact: true, name: "Настройки"}).click();
  await expect(page).toHaveURL(/#settings$/);
  await expect(page.locator(".intro h1")).toHaveText("Настройки");

  await page.getByRole("button", {exact: true, name: "Расписание"}).click();
  await expect(page).toHaveURL(/#schedule$/);
  await expect(page.locator(".intro h1")).toHaveText("Привет, студент!");

  await page.evaluate(() => {
    location.hash = "#search";
  });

  await expect(page.locator(".intro h1")).toHaveText("Поиск занятий");

  await page.goBack();
  await expect(page).toHaveURL(/#schedule$/);
  await expect(page.locator(".intro h1")).toHaveText("Привет, студент!");
});

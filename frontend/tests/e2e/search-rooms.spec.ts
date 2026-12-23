import {expect, test} from "@playwright/test";

import {setupApiMocks} from "./fixtures";

test("Quick search jumps to search tab, displays parity badge, and opens matched group", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await page.locator(".quick-search input").fill("Безопасность");
  await page.locator(".quick-search button[type='submit']").click();

  await expect(page).toHaveURL(/#search$/);
  await expect(page.locator(".results")).toContainText("Найдено: 1");
  await expect(page.locator(".results")).toContainText("Чётная неделя");

  await page.getByRole("button", {name: "Открыть группу"}).click();
  await expect(page).toHaveURL(/#schedule$/);
});

test("Search tab supports subject, teacher, and room fields plus empty state", async ({
  page,
}) => {
  const {searchRequests} = await setupApiMocks(page);

  await page.goto("/?group=0401%2F3004&date=2026-12-08#search");

  await page.locator(".tool-form select").selectOption("teacher");
  await page.locator(".tool-form input").fill("Лопатин");
  await page.getByRole("button", {name: "Найти занятия"}).click();

  await expect(page.locator(".results")).toContainText("Найдено: 1");
  expect(searchRequests.at(-1)).toEqual({field: "teacher", query: "Лопатин"});

  await page.locator(".tool-form select").selectOption("room");
  await page.locator(".tool-form input").fill("411-К2");
  await page.getByRole("button", {name: "Найти занятия"}).click();

  await expect(page.locator(".results")).toContainText("411 - К2");
  expect(searchRequests.at(-1)).toEqual({field: "room", query: "411-К2"});

  await page.locator(".tool-form select").selectOption("subject");
  await page.locator(".tool-form input").fill("несуществующий предмет");
  await page.getByRole("button", {name: "Найти занятия"}).click();
  await expect(page.locator(".empty-day")).toContainText("Таких пар нет");
});

test("Rooms tab shows single and multi-building occupancy and jumps to group schedule", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#rooms");

  await page.getByPlaceholder("Например, 501 - К9").fill("101-К9");
  await page.getByRole("button", {name: "Проверить"}).click();

  await expect(page.locator(".room-block")).toContainText("К9");
  await expect(page.locator(".room-block")).toContainText("ул. Тестовая, 1");
  await expect(page.locator(".room-block")).toContainText("Математический анализ");

  await page.getByPlaceholder("Например, 501 - К9").fill("303");
  await page.getByRole("button", {name: "Проверить"}).click();
  await expect(page.locator(".room-block")).toHaveCount(2);
  await expect(page.locator(".room-block").nth(1)).toContainText("303технопарк");

  await page.locator(".room-block .link-button").nth(1).click();
  await expect(page).toHaveURL(/group=0402%2F1014.*#schedule$/);
  await expect(page.locator(".day-panel")).toContainText("Дискретная математика");
});

test("Rooms tab handles Sunday and free weekday empty states", async ({page}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-13#rooms");

  await page.getByPlaceholder("Например, 501 - К9").fill("101 - К9");
  await page.getByRole("button", {name: "Проверить"}).click();
  await expect(page.locator(".empty-day")).toContainText("Пар нет");
  await expect(page.locator(".empty-day")).toContainText("В воскресенье занятий нет.");

  await page.locator(".tool-form input[type='date']").fill("2026-12-15");
  await page.getByRole("button", {name: "Проверить"}).click();
  await expect(page.locator(".empty-day")).toContainText("Занятий не найдено");
});

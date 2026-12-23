import {expect, test} from "@playwright/test";

import {GROUPS, setupApiMocks} from "./fixtures";

test("Day view renders side-by-side subgroups, navigates by arrows, and handles Sunday and outside-grid dates", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await expect(page.locator(".brand")).toContainText("ТГУ");

  await expect(page.getByRole("link", {name: "Открыть PDF"})).toHaveAttribute(
    "href",
    GROUPS[0].source_url
  );

  await expect(page.locator(".lesson-slot-grid")).toBeVisible();

  await expect(page.locator(".lesson-slot-grid .subgroup-tag")).toHaveText([
    "1 подгруппа",
    "2 подгруппа",
  ]);

  await expect(page.locator(".lesson-slot-grid")).toContainText("Петрова А. В.");
  await expect(page.locator(".lesson-slot-grid")).toContainText("Сидорова Е. Н.");

  await page.getByRole("button", {name: "Следующий день"}).click();
  await expect(page).toHaveURL(/date=2026-12-09/);
  await expect(page.locator(".day-panel")).toContainText("Безопасность пользователей");

  await page.getByRole("button", {name: "Предыдущий день"}).click();
  await expect(page).toHaveURL(/date=2026-12-08/);
  await expect(page.locator(".lesson-slot-grid")).toBeVisible();

  await page.goto("/?group=0401%2F3004&date=2026-12-13#schedule");
  await expect(page.locator(".empty-day")).toContainText("Пар нет");

  await page.goto("/?group=0401%2F3004&date=2026-01-15#schedule");
  await expect(page.locator(".empty-day")).toContainText("Неделя не определена");
});

test("Switching group within the same faculty updates URL and reloads lessons", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await expect(page.locator(".day-panel")).toContainText("Иностранный язык");

  await page.locator(".filters select").nth(1).selectOption("0401/2004");

  await expect(page).toHaveURL(/group=0401%2F2004/);
  await expect(page.locator(".day-panel")).toContainText("Программирование баз данных");
  await expect(page.locator(".day-panel")).toContainText("Соловьев Д. С.");
});

test("Switching faculty updates group selector and reloads day schedule", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await expect(page.locator(".day-panel")).toContainText("Иностранный язык");

  await page.locator(".filters select").nth(0).selectOption(GROUPS[2].faculty);

  await expect(page).toHaveURL(/group=0402%2F1014/);
  await expect(page.locator(".day-panel")).toContainText("Дискретная математика");
  await expect(page.locator(".day-panel")).toContainText("Смирнов О. П.");
});

test("Date picker popover switches months, jumps via week card, closes on Escape and outside click, and picks Today", async ({
  page,
}) => {
  await page.clock.setFixedTime(new Date("2026-12-09T09:00:00Z"));
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  const trigger = page.locator(".date-trigger");

  await trigger.click();

  const dialog = page.getByRole("dialog", {name: "Выбор даты"});

  await expect(dialog).toBeVisible();
  await expect(dialog.locator("button.has-lessons")).toHaveCount(3);

  await dialog.getByRole("button", {name: "Предыдущий месяц"}).click();
  await expect(dialog.locator("h2")).toContainText("ноябрь 2026");

  await dialog.getByRole("button", {name: "Следующий месяц"}).click();
  await expect(dialog.locator("h2")).toContainText("декабрь 2026");

  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();

  await trigger.click();
  await expect(dialog).toBeVisible();
  await page.locator(".intro h1").click();
  await expect(dialog).toBeHidden();

  await trigger.click();
  await dialog.locator(".week-card").click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/date=2026-12-15/);

  await trigger.click();
  await dialog.getByRole("button", {exact: true, name: "10"}).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/date=2026-12-10/);

  await trigger.click();
  await dialog.getByRole("button", {name: "Сегодня"}).click();
  await expect(dialog).toBeHidden();
  await expect(page).toHaveURL(/date=2026-12-09/);
  await expect(page.locator(".day-panel h2")).toContainText("Сегодня, 9");
});

test("Week and Group Grid modes use week-range picker, pass date_str, and snap back to Monday", async ({
  page,
}) => {
  const {gridRequests} = await setupApiMocks(page);

  await page.goto("/?group=0401%2F3004&date=2026-12-09#schedule");

  await page.getByRole("button", {exact: true, name: "Неделя"}).click();
  await expect(page.locator(".date-trigger")).toContainText("7 дек. – 12 дек.");
  await expect(page.locator(".day-panel")).toContainText("Понедельник — суббота");

  await page.locator(".date-trigger").click();

  const weekDialog = page.getByRole("dialog", {name: "Выбор недели"});

  await expect(weekDialog).toBeVisible();
  await expect(weekDialog.locator("button.in-week")).toHaveCount(6);
  await page.keyboard.press("Escape");

  await page.getByRole("button", {name: "Следующая неделя"}).click();
  await expect(page).toHaveURL(/date=2026-12-14/);
  await expect(page.locator(".date-trigger")).toContainText("14 дек. – 19 дек.");

  await page.getByRole("button", {exact: true, name: "Сетка группы"}).click();

  await expect(page.getByRole("link", {name: "Исходный PDF"})).toHaveAttribute(
    "href",
    GROUPS[0].source_url
  );

  await expect(page.locator("table")).toContainText("Архитектура сетей (14 дек)");

  await expect(page.locator(".half-grid .subgroup-tag")).toHaveText([
    "1 подгруппа",
    "2 подгруппа",
  ]);

  expect(gridRequests.at(-1)).toBe("2026-12-14");

  await page.getByRole("button", {name: "Предыдущая неделя"}).click();
  await expect(page).toHaveURL(/date=2026-12-07/);
  await expect(page.locator("table")).not.toContainText("Архитектура сетей (14 дек)");
  expect(gridRequests.at(-1)).toBe("2026-12-07");

  await page.getByRole("button", {exact: true, name: "День"}).click();
  await expect(page).toHaveURL(/date=2026-12-07/);
  await expect(page.locator(".date-trigger")).toContainText("Дата");
});

test("Rooms quick-card opens Rooms tab and unknown hash falls back to Schedule", async ({
  page,
}) => {
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await page.locator(".rooms-card").click();
  await expect(page).toHaveURL(/#rooms$/);
  await expect(page.locator(".intro h1")).toHaveText("Аудитории");

  await page.goto("/#unknown");
  await expect(page).toHaveURL(/#schedule$/);
  await expect(page.locator(".sidebar nav button")).toHaveCount(4);
  await expect(page.locator(".intro h1")).toHaveText("Привет, студент!");
});

import {expect, test} from "@playwright/test";

import {GROUPS, setupApiMocks} from "./fixtures";

test("Day view and Group Grid render conflict warning, missing/unknown building statuses, and empty grid", async ({
  page,
}) => {
  await page.route("**/api/**", async (route) => {
    const requestUrl = new URL(route.request().url());

    const pathname = requestUrl.pathname.replace(/^\/api/, "");

    if (pathname === "/groups") {
      await route.fulfill({json: GROUPS});

      return;
    }

    if (pathname === "/calendar") {
      await route.fulfill({json: []});

      return;
    }

    if (pathname.endsWith("/day")) {
      const today = {
        date: "2026-12-08",
        day_of_week: "Вторник",
        lessons: [
          {
            day_of_week: "Вторник",
            end_time: "10:05",
            lesson_id: "c-1",
            lesson_type: "Лекции",
            pair_number: 1,
            room: {
              address_status: "missing_address",
              building_address: null,
              building_label: "№ 7",
              building_number: 7,
              normalized_code: "102к7",
              raw_code: "102 - К7",
            },
            start_time: "08:30",
            subgroup: null,
            subject: "Философия",
            teacher: "Иванов И. И.",
            week_parity: "odd",
            weekday_index: 2,
          },
          {
            day_of_week: "Вторник",
            end_time: "10:05",
            lesson_id: "c-2",
            lesson_type: "Практ. раб.",
            pair_number: 1,
            room: {
              address_status: "unknown_building",
              building_address: null,
              building_label: null,
              building_number: null,
              normalized_code: "зал",
              raw_code: "Спортзал",
            },
            start_time: "08:30",
            subgroup: null,
            subject: "Физическая культура",
            teacher: null,
            week_parity: "odd",
            weekday_index: 2,
          },
        ],
        note: "две пары в одно время",
        parity: "odd",
        parity_label: "нечётная неделя",
        weekday_index: 2,
      };

      await route.fulfill({
        json: {
          faculty: GROUPS[0].faculty,
          group_code: GROUPS[0].group_code,
          parity: "odd",
          parity_label: "нечётная неделя",
          selected_date: "2026-12-08",
          source_url: GROUPS[0].source_url,
          today,
          tomorrow: today,
          week: [today],
        },
      });

      return;
    }

    if (pathname.startsWith("/groups/")) {
      await route.fulfill({
        json: {
          cells: [],
          faculty: GROUPS[0].faculty,
          group_code: GROUPS[0].group_code,
          source_url: GROUPS[0].source_url,
        },
      });

      return;
    }

    await route.fulfill({json: {}, status: 404});
  });

  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await expect(page.locator(".warning")).toContainText(
    "В одной половине расписания обнаружены две пары в одно время."
  );

  await expect(page.locator(".day-panel")).toContainText(
    "Адрес на сайте корпусов не найден"
  );

  await expect(page.locator(".day-panel")).toContainText("Код корпуса не распознан");
  await expect(page.locator(".day-panel")).toContainText("Преподаватель не указан");

  await page.getByRole("button", {exact: true, name: "Сетка группы"}).click();

  await expect(page.locator(".empty-day")).toContainText(
    "На выбранный двухнедельный период занятий в расписании не найдено."
  );
});

test("API error alert and empty groups notice render and can be dismissed", async ({
  page,
}) => {
  await page.route("**/api/**", async (route) => {
    const pathname = new URL(route.request().url()).pathname.replace(/^\/api/, "");

    if (pathname === "/groups") {
      await route.fulfill({json: GROUPS});

      return;
    }

    if (pathname === "/calendar") {
      await route.fulfill({json: []});

      return;
    }

    await route.fulfill({
      json: {detail: "База данных временно недоступна"},
      status: 500,
    });
  });

  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  const errorBanner = page.locator(".alert.error");

  await expect(errorBanner).toContainText("Не удалось выполнить запрос");
  await expect(errorBanner).toContainText("База данных временно недоступна");

  await errorBanner.getByRole("button", {name: "Закрыть"}).click();
  await expect(errorBanner).toBeHidden();
});

test("Empty groups response displays info notice that can be dismissed", async ({
  page,
}) => {
  await page.route("**/api/**", async (route) => {
    await route.fulfill({json: []});
  });

  await page.goto("/#schedule");

  const noticeBanner = page.locator(".alert.info");

  await expect(noticeBanner).toContainText("Список групп пуст");

  await noticeBanner.getByRole("button", {name: "Закрыть"}).click();
  await expect(noticeBanner).toBeHidden();
});

test("Mobile viewport renders schedule and date popover without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({height: 844, width: 390});
  await setupApiMocks(page);
  await page.goto("/?group=0401%2F3004&date=2026-12-08#schedule");

  await expect(page.locator(".lesson-slot-grid")).toBeVisible();

  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth - document.documentElement.clientWidth
  );

  expect(overflow).toBeLessThanOrEqual(1);

  await page.locator(".date-trigger").click();

  const dialog = page.getByRole("dialog", {name: "Выбор даты"});

  await expect(dialog).toBeVisible();

  const box = await dialog.boundingBox();

  expect(box).not.toBeNull();
  expect(box!.x).toBeGreaterThanOrEqual(0);
  expect(box!.x + box!.width).toBeLessThanOrEqual(390);
});

import assert from "node:assert/strict";

import test from "node:test";

import {
  addDaysIso,
  buildUrl,
  clampCalendarMonth,
  dateLabel,
  dayHeading,
  emptyDayTitle,
  groupLessonsBySlot,
  nextDayHeading,
  parityShortLabel,
  parseTabFromHash,
  parseUrlState,
  roomAddressLabel,
  roomLabel,
  shortDate,
  subjectIcon,
  timeLabel,
  weekDatesFor,
  weekParityLabel,
  weekRangeLabel,
} from "../src/formatters.ts";

void test("parseTabFromHash accepts valid tabs and defaults to schedule", () => {
  assert.equal(parseTabFromHash("#qa"), "qa");
  assert.equal(parseTabFromHash("#calendar"), "calendar");
  assert.equal(parseTabFromHash("#unknown"), "schedule");
  assert.equal(parseTabFromHash(""), "schedule");
});

void test("parseUrlState reads group, date, mode, and rejects invalid values", () => {
  assert.deepEqual(parseUrlState("?group=0401%2F3004&date=2026-12-08&mode=week", "#schedule"), {
    date: "2026-12-08",
    group: "0401/3004",
    mode: "week",
    tab: "schedule",
  });
  assert.deepEqual(parseUrlState("?date=bad&mode=invalid", "#rooms"), {
    date: undefined,
    group: undefined,
    mode: undefined,
    tab: "rooms",
  });
});

void test("buildUrl encodes state and omits default day mode", () => {
  assert.equal(
    buildUrl("schedule", {date: "2026-12-08", group: "0401/3004", mode: "day"}),
    "?group=0401%2F3004&date=2026-12-08#schedule"
  );
  assert.equal(
    buildUrl("schedule", {date: "2026-12-08", group: "0401/3004", mode: "week"}),
    "?group=0401%2F3004&date=2026-12-08&mode=week#schedule"
  );
});

void test("weekDatesFor returns Monday through Saturday for midweek and Sunday", () => {
  assert.deepEqual(weekDatesFor("2026-12-23"), [
    "2026-12-21",
    "2026-12-22",
    "2026-12-23",
    "2026-12-24",
    "2026-12-25",
    "2026-12-26",
  ]);
  assert.deepEqual(weekDatesFor("2026-12-20"), [
    "2026-12-14",
    "2026-12-15",
    "2026-12-16",
    "2026-12-17",
    "2026-12-18",
    "2026-12-19",
  ]);
  const range = weekRangeLabel("2026-12-23");

  assert.equal(range.includes("21") && range.includes("26"), true);
});

void test("dayHeading and nextDayHeading use honest labels for non-today dates", () => {
  assert.match(
    dayHeading({date: "2026-12-23", day_of_week: "Среда"}, "2026-12-23"),
    /^Сегодня, 23/
  );
  assert.match(
    dayHeading({date: "2026-12-08", day_of_week: "Вторник"}, "2026-12-23"),
    /^Вторник, 8/
  );
  assert.match(
    nextDayHeading(
      {date: "2026-12-24", day_of_week: "Четверг"},
      "2026-12-23",
      "2026-12-23"
    ),
    /^Завтра, 24/
  );
  assert.match(
    nextDayHeading(
      {date: "2026-12-14", day_of_week: "Понедельник"},
      "2026-12-12",
      "2026-12-12"
    ),
    /^Понедельник, 14/
  );
});

void test("clampCalendarMonth keeps month inside Nov-Dec 2026", () => {
  assert.equal(clampCalendarMonth("2027-01-15", undefined), "2026-12");
  assert.equal(clampCalendarMonth("2026-10-01", undefined), "2026-11");
  assert.equal(clampCalendarMonth("2026-11-15", undefined), "2026-11");
  assert.equal(clampCalendarMonth("2026-12-23", "2026-11"), "2026-11");
});

void test("addDaysIso, dateLabel, and shortDate format dates", () => {
  assert.equal(addDaysIso("2026-12-23", 1), "2026-12-24");

  const full = dateLabel("2026-12-08");

  assert.equal(full.includes("8") && full.includes("2026"), true);

  const brief = shortDate("2026-12-08");

  assert.equal(brief.includes("8") && brief.includes("дек"), true);
});

void test("emptyDayTitle handles sunday, normal empty day, and outside grid", () => {
  assert.equal(emptyDayTitle({parity: "odd", weekday_index: 3}), "Пар нет");
  assert.equal(emptyDayTitle({parity: null, weekday_index: 7}), "Пар нет");
  assert.equal(emptyDayTitle({parity: null, weekday_index: 2}), "Неделя не определена");
});

void test("timeLabel formats pair interval or fallback", () => {
  assert.equal(timeLabel("10:40", "12:10"), "10:40–12:10");
  assert.equal(timeLabel(null, null), "Время не указано");
});

void test("roomLabel formats raw code, building label, and empty room", () => {
  assert.equal(roomLabel(null), "Аудитория не указана");
  assert.equal(
    roomLabel({
      address_status: "found",
      building_address: "ул. Советская, д.6",
      building_label: "№ 4",
      building_matched: true,
      building_number: 4,
      normalized_code: "410к4",
      raw_code: "410 - К4",
      room_number: "410",
    }),
    "410 - К4 · № 4"
  );
  assert.equal(
    roomLabel({
      address_status: "unknown_building",
      building_address: null,
      building_label: null,
      building_matched: false,
      building_number: null,
      normalized_code: "303технопаркмеркурий",
      raw_code: "303 - Технопарк - Меркурий",
      room_number: "303",
    }),
    "303 - Технопарк - Меркурий"
  );
});

void test("roomAddressLabel distinguishes found, missing, and unknown building", () => {
  assert.equal(
    roomAddressLabel({
      address_status: "found",
      building_address: "ул. Советская, д.6",
    }),
    "ул. Советская, д.6"
  );
  assert.equal(
    roomAddressLabel({
      address_status: "missing_address",
      building_address: null,
    }),
    "Адрес на сайте корпусов не найден"
  );
  assert.equal(
    roomAddressLabel({
      address_status: "unknown_building",
      building_address: null,
    }),
    "Корпус не распознан"
  );
});

void test("parityShortLabel, weekParityLabel, and subjectIcon map values", () => {
  assert.equal(parityShortLabel("odd"), "Н");
  assert.equal(parityShortLabel("even"), "Ч");
  assert.equal(parityShortLabel(null), "—");
  assert.equal(weekParityLabel("odd"), "Нечётная неделя");
  assert.equal(weekParityLabel("even"), "Чётная неделя");
  assert.equal(weekParityLabel("both"), "Каждую неделю");
  assert.equal(subjectIcon("Математический анализ"), "calc");
  assert.equal(subjectIcon("Программирование баз данных"), "laptop");
  assert.equal(subjectIcon("Общая физика"), "atom");
  assert.equal(subjectIcon("История России"), "book");
});

void test("groupLessonsBySlot combines subgroups in the same pair slot", () => {
  const slots = groupLessonsBySlot([
    {end_time: "12:10", pair_number: 2, start_time: "10:40", subgroup: "1 подгруппа"},
    {end_time: "12:10", pair_number: 2, start_time: "10:40", subgroup: "2 подгруппа"},
    {end_time: "14:00", pair_number: 3, start_time: "12:30", subgroup: null},
  ]);

  assert.equal(slots.length, 2);
  assert.equal(slots[0].pair_number, 2);
  assert.equal(slots[0].lessons.length, 2);
  assert.equal(slots[1].pair_number, 3);
  assert.equal(slots[1].lessons.length, 1);
});

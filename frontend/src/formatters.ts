export type Tab = "schedule" | "search" | "rooms" | "calendar" | "qa" | "settings";

export type ScheduleMode = "day" | "week" | "group";

export type SearchField = "subject" | "teacher" | "room";

export type Parity = "odd" | "even" | null;

export type SubjectIconName = "atom" | "book" | "calc" | "laptop";

export interface Room {
  address_status: string | null;
  building_address: string | null;
  building_label: string | null;
  building_matched: boolean | null;
  building_number: number | null;
  normalized_code: string | null;
  raw_code: string | null;
  room_number: string | null;
}

export interface RoomMatchSummary {
  address_status: string | null;
  building_address: string | null;
}

export interface DaySummary {
  parity: Parity;
  weekday_index: number;
}

export interface Settings {
  group?: string;
  mode?: ScheduleMode;
}

export interface UrlState {
  date?: string;
  group?: string;
  mode?: ScheduleMode;
  tab: Tab;
}

const VALID_TABS = new Set<string>([
  "schedule",
  "search",
  "rooms",
  "calendar",
  "qa",
  "settings",
]);

const VALID_MODES = new Set<string>(["day", "week", "group"]);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

const CALENDAR_MONTHS = ["2026-11", "2026-12"] as const;

export function parseTabFromHash(hash: string): Tab {
  const value = hash.startsWith("#") ? hash.slice(1) : hash;

  return VALID_TABS.has(value) ? (value as Tab) : "schedule";
}

export function parseUrlState(search: string, hash: string): UrlState {
  const parameters = new URLSearchParams(search);

  const rawGroup = parameters.get("group")?.trim() || undefined;

  const rawDate = parameters.get("date")?.trim();

  const validDate = rawDate && ISO_DATE_PATTERN.test(rawDate) ? rawDate : undefined;

  const rawMode = parameters.get("mode")?.trim();

  const validMode =
    rawMode && VALID_MODES.has(rawMode) ? (rawMode as ScheduleMode) : undefined;

  return {
    date: validDate,
    group: rawGroup,
    mode: validMode,
    tab: parseTabFromHash(hash),
  };
}

export function buildUrl(
  tab: Tab,
  state: Readonly<{date: string; group: string; mode: ScheduleMode}>
): string {
  const parameters = new URLSearchParams();

  if (state.group) parameters.set("group", state.group);

  if (state.date) parameters.set("date", state.date);

  if (state.mode !== "day") parameters.set("mode", state.mode);

  const query = parameters.toString();

  return (query ? "?" + query : "") + "#" + tab;
}

export function dateLabel(value: string): string {
  return new Intl.DateTimeFormat("ru-RU", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(value + "T12:00:00"));
}

export function shortDate(value: string): string {
  return new Intl.DateTimeFormat("ru-RU", {day: "numeric", month: "short"}).format(
    new Date(value + "T12:00:00")
  );
}

export function addDaysIso(isoDate: string, days: number): string {
  const target = new Date(isoDate + "T12:00:00Z");

  target.setUTCDate(target.getUTCDate() + days);

  return target.toISOString().slice(0, 10);
}

export function weekDatesFor(isoDate: string): string[] {
  const anchor = new Date(isoDate + "T12:00:00Z");

  const weekday = (anchor.getUTCDay() + 6) % 7;

  const monday = new Date(anchor);

  monday.setUTCDate(anchor.getUTCDate() - weekday);

  return Array.from({length: 6}, (_, index) => {
    const day = new Date(monday);

    day.setUTCDate(monday.getUTCDate() + index);

    return day.toISOString().slice(0, 10);
  });
}

export function weekRangeLabel(isoDate: string): string {
  const days = weekDatesFor(isoDate);

  return shortDate(days[0]) + " – " + shortDate(days[5]);
}

export function dayHeading(
  day: Readonly<{date: string; day_of_week: string}>,
  todayIsoDate: string
): string {
  const prefix = day.date === todayIsoDate ? "Сегодня" : day.day_of_week;

  return prefix + ", " + shortDate(day.date);
}

export function nextDayHeading(
  day: Readonly<{date: string; day_of_week: string}>,
  selectedDate: string,
  todayIsoDate: string
): string {
  const isLiteralTomorrow =
    selectedDate === todayIsoDate && day.date === addDaysIso(todayIsoDate, 1);

  const prefix = isLiteralTomorrow ? "Завтра" : day.day_of_week;

  return prefix + ", " + shortDate(day.date);
}

export function clampCalendarMonth(
  isoDate: string,
  viewMonth: string | undefined
): string {
  const candidate = viewMonth ?? isoDate.slice(0, 7);

  return candidate <= CALENDAR_MONTHS[0] ? CALENDAR_MONTHS[0] : CALENDAR_MONTHS[1];
}

export function emptyDayTitle(day: DaySummary): string {
  return day.parity === null && day.weekday_index !== 7
    ? "Неделя не определена"
    : "Пар нет";
}

export function timeLabel(start: string | null, end: string | null): string {
  return start && end ? start + "–" + end : "Время не указано";
}

export function roomLabel(room: Room | null): string {
  if (!room) return "Аудитория не указана";

  return (
    (room.raw_code ?? room.normalized_code ?? "Аудитория не указана") +
    (room.building_label ? " · " + room.building_label : "")
  );
}

export function roomAddressLabel(match: RoomMatchSummary): string {
  if (match.building_address) return match.building_address;

  if (match.address_status === "missing_address")
    return "Адрес на сайте корпусов не найден";

  return match.address_status === "unknown_building"
    ? "Корпус не распознан"
    : "Адрес не указан";
}

export function parityShortLabel(parity: Parity | undefined): string {
  if (parity === "odd") return "Н";

  return parity === "even" ? "Ч" : "—";
}

export function weekParityLabel(value: string): string {
  if (value === "odd") return "Нечётная неделя";

  if (value === "even") return "Чётная неделя";

  return value === "both" ? "Каждую неделю" : value;
}

export function subjectIcon(subject: string): SubjectIconName {
  if (/матем|статист/i.test(subject)) return "calc";

  if (/программ|информ/i.test(subject)) return "laptop";

  return /физик/i.test(subject) ? "atom" : "book";
}

export interface LessonSlotItem {
  end_time: string | null;
  pair_number: number;
  start_time: string | null;
}

export interface LessonSlotGroup<T extends LessonSlotItem> {
  end_time: string | null;
  lessons: T[];
  pair_number: number;
  start_time: string | null;
}

export function groupLessonsBySlot<T extends LessonSlotItem>(
  lessons: readonly T[]
): LessonSlotGroup<T>[] {
  const byPair = new Map<number, LessonSlotGroup<T>>();

  const result: LessonSlotGroup<T>[] = [];

  for (const lesson of lessons) {
    const existing = byPair.get(lesson.pair_number);

    if (existing) {
      existing.lessons.push(lesson);
    } else {
      const slot: LessonSlotGroup<T> = {
        end_time: lesson.end_time,
        lessons: [lesson],
        pair_number: lesson.pair_number,
        start_time: lesson.start_time,
      };

      byPair.set(lesson.pair_number, slot);
      result.push(slot);
    }
  }

  return result;
}

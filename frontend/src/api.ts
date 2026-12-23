import type {SearchField, Settings} from "./formatters";

export const SETTINGS_KEY = "tsu-settings";

export function buildDayPath(groupCode: string, dateIso: string): string {
  return (
    "/groups/" +
    encodeURIComponent(groupCode) +
    "/day?date_str=" +
    encodeURIComponent(dateIso)
  );
}

export function buildGroupPath(groupCode: string, dateIso?: string): string {
  const base = "/groups/" + encodeURIComponent(groupCode);

  return dateIso ? base + "?date_str=" + encodeURIComponent(dateIso) : base;
}

export function buildSearchPath(field: SearchField, query: string): string {
  return "/search?field=" + field + "&q=" + encodeURIComponent(query.trim());
}

export function buildRoomOccupancyPath(code: string, dateIso: string): string {
  return (
    "/rooms/occupancy?code=" +
    encodeURIComponent(code.trim()) +
    "&date_str=" +
    encodeURIComponent(dateIso)
  );
}

export function buildCalendarPath(
  fromDate: string,
  toDate: string,
  groupCode?: string
): string {
  const base = "/calendar?from_date=" + fromDate + "&to_date=" + toDate;

  return groupCode ? base + "&group_code=" + encodeURIComponent(groupCode) : base;
}

export async function request<T>(
  path: string,
  fetcher: typeof fetch = fetch
): Promise<T> {
  const response = await fetcher("/api" + path, {headers: {Accept: "application/json"}});

  if (!response.ok) {
    let message = "Ошибка сервера (" + response.status + ")";

    try {
      const body = (await response.json()) as {detail?: string};

      message = body.detail ?? message;
    } catch {}

    throw new Error(message);
  }

  return (await response.json()) as T;
}

export function readSettings(storage: Pick<Storage, "getItem"> = localStorage): Settings {
  try {
    return JSON.parse(storage.getItem(SETTINGS_KEY) ?? "{}") as Settings;
  } catch {
    return {};
  }
}

export function writeSettings(
  next: Settings,
  storage: Pick<Storage, "setItem"> = localStorage
): string | undefined {
  try {
    storage.setItem(SETTINGS_KEY, JSON.stringify(next));

    return undefined;
  } catch {
    return "Браузер не разрешил сохранить настройки.";
  }
}

import assert from "node:assert/strict";

import test from "node:test";

import {
  buildCalendarPath,
  buildDayPath,
  buildGroupPath,
  buildRoomOccupancyPath,
  buildSearchPath,
  readSettings,
  request,
  SETTINGS_KEY,
  writeSettings,
} from "../src/api.ts";

void test("API path builders encode slashes, spaces, and Cyrillic", () => {
  assert.equal(
    buildDayPath("0401/3004", "2026-12-23"),
    "/groups/0401%2F3004/day?date_str=2026-12-23"
  );
  assert.equal(buildGroupPath("0401/3004"), "/groups/0401%2F3004");
  assert.equal(
    buildGroupPath("0401/3004", "2026-12-08"),
    "/groups/0401%2F3004?date_str=2026-12-08"
  );
  assert.equal(
    buildSearchPath("subject", "  Интернет вещей  "),
    "/search?field=subject&q=%D0%98%D0%BD%D1%82%D0%B5%D1%80%D0%BD%D0%B5%D1%82%20%D0%B2%D0%B5%D1%89%D0%B5%D0%B9"
  );
  assert.equal(
    buildRoomOccupancyPath(" 410 - К4 ", "2026-12-08"),
    "/rooms/occupancy?code=410%20-%20%D0%9A4&date_str=2026-12-08"
  );
  assert.equal(
    buildCalendarPath("2026-11-01", "2026-12-31"),
    "/calendar?from_date=2026-11-01&to_date=2026-12-31"
  );
  assert.equal(
    buildCalendarPath("2026-11-01", "2026-12-31", "0401/3004"),
    "/calendar?from_date=2026-11-01&to_date=2026-12-31&group_code=0401%2F3004"
  );
});

void test("request returns parsed JSON on 200 OK", async () => {
  let calledUrl = "";

  const mockFetch = async (input) => {
    calledUrl = String(input);

    return new globalThis.Response(JSON.stringify({status: "ok"}), {
      headers: {"Content-Type": "application/json"},
      status: 200,
    });
  };

  const result = await request("/health", mockFetch);

  assert.equal(calledUrl, "/api/health");
  assert.deepEqual(result, {status: "ok"});
});

void test("request surfaces FastAPI detail on 404 and fallback on non-JSON 500", async () => {
  const notFoundFetch = async () =>
    new globalThis.Response(JSON.stringify({detail: "группа не найдена"}), {
      headers: {"Content-Type": "application/json"},
      status: 404,
    });

  await assert.rejects(
    () => request("/groups/9999%2F9999", notFoundFetch),
    /группа не найдена/
  );

  const errorFetch = async () =>
    new globalThis.Response("Internal Server Error", {status: 500});

  await assert.rejects(() => request("/groups", errorFetch), /Ошибка сервера \(500\)/);
});

void test("readSettings and writeSettings handle valid, broken, and blocked storage", () => {
  const store = new Map();

  const mockStorage = {
    getItem: (key) => store.get(key) ?? null,
    setItem: (key, value) => {
      store.set(key, value);
    },
  };

  assert.equal(writeSettings({group: "0401/3004", mode: "week"}, mockStorage), undefined);
  assert.deepEqual(readSettings(mockStorage), {group: "0401/3004", mode: "week"});

  store.set(SETTINGS_KEY, "{broken json");
  assert.deepEqual(readSettings(mockStorage), {});

  const blockedStorage = {
    setItem: () => {
      throw new Error("QuotaExceededError");
    },
  };

  assert.equal(
    writeSettings({group: "0401/3004"}, blockedStorage),
    "Браузер не разрешил сохранить настройки."
  );
});

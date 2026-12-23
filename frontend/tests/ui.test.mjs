import assert from "node:assert/strict";

import {mkdir, rm} from "node:fs/promises";

import path from "node:path";

import test from "node:test";

import {pathToFileURL} from "node:url";

import {build} from "esbuild";

import React from "react";

import {renderToStaticMarkup} from "react-dom/server";

const bundleDirectory = path.resolve("node_modules/.tmp-ui-test");

await mkdir(bundleDirectory, {recursive: true});

const bundleFile = path.join(bundleDirectory, "app.mjs");

await build({
  bundle: true,
  entryPoints: ["src/main.tsx"],
  external: ["react", "react-dom", "react-dom/client"],
  format: "esm",
  jsx: "automatic",
  loader: {".css": "empty"},
  outfile: bundleFile,
  platform: "node",
});

const {App} = await import(pathToFileURL(bundleFile).href);

function renderAppAt(search, hash) {
  globalThis.location = {hash, search};
  globalThis.localStorage = {
    getItem: () => null,
    setItem: () => {},
  };

  return renderToStaticMarkup(React.createElement(App));
}

void test("App renders schedule screen with Day/Week/Group switcher and date arrows", () => {
  const html = renderAppAt("?group=0401%2F3004&date=2026-12-08", "#schedule");

  assert.equal(html.includes("ТГУ"), true);
  assert.equal(html.includes("Факультет"), true);
  assert.equal(html.includes("Группа"), true);
  assert.equal(html.includes("День"), true);
  assert.equal(html.includes("Неделя"), true);
  assert.equal(html.includes("Сетка группы"), true);
  assert.equal(html.includes("Предыдущий день"), true);
  assert.equal(html.includes("Следующий день"), true);
  assert.equal(html.includes("Быстрый поиск"), true);
  assert.equal(html.includes("Отчёт QA"), false);

  const weekHtml = renderAppAt("?group=0401%2F3004&date=2026-12-08&mode=week", "#schedule");

  assert.equal(weekHtml.includes("Предыдущая неделя"), true);
  assert.equal(weekHtml.includes("Следующая неделя"), true);
});

void test("App renders search, rooms, calendar, and direct #qa tabs", () => {
  const searchHtml = renderAppAt("", "#search");

  assert.equal(searchHtml.includes("Поиск занятий"), true);
  assert.equal(searchHtml.includes("Предмету"), true);
  assert.equal(searchHtml.includes("Преподавателю"), true);
  assert.equal(searchHtml.includes("Аудитории"), true);

  const roomsHtml = renderAppAt("", "#rooms");

  assert.equal(roomsHtml.includes("Код аудитории из расписания"), true);
  assert.equal(roomsHtml.includes("Проверить"), true);

  const calendarHtml = renderAppAt("?date=2026-12-08", "#calendar");

  assert.equal(calendarHtml.includes("НОЯБРЬ — ДЕКАБРЬ 2026"), true);
  assert.equal(calendarHtml.includes("Открыть расписание"), true);

  const qaHtml = renderAppAt("", "#qa");

  assert.equal(qaHtml.includes("Отчёт качества данных"), true);
});

test.after(async () => {
  await rm(bundleDirectory, {force: true, recursive: true});
});

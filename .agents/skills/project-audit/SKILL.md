---
name: project-audit
description: >-
  Read-only quality, testing, data-integrity, and UX audit for tsutmb_rasp.
  Use when asked to audit the repository, diff, parser outputs, API, frontend UX,
  or test coverage against AGENTS.md and acceptance criteria.
---

# Аудит проекта tsutmb_rasp

Проводи аудит как старший разработчик и QA-инженер, не изменяя код (read-only отчёт).

## Что проверять в каждом прогоне

1. **Соблюдение `AGENTS.md`:**
   - В исходном коде (Python, TypeScript, JavaScript, CSS, SQL, Dockerfile, YAML, TOML) отсутствуют любые комментарии (`#`, `//`, `/*`, TODO).
   - Нет обхода или подавления проверок (`--no-verify`, `# noqa`, `# type: ignore`, `eslint-disable`, `stylelint-disable`, `pytest.mark.skip` без явного условия окружения).
   - Изменения контракта API и схемы БД отражены в `docs/architecture.md`; документация и отчёты описывают текущее состояние без формулировок в духе «было исправлено от предыдущего».

2. **Данные и парсер (`backend/parser`, `data/`):**
   - Целостность всех PDF в `data/raw/pdfs/` относительно `source_files.json` и `groups.json` (SHA-256, число страниц, текстовый слой, `0` расхождений).
   - Номера пар строго в диапазоне `1–7`, нет пустых `source_url`, нет смешанных календарных групп с оторванными `lesson_date=None`.
   - Отложенные ячейки (`qa_report.json`) и отклонённые файлы (`rejected_files.json`) разделены и не попадают в `lessons.json`.

3. **Бэкенд (`backend/api`, `backend/app/services`, `backend/loader.py`):**
   - Фильтрация по `lesson_date` для календарных групп и fallback на `(weekday_index, week_parity)` для типовых СПО в `/day`, `/groups/{code}`, `/rooms/occupancy`, `/calendar`.
   - Сохранение всех подгрупп в одном слоте без перезаписи и корректная логика `«две пары в одно время»`.
   - Скрытие пустых заглушек `*` при наличии расшифровки из приложения и сохранение одиночных заглушек.
   - Нормализация пробелов и дефисов/тире в кодах аудиторий в `/rooms/occupancy` и `/search`.
   - Отсутствие N+1 запросов и ограничение диапазона в `/calendar`, использование `Europe/Moscow` для даты по умолчанию.
   - Прогон `ruff check backend`, `mypy backend`, `pytest`.

4. **Фронтенд (`frontend/src/`, `frontend/tests/`):**
   - Прогон `npm test`, `npm run lint` (`tsc`, `stylelint`, `eslint`) и `npm run build`.
   - Проверка UX: согласованность режимов `День / Неделя / Сетка группы`, сохранение состояния в URL, честные заголовки дат, отображение подгрупп, отсутствие служебного экрана QA в пользовательском интерфейсе.

## Формат отчёта

- Начинай с краткого резюме: что проверено и какие команды запускались.
- Группируй находки по приоритету: **Must fix**, **Should fix**, **Nice to have** (пустые группы пропускай).
- Для каждой находки указывай конкретный файл и строки, воспроизводимый кейс, минимальный фикс и последствие пропуска.
- Описывай только текущее состояние и актуальные проблемы; не пиши сравнения с прошлыми прогонами и формулировки вроде «было исправлено от предыдущего».
- Завершай строкой **Вердикт** и перечнем того, что не удалось проверить.

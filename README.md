# Сервис просмотра расписания института

Командный учебный проект по согласованным требованиям. Сервис показывает расписание очных групп института экономики, информационных технологий и креативных индустрий, поддерживает выбор даты, просмотр группы, поиск занятия и проверку занятости аудитории.

## Стек

- Python 3.12 — разбор PDF, подготовка данных и HTTP API.
- FastAPI — API для экранов группы, дня, календаря, поиска и аудитории.
- Pydantic — единые схемы входных и выходных данных.
- PostgreSQL — нормализованное хранение расписания, недель, аудиторий и отчётов разбора.
- React + TypeScript + Vite — клиентская часть.
- Docker Compose — локальный запуск и развёртывание сервисов.
- PyMuPDF и pdfplumber — извлечение текста из PDF; конкретный инструмент выбирается после проверки исходных файлов.
- pytest, Vitest и Playwright — модульные, компонентные и сквозные проверки.

## Структура

```text
backend/       API, доменная модель, парсер и работа с БД
frontend/      React-приложение
data/          локальные исходные файлы и отчёты разбора
docs/          архитектура, контракты, тест-план и решения
.env.example   переменные окружения
```

## Локальный запуск

```shell
docker compose up --build
```

Для разработки фронтенда:

```shell
cd frontend
npm install
npm run dev
```

Для разработки бэкенда:

```powershell
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install --upgrade pip
python -m pip install -r backend\requirements-dev.txt
python -m uvicorn backend.app.main:app --reload
```

## Источник данных

Данные загружаются один раз из опубликованного расписания института и сохраняются в проекте. Сервис не обращается к сайту во время пользовательского запроса.

- Расписание: https://tsutmb.ru/institutes/culture/obuchenie/raspisanie/
- Сетка недель: https://tsutmb.ru/institutes/culture/obuchenie/raspisanie/raspisanie-nedel-po-chislitelyu-i-znamenatelyu/
- Звонки: https://tsutmb.ru/institutes/culture/obuchenie/raspisanie/raspisanie-zvonkov/
- Корпуса: https://tsutmb.ru/institutes/culture/obuchenie/raspisanie/svedeniya-po-korpusam-universiteta/

## Документация

- `/AGENTS.md` — правила командной работы и границы модулей.
- `/docs/architecture.md` — архитектурные решения и поток данных.
- `/docs/acceptance.md` — сценарии защиты и критерии готовности.

# Развёртывание и готовность к QA и защите

Документ относится к модулю «Общий репозиторий и сервер (инфраструктура)» из ТЗ. Задачи модуля: свести проект в общий репозиторий, развернуть сервис на предоставленном сервере и записать адрес, по которому сервис открывается. Definition of done: проект собран в общем репозитории, развёрнут на сервере и готов к тестированию.

Репозиторий упакован так, чтобы его можно было склонировать и поднять одной командой: локально — `docker compose up -d --build`, на сервере — `bash scripts/deploy.sh`.

## Быстрый запуск

### Локально (Windows, macOS, Linux)

Нужен Docker Desktop или Docker Engine с Docker Compose v2.24 и новее.

```shell
git clone https://github.com/m1sh3r/tsutmb_rasp.git
cd tsutmb_rasp
cp .env.example .env
docker compose up -d --build
```

В Windows PowerShell вместо `cp` можно использовать `Copy-Item .env.example .env`.

Сервис открывается по адресу http://localhost:8080 (порт задаёт `FRONTEND_PORT` в `.env`). Проверка:

```shell
curl -fsS http://localhost:8080/health
curl -fsS http://localhost:8080/api/groups
```

В Windows PowerShell используйте `curl.exe`. Ожидается `{"status":"ok"}` и JSON-список групп.

### На сервере

```shell
git clone https://github.com/m1sh3r/tsutmb_rasp.git /opt/tsutmb_rasp
cd /opt/tsutmb_rasp
cp .env.example .env
nano .env
bash scripts/deploy.sh
```

В `.env` на сервере нужно указать `FRONTEND_PORT=80` и собственный пароль БД (см. «Переменные окружения»). Скрипт сам проверит `/health` и `/api/groups` и выведет адрес сервиса.

Проверка в браузере: открыть `http://<адрес_сервера>/`, выбрать факультет, группу и день.

## Состав сервиса

| Сервис Compose | Образ | Назначение | Порт локально | Порт на сервере |
| --- | --- | --- | --- | --- |
| `db` | `postgres:16-alpine` | PostgreSQL, данные в volume `pgdata` | `127.0.0.1:5432` | не публикуется |
| `data-init` | `Dockerfile.backend` | Одноразовая подготовка данных: загрузка JSON из `data/processed/` в PostgreSQL, при необходимости перед этим разбор PDF | нет | нет |
| `backend` | `Dockerfile.backend` (`python:3.12-slim`) | FastAPI: группы, день, поиск, занятость аудиторий, календарь, отчёт QA, `/health`; каталог `./data` смонтирован в `/app/data` | `127.0.0.1:8000` | не публикуется |
| `frontend` | `Dockerfile.frontend` (`node:24-alpine` → `nginx:1.27-alpine`) | Собранное React-приложение и reverse proxy из `nginx.conf` | `${FRONTEND_PORT:-8080}` | `${FRONTEND_PORT:-80}` |

Порядок запуска: `db` (healthcheck `pg_isready`) → `data-init` (должен завершиться успешно) → `backend` (healthcheck `/health`) → `frontend`. Если `data-init` завершился ошибкой, `backend` и `frontend` не стартуют.

Маршрутизация в `nginx.conf`:

- `/api/...` → `backend:8000/...` (префикс `/api` снимается);
- `/health` → `backend:8000/health`;
- `/assets/` → статика сборки с кэшированием;
- остальные пути → статика из `/usr/share/nginx/html` с fallback на `index.html`.

Фронтенд обращается к API по относительному пути `/api/...`, поэтому сервис работает с любого адреса без пересборки.

Файлы конфигурации:

- `docker-compose.yml` — базовая конфигурация, достаточная для локального запуска;
- `docker-compose.prod.yml` — надстройка для сервера: `restart: always` у `db`, `backend`, `frontend`, порты `db` и `backend` не публикуются, фронтенд на `${FRONTEND_PORT:-80}`; `data-init` остаётся одноразовым;
- `scripts/deploy.sh` — развёртывание на сервере одной командой;
- `.env.example` — шаблон переменных окружения.

## Подготовка данных (`data-init`)

По ТЗ файлы расписания скачиваются один раз и кладутся в проект, сайт второй раз не читается. Сервис `data-init` выполняется при каждом `docker compose up` и выбирает режим сам.

Обязательные файлы в `data/processed/`, которые читает `backend/loader.py`:

- `source_files.json`
- `groups.json`
- `lessons.json`
- `week_grid.json`
- `bell_schedule.json`
- `buildings.json`
- `qa_report.json`
- `rejected_files.json`

Режимы:

| Условие | Что выполняется | Обращение к tsutmb.ru |
| --- | --- | --- |
| Все 8 файлов есть и непустые, `FORCE_REPARSE` не равен `1` | только `python -m backend.loader` | нет |
| Хотя бы одного файла нет или он пустой | `python -m backend.parser --data-dir /app/data`, затем `python -m backend.loader` | только за PDF и страницами, которых нет в `data/raw/` |
| `FORCE_REPARSE=1` | разбор заново, затем загрузка | только за тем, чего нет в `data/raw/` |

Загрузчик создаёт таблицы через `Base.metadata.create_all` и записывает данные через upsert, поэтому повторный запуск безопасен. Отдельных миграций Alembic в репозитории нет.

### Снимок данных в репозитории

`.gitignore` разрешает отслеживать `data/processed/*.json`, исходные PDF в `data/raw/` по-прежнему не коммитятся. Если положить готовый снимок в репозиторий, преподаватель поднимет сервис без интернета и без повторного разбора: `data-init` сразу загрузит JSON в PostgreSQL.

Как добавить снимок (делает участник, у которого есть результат полного прогона парсера):

```shell
docker compose run --rm data-init
ls -la data/processed
git switch -c feat/processed-data-snapshot
git add data/processed/*.json
git commit -m "feat(parser): добавлен снимок подготовленного расписания"
git push -u origin feat/processed-data-snapshot
```

Перед коммитом проверить размер файлов: GitHub отклоняет файлы больше 100 МБ и предупреждает о файлах больше 50 МБ.

Пока снимка в репозитории нет, первый `docker compose up` выполняет полный разбор и скачивает PDF с сайта ТГУ. Это занимает заметное время и требует доступа к tsutmb.ru; ход видно в `docker compose logs -f data-init`.

### Принудительный повторный разбор

```shell
FORCE_REPARSE=1 docker compose run --rm data-init
```

В PowerShell:

```powershell
$env:FORCE_REPARSE = "1"; docker compose run --rm data-init; Remove-Item Env:FORCE_REPARSE
```

Можно также временно указать `FORCE_REPARSE=1` в `.env`. Повторный разбор переиспользует PDF из `data/raw/`; заново скачивается только то, чего там нет.

Просмотр хода подготовки: `docker compose logs -f data-init`. Логи показывают загрузку источников, этапы обработки, текущий PDF и итоговые количества; ошибка записывается с traceback.

## Требования к серверу

Характеристики сервера заранее неизвестны. Инструкция рассчитана на Linux VM или VPS с Ubuntu 22.04/24.04 или Debian 12.

Что запросить у тех, кто выдаёт сервер:

- [ ] IP-адрес и, если есть, доменное имя;
- [ ] пользователя с правами `sudo` и вход по SSH-ключу;
- [ ] открытые снаружи порты: 22 (SSH), 80 (HTTP), 443 (только если будет домен и HTTPS);
- [ ] выход с сервера в интернет для `git clone` и загрузки Docker-образов;
- [ ] подтверждение, что сервер доступен из сети, в которой стоит машина преподавателя на защите;
- [ ] ресурсы не меньше 1–2 vCPU, 2 ГБ RAM, 10 ГБ диска.

Пароли и ключи передаются лично или через менеджер паролей, но не в общий чат и не в репозиторий.

## Подготовка сервера

```shell
sudo apt update
sudo apt -y upgrade
sudo apt -y install git curl ca-certificates ufw
sudo timedatectl set-timezone Europe/Moscow
```

Часовой пояс важен: по ТЗ, если дату не выбирали, выбранный день — настоящий сегодня. В контейнеры часовой пояс передаётся переменной `TZ=Europe/Moscow`, иначе «сегодня» и «завтра» будут считаться по UTC и сдвинутся около полуночи.

Файрвол:

```shell
sudo ufw allow OpenSSH
sudo ufw allow 80/tcp
sudo ufw allow 443/tcp
sudo ufw enable
```

Порты 8000 и 5432 наружу не открываются: в `docker-compose.prod.yml` они не публикуются.

Docker Engine и Docker Compose v2:

```shell
curl -fsSL https://get.docker.com | sudo sh
sudo usermod -aG docker "$USER"
sudo systemctl enable docker
```

После `usermod` нужно перелогиниться. Проверка:

```shell
docker run --rm hello-world
docker compose version
```

`docker-compose.prod.yml` использует теги `!reset` и `!override`, поэтому нужен Docker Compose не ниже 2.24.

## Первое развёртывание

Клонирование:

```shell
sudo mkdir -p /opt/tsutmb_rasp
sudo chown "$USER" /opt/tsutmb_rasp
git clone https://github.com/m1sh3r/tsutmb_rasp.git /opt/tsutmb_rasp
cd /opt/tsutmb_rasp
git switch main
```

На сервер разворачивается только ветка `main`, прошедшая ревью и CI.

### Переменные окружения

```shell
cp .env.example .env
nano .env
```

| Переменная | Значение на сервере | Примечание |
| --- | --- | --- |
| `POSTGRES_DB` | `tsutmb_rasp` | имя БД |
| `POSTGRES_USER` | `tsutmb` | должен совпадать с пользователем в `DATABASE_URL` |
| `POSTGRES_PASSWORD` | собственный пароль вместо `change-me` | должен совпадать с паролем в `DATABASE_URL` |
| `DATABASE_URL` | `postgresql://tsutmb:<пароль>@db:5432/tsutmb_rasp` | хост `db` — имя сервиса Compose |
| `TZ` | `Europe/Moscow` | часовой пояс контейнеров |
| `FRONTEND_PORT` | `80` | в `.env.example` стоит `8080` для локального запуска |
| `FORCE_REPARSE` | не задавать или `0` | `1` включает повторный разбор в `data-init` |

Файл `.env` перечислен в `.gitignore` и в репозиторий не попадает.

### Данные

- Если снимок `data/processed/*.json` уже в репозитории, после `git clone` ничего делать не нужно.
- Если снимка нет, есть два варианта: дать `data-init` выполнить разбор на сервере (нужен доступ к tsutmb.ru) или скопировать готовые данные с машины разработчика:

```shell
scp -r data/raw data/processed user@SERVER_IP:/opt/tsutmb_rasp/data/
```

### Запуск

```shell
bash scripts/deploy.sh
```

Скрипт:

- проверяет наличие `.env` и Docker Compose v2;
- загружает переменные из `.env`;
- создаёт `data/raw` и `data/processed`, если их нет;
- выполняет `docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build --remove-orphans`; команда дожидается успешного завершения `data-init`;
- до 60 секунд ждёт, пока через Nginx ответят `http://127.0.0.1:${FRONTEND_PORT}/health` и `http://127.0.0.1:${FRONTEND_PORT}/api/groups`;
- при неудаче выводит `docker compose ps` и последние 50 строк логов `data-init` и `backend`, завершается с кодом 1.

То же вручную:

```shell
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d --build
docker compose -f docker-compose.yml -f docker-compose.prod.yml ps
docker compose -f docker-compose.yml -f docker-compose.prod.yml logs --tail=100
```

### Проверка на сервере

```shell
curl -fsS http://127.0.0.1/health
curl -fsS http://127.0.0.1/api/groups
curl -I http://127.0.0.1/
```

Ожидается `{"status":"ok"}`, JSON-список групп и код `200` для главной страницы.

Автозапуск после перезагрузки:

```shell
sudo reboot
```

Через минуту после загрузки сервис должен снова открываться: у `db`, `backend` и `frontend` в `docker-compose.prod.yml` задан `restart: always`, данные БД остаются в volume `pgdata`.

## Проверка в CI

В `.github/workflows/ci.yml` кроме линтеров, тестов и сборки образов выполняется e2e smoke-тест поднятого стека: на раннере создаётся минимальный набор JSON в `data/processed/`, стек поднимается через `docker compose up -d --build` без обращения к tsutmb.ru, затем через Nginx проверяются `/`, `/health`, `/api/groups`, день группы с кодом со слэшем, `/api/calendar` и `/api/qa/report`. Зелёный CI в pull request означает, что стек поднимается и отвечает через reverse proxy.

## Обновление

```shell
cd /opt/tsutmb_rasp
git switch main
git pull --ff-only
bash scripts/deploy.sh
git log -1 --format='%h %s'
```

После каждого развёртывания обновить таблицу «Адрес сервиса» ниже.

## Откат

```shell
cd /opt/tsutmb_rasp
git log --oneline -n 10
git switch --detach <хеш_предыдущего_рабочего_коммита>
bash scripts/deploy.sh
```

Вернуться на актуальную версию: `git switch main`, затем `bash scripts/deploy.sh`. Volume `pgdata` при откате не удаляется. Команда `docker compose down -v` удаляет БД, на сервере её не использовать; после неё данные восстановятся только повторным `data-init`.

## HTTPS

- Если выдан домен, сертификат выпускается через Let's Encrypt, открывается порт 443, настройка добавляется в `nginx.conf` и `docker-compose.prod.yml`.
- Если есть только IP-адрес или сервер во внутренней сети вуза, достаточно HTTP на порту 80: сервис только показывает расписание, входа и правки нет.

## Адрес сервиса

Таблица заполняется после каждого развёртывания. Адрес передаётся QA и используется на защите.

| Параметр | Значение |
| --- | --- |
| Адрес сервиса | `http://___.___.___.___/` |
| Прямая ссылка на день группы «прикладная информатика» | |
| Прямая ссылка на день группы другого факультета | |
| Развёрнутый коммит (`git log -1 --format=%h`) | |
| Дата и время развёртывания | |
| Ответственный за сервер | |
| Проверено с другой машины (кто, когда, из какой сети) | |

## Проверка с машины без установки

На машине преподавателя отдельной установки нет, сервис открывается только браузером по адресу развёрнутого сервера. Проверку провести заранее, за 1–2 дня до защиты:

- [ ] открыть адрес с компьютера, на котором проект не запускался;
- [ ] проверить из сети, в которой будет проходить защита (сеть вуза или мобильный интернет, если сервер публичный);
- [ ] выбрать факультет, группу и день, данные загрузились;
- [ ] открыть прямую ссылку на экран и обновить страницу, экран открывается снова;
- [ ] в инструментах разработчика браузера (F12, вкладка Network) нет запросов к `localhost` и ошибок CORS;
- [ ] проверить в двух браузерах, например Chrome или Edge и Firefox;
- [ ] записать адрес на слайд или листок для защиты.

## Smoke-test по разделу 05 ТЗ

Сценарий выполняется на развёрнутом сервере после каждого развёртывания и обязательно на машине преподавателя перед защитой. Конкретные группы, даты, предмет, преподаватель, аудитория и запрос без совпадений берутся из `docs/test-plan.md`.

| № | Проверка | Ожидаемый результат | Готово |
| --- | --- | --- | --- |
| 1 | Открыть адрес развёрнутого сервера | Открывается экран, данные загружены | ☐ |
| 2 | Открыть живую группу направления «прикладная информатика» | Видны сегодня, завтра и неделя | ☐ |
| 3 | Сверить завтрашнюю пару с опубликованным PDF | Совпадают предмет, время, преподаватель, аудитория и корпус | ☐ |
| 4 | Посмотреть неделю группы | Рядом открыта неделя понедельник–суббота | ☐ |
| 5 | Повторить пункты 2–4 для живой группы другого факультета того же института | То же | ☐ |
| 6 | Найти занятие по предмету | Найдено хотя бы одно занятие: группа, время, место | ☐ |
| 7 | Найти занятие по преподавателю | Найдено хотя бы одно занятие | ☐ |
| 8 | Поиск по запросу, которого нет в расписании | Пустой список | ☐ |
| 9 | Ввести аудиторию так, как она записана в файле | Видно, какие группы в ней стоят в выбранный день | ☐ |
| 10 | Открыть день без пар, например воскресенье | Подпись «пар нет» | ☐ |

Дополнительно перед защитой:

- [ ] развёртывание заморожено за день до защиты, дальше только критические исправления;
- [ ] генеральный прогон всего сценария на сервере;
- [ ] сохранены скриншоты ключевых экранов на случай отказа сети.

## Частые проблемы

| Симптом | Причина и решение |
| --- | --- |
| Сайт не открывается снаружи, но `curl http://127.0.0.1/health` на сервере работает | Закрыт порт 80 в `ufw` или у провайдера сервера; в `.env` не указан `FRONTEND_PORT=80` |
| `docker compose up` долго не завершается при первом запуске | В `data/processed/` нет снимка, `data-init` скачивает и разбирает PDF; ход в `docker compose logs -f data-init` |
| `backend` и `frontend` не стартуют, `data-init` в статусе `Exited (1)` | Ошибка подготовки данных: `docker compose logs data-init`; часто нет доступа к tsutmb.ru при отсутствии снимка или повреждён JSON |
| `/health` возвращает 502 | Контейнер `backend` не запущен или не прошёл healthcheck: `docker compose -f docker-compose.yml -f docker-compose.prod.yml logs backend` |
| `/health` отвечает, а `/api/groups` пустой | Данные не загружены: проверить `data/processed/` и выполнить `docker compose run --rm data-init` |
| Бэкенд не подключается к БД | Пользователь или пароль в `DATABASE_URL` не совпадают с `POSTGRES_USER` и `POSTGRES_PASSWORD` |
| Локально порт 5432 или 8080 занят | Остановить локальный PostgreSQL или другой сервис, либо сменить `FRONTEND_PORT` в `.env` |
| «Сегодня» сдвинуто на день около полуночи | Не задан `TZ=Europe/Moscow` в `.env` |
| Ошибка `!reset` или `!override` при запуске | Docker Compose старше 2.24, нужно обновить Docker |

#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if [ ! -f .env ]; then
    echo "Файл .env не найден. Создайте его: cp .env.example .env" >&2
    exit 1
fi

if ! docker compose version >/dev/null 2>&1; then
    echo "Требуется Docker Compose v2 (docker compose)" >&2
    exit 1
fi

set -a
. ./.env
set +a

COMPOSE=(docker compose -f docker-compose.yml -f docker-compose.prod.yml)
PORT="${FRONTEND_PORT:-80}"
BASE_URL="http://127.0.0.1:${PORT}"

mkdir -p data/raw data/processed

"${COMPOSE[@]}" up -d --build --remove-orphans

for attempt in $(seq 1 30); do
    if curl -fsS "${BASE_URL}/health" >/dev/null 2>&1 && curl -fsS "${BASE_URL}/api/groups" >/dev/null 2>&1; then
        echo "Сервис доступен: ${BASE_URL}"
        exit 0
    fi
    sleep 2
done

echo "Проверка ${BASE_URL}/health и ${BASE_URL}/api/groups не прошла" >&2
"${COMPOSE[@]}" ps >&2
"${COMPOSE[@]}" logs --tail 50 data-init backend >&2
exit 1

#!/bin/sh
set -e

# Небольшой цикл ожидания нужен, чтобы backend не падал,
# если PostgreSQL только что стал healthy, но приложение
# еще не может выполнить миграции с первой попытки.
echo "Ожидание доступности базы данных..."

ATTEMPT=1
MAX_ATTEMPTS=10

until alembic upgrade head; do
  if [ "$ATTEMPT" -ge "$MAX_ATTEMPTS" ]; then
    echo "Не удалось применить миграции после $MAX_ATTEMPTS попыток"
    exit 1
  fi

  echo "Миграции пока не применились, повтор через 3 секунды..."
  ATTEMPT=$((ATTEMPT + 1))
  sleep 3
done

echo "Миграции успешно применены"
echo "Запуск FastAPI..."

exec uvicorn main:main_app --host 0.0.0.0 --port 8000

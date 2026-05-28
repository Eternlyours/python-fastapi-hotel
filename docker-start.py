import subprocess
import sys
import time


MAX_ATTEMPTS = 10
RETRY_DELAY_SECONDS = 3


def run_migrations() -> None:
    """Пытается применить миграции несколько раз, пока БД окончательно не примет подключения."""
    print("Ожидание доступности базы данных...", flush=True)

    for attempt in range(1, MAX_ATTEMPTS + 1):
        result = subprocess.run(["alembic", "upgrade", "head"], check=False)
        if result.returncode == 0:
            print("Миграции успешно применены", flush=True)
            return

        if attempt == MAX_ATTEMPTS:
            print(
                f"Не удалось применить миграции после {MAX_ATTEMPTS} попыток",
                flush=True,
            )
            sys.exit(result.returncode or 1)

        print("Миграции пока не применились, повтор через 3 секунды...", flush=True)
        time.sleep(RETRY_DELAY_SECONDS)


def main() -> None:
    run_migrations()
    print("Запуск FastAPI...", flush=True)
    os_exec = subprocess.run(
        ["uvicorn", "main:main_app", "--host", "0.0.0.0", "--port", "8000"],
        check=False,
    )
    sys.exit(os_exec.returncode)


if __name__ == "__main__":
    main()

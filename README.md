# АСУ «Гостиница»

Web-приложение для автоматизации работы гостиницы.

Технологический стек:

- backend: `FastAPI`, `SQLAlchemy`, `Alembic`, `PostgreSQL`
- frontend: `React`, `Ant Design`, `Axios`, `Vite`
- инфраструктура: `Docker`, `Docker Compose`, `pgAdmin`

---

## Что умеет проект

Система поддерживает:

- справочники гостиницы
- физические лица, клиентов, сотрудников и пользователей
- бронирования
- заселения и выселения
- счета
- график уборки
- отчеты
- загрузку фотографий людей и номеров

---

## Структура проекта

```text
app/        backend на FastAPI
frontend/   frontend на React
uploads/    загруженные файлы
Dockerfile
docker-compose.yml
```

---

## Важные особенности запуска

При работе через Docker в проекте уже автоматизированы следующие вещи:

1. Python-зависимости ставятся автоматически при сборке backend-образа.
2. React-зависимости ставятся автоматически при сборке frontend-образа.
3. Миграции Alembic применяются автоматически при старте backend-контейнера.

Важно:

- `seed` **не запускается автоматически**
- сидирование выполняется **только вручную**
- это сделано специально, чтобы тестовые данные не перезаписывали базу при каждом старте

---

## Требования

### Для запуска через Docker

Нужно установить:

- [Docker Desktop](https://www.docker.com/products/docker-desktop/)

### Для локального запуска без Docker

Нужно установить:

- `Python 3.12+`
- `Node.js 18+`
- `npm`
- `PostgreSQL 16+`

---

## Быстрый запуск через Docker

Это основной и рекомендуемый способ первого запуска проекта.

### 1. Сборка и запуск контейнеров

Из корня проекта выполните:

```bash
docker compose up -d --build
```

После запуска будут доступны сервисы:

- backend: `http://localhost:8000`
- Swagger UI: `http://localhost:8000/docs`
- frontend: `http://localhost:5173`
- pgAdmin: `http://localhost:5050`

### 2. Что произойдет автоматически

При старте контейнеров:

- backend-образ установит Python-зависимости
- frontend-образ установит Node.js-зависимости
- backend автоматически выполнит:

```bash
alembic upgrade head
```

То есть **отдельно запускать миграции вручную для Docker-сценария не нужно**.

### 3. Запуск seed-данных вручную

Если нужно заполнить базу тестовыми данными, выполните:

```bash
docker exec -w /app hotel-fastapi python -m seeders.seed_data
```

Важно:

- сидер очищает предметные таблицы перед заполнением
- сидер предназначен для тестовых/демо-данных
- сидер не запускается автоматически
- сидер не создает пользователей `User`
- сидер рекомендуется запускать **до создания первого администратора**
- если запустить сидер после создания администратора, запись `User` может остаться в базе, а связанные данные сотрудника будут пересозданы; в таком случае вход может перестать работать корректно

### 4. Создание первого администратора

Если в базе еще нет пользователей, создайте первого администратора через endpoint:

`POST /api/v1/setup/initial-admin`

Инициализация сработает только при пустой таблице `users`.
Если в базе уже есть хотя бы один пользователь, API вернет ошибку:

```json
{
  "detail": "Инициализация запрещена: пользователи уже существуют"
}
```

Пример тела запроса:

```json
{
  "username": "admin",
  "password": "admin",
  "last_name": "Администратор",
  "first_name": "Системный",
  "middle_name": "Иванович",
  "passport_number": "4000 123456",
  "phone": "+7 900 000-00-00"
}
```

После этого можно войти в систему:

- логин: `admin`
- пароль: `admin`

Пример `curl`:

```bash
curl -X POST "http://localhost:8000/api/v1/setup/initial-admin" ^
  -H "Content-Type: application/json" ^
  -d "{\"username\":\"admin\",\"password\":\"admin\",\"last_name\":\"Администратор\",\"first_name\":\"Системный\",\"middle_name\":\"Иванович\",\"passport_number\":\"4000 123456\",\"phone\":\"+7 900 000-00-00\"}"
```

---

## Параметры Docker PostgreSQL

Параметры БД из `docker-compose.yml`:

- база данных: `hotel_db`
- пользователь: `hotel_user`
- пароль: `hotel_password`
- хост внутри docker-сети: `postgres`
- порт на хосте: `5432`

pgAdmin:

- адрес: `http://localhost:5050`
- email: `admin@hotel.com`
- пароль: `admin123`

---

## Локальный запуск без Docker

## Backend

Перейдите в каталог `app/`:

```bash
cd app
```

Создайте `.env` на основе шаблона `.env.template`.

Пример:

```env
APP_CONFIG__DB__URL="postgresql+asyncpg://hotel_user:hotel_password@localhost:5432/hotel_db"
APP_CONFIG__DB__ECHO=1
APP_CONFIG__AUTH__SECRET_KEY="change-me"
```

Создайте и активируйте виртуальное окружение:

```bash
python -m venv .venv
```

Windows PowerShell:

```bash
.venv\Scripts\Activate.ps1
```

Установите зависимости:

```bash
pip install -r ..\requirements.txt
```

Примените миграции:

```bash
alembic upgrade head
```

При необходимости заполните БД тестовыми данными:

```bash
python -m seeders.seed_data
```

Запустите backend:

```bash
uvicorn main:main_app --host 0.0.0.0 --port 8000 --reload
```

Backend будет доступен по адресу:

`http://localhost:8000`

Swagger UI:

`http://localhost:8000/docs`

## Frontend

Откройте второй терминал и перейдите в каталог `frontend/`:

```bash
cd frontend
```

Установите зависимости:

```bash
npm install
```

При необходимости создайте `.env`:

```env
VITE_API_BASE_URL=http://localhost:8000
```

Запустите frontend:

```bash
npm run dev
```

Frontend будет доступен по адресу:

`http://localhost:5173`

---

## Работа с миграциями

Все команды выполняются из каталога `app/`.

### Создать новую миграцию

```bash
alembic revision --autogenerate -m "migration_name"
```

### Применить миграции

```bash
alembic upgrade head
```

### Откатить последнюю миграцию

```bash
alembic downgrade -1
```

### Посмотреть текущую ревизию

```bash
alembic current
```

---

## Полезные Docker-команды

### Посмотреть контейнеры

```bash
docker compose ps
```

### Посмотреть логи backend

```bash
docker logs hotel-fastapi --tail 50
```

### Пересобрать backend после изменений

```bash
docker compose up -d --build fastapi
```

### Пересобрать frontend после изменений

```bash
docker compose up -d --build frontend
```

### Полная пересборка проекта

```bash
docker compose up -d --build
```

### Остановить проект

```bash
docker compose down
```

### Остановить проект вместе с volumes

```bash
docker compose down -v
```

---

## Первый запуск проекта

Рекомендуемый порядок первого запуска:

1. Собрать и запустить контейнеры:

```bash
docker compose up -d --build
```

2. Дождаться старта backend.

3. При необходимости вручную заполнить базу тестовыми данными:

```bash
docker exec -w /app hotel-fastapi python -m seeders.seed_data
```

4. После сидирования, если пользователей еще нет, создать первого администратора через:

`POST /api/v1/setup/initial-admin`

5. Выполнить вход под `admin / admin`.

6. Открыть:

- frontend: `http://localhost:5173`
- Swagger: `http://localhost:8000/docs`

---

## Возможные проблемы

### Не удается войти под `admin/admin`

Проверьте:

- был ли создан первый администратор
- нет ли в базе уже пользователей, из-за которых заблокирован `/setup/initial-admin`
- привязан ли пользователь к активному `Employee`
- не запускался ли `seed` после создания администратора

Если `seed` был запущен после создания первого администратора, рекомендуется:

1. очистить таблицу `users` и связанные технические записи;
2. снова выполнить `POST /api/v1/setup/initial-admin`.

### После изменения backend-кода Docker не подхватывает новые файлы

Пересоберите backend:

```bash
docker compose up -d --build fastapi
```

### После изменения frontend-кода Docker не подхватывает новые файлы

Пересоберите frontend:

```bash
docker compose up -d --build frontend
```

### Ошибка подключения frontend к backend

Проверьте:

- что backend доступен на `http://localhost:8000`
- что `VITE_API_BASE_URL` указывает на правильный адрес API

### Проблемы с миграциями

Проверьте:

- что PostgreSQL запущен
- что строка подключения в `.env` корректна
- что команды Alembic выполняются из каталога `app/`

---

## Коротко о Docker-логике проекта

### Backend

Backend-контейнер при старте:

1. ждет готовность базы
2. автоматически применяет миграции
3. запускает `uvicorn`

### Frontend

Frontend-контейнер при сборке:

1. устанавливает зависимости через `npm ci`
2. запускает dev-сервер Vite

### Seed

Seed:

- запускается только вручную
- не встроен в автостарт контейнеров
- используется отдельно для тестового наполнения базы

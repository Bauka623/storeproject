# Интернет-магазин — учебная платформа

Полнофункциональная e-commerce платформа, развёрнутая на одной виртуальной машине с Linux. Проект охватывает все девять модулей учебного задания и нацелен на экспертный уровень (95–100 баллов).

---

## Архитектура

Платформа построена на следующем стеке технологий:

| Слой | Технология |
|---|---|
| Бэкенд | Python 3.11 + FastAPI |
| Фронтенд | React 18 + TypeScript + Vite |
| База данных | PostgreSQL 15 |
| Контейнеризация | Docker Compose v2 |
| Reverse Proxy | Nginx + Let's Encrypt (Certbot) |
| Мониторинг | Prometheus + Grafana + Alertmanager |
| CI/CD | Jenkins |
| ИИ-ассистент | n8n + OpenAI API |
| IaC | Terraform + Ansible |
| Безопасность | ufw/iptables, Fail2Ban, SSH-ключи |

Все сервисы запускаются через Docker Compose. Nginx выступает единой точкой входа: терминирует TLS и маршрутизирует запросы к API (`/api/*`) и фронтенду (`/*`). Сервисы изолированы в двух Docker-сетях: `frontend-net` (Nginx ↔ Frontend) и `backend-net` (API ↔ PostgreSQL ↔ Monitoring ↔ n8n).

---

## Быстрый старт

1. Клонировать репозиторий:
   ```bash
   git clone https://github.com/your-org/shop.git
   cd shop
   ```

2. Скопировать `.env.example` в `.env` и заполнить значения:
   ```bash
   cp .env.example .env
   # Отредактируйте .env — замените все значения change_me на реальные
   ```

3. Запустить все сервисы:
   ```bash
   docker compose up -d
   ```

4. Открыть в браузере: http://localhost

---

## Переменные окружения

| Переменная | Описание | Пример |
|---|---|---|
| `POSTGRES_DB` | Имя базы данных PostgreSQL | `shopdb` |
| `POSTGRES_USER` | Пользователь PostgreSQL | `shop_user` |
| `POSTGRES_PASSWORD` | Пароль пользователя PostgreSQL | `s3cr3t` |
| `SECRET_KEY` | Секретный ключ для подписи JWT (минимум 32 символа) | `random_32_char_string` |
| `ALGORITHM` | Алгоритм подписи JWT | `HS256` |
| `ACCESS_TOKEN_EXPIRE_MINUTES` | Срок действия JWT-токена в минутах | `60` |
| `DATABASE_URL` | URL подключения к PostgreSQL (asyncpg) | `postgresql+asyncpg://shop_user:pass@postgres:5432/shopdb` |
| `N8N_BASIC_AUTH_ACTIVE` | Включить Basic Auth для n8n | `true` |
| `N8N_BASIC_AUTH_USER` | Логин для n8n Basic Auth | `admin` |
| `N8N_BASIC_AUTH_PASSWORD` | Пароль для n8n Basic Auth | `s3cr3t` |
| `OPENAI_API_KEY` | API-ключ OpenAI для ИИ-ассистента | `sk-...` |
| `N8N_WEBHOOK_URL` | Базовый URL n8n для вызова webhook | `http://n8n:5678` |
| `GF_SECURITY_ADMIN_PASSWORD` | Пароль администратора Grafana | `s3cr3t` |
| `GF_SERVER_ROOT_URL` | Публичный URL Grafana (для sub-path) | `https://yourdomain.com/grafana/` |
| `TELEGRAM_BOT_TOKEN` | Токен Telegram-бота для алертов | `123456:ABC-DEF...` |
| `TELEGRAM_CHAT_ID` | ID чата/канала для алертов | `-1001234567890` |
| `DOMAIN` | Доменное имя сервера | `yourdomain.com` |

---

## Структура проекта

```
shop/
├── backend/                  # FastAPI-приложение
│   ├── app/
│   │   ├── main.py
│   │   ├── core/             # config, security, database
│   │   ├── models/           # SQLAlchemy ORM-модели
│   │   ├── schemas/          # Pydantic v2 схемы
│   │   ├── routers/          # auth, products, cart, orders, ai
│   │   ├── services/         # бизнес-логика
│   │   ├── dependencies.py
│   │   └── metrics.py
│   ├── tests/
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/                 # React/TypeScript SPA
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── store/
│   │   ├── hooks/
│   │   └── types/
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
│
├── db/
│   └── init/                 # SQL-скрипты инициализации БД
│       ├── 01_schema.sql
│       └── 02_seed.sql
│
├── nginx/
│   └── nginx.conf            # Конфигурация reverse proxy
│
├── monitoring/
│   ├── prometheus.yml
│   ├── alerts.yml
│   ├── alertmanager.yml
│   └── grafana/
│       └── provisioning/     # Datasources и дашборды Grafana
│
├── infra/
│   ├── terraform/            # Провизионирование VM
│   └── ansible/              # Конфигурация сервера
│
├── jenkins/
│   └── Jenkinsfile           # CI/CD pipeline
│
├── scripts/
│   └── backup.sh             # Скрипт резервного копирования БД
│
├── docker-compose.yml
├── docker-compose.test.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Модули учебного задания

| № | Модуль | Статус |
|---|---|---|
| 1 | Развёртывание ОС (Ubuntu 22.04, non-root пользователь, SSH-ключи) | ✅ Реализован |
| 2 | Сетевая безопасность (ufw, Fail2Ban, TLS, резервное копирование) | ✅ Реализован |
| 3 | База данных (PostgreSQL 15, схема, seed-данные, индексы) | ✅ Реализован |
| 4 | Бэкенд (FastAPI, JWT, REST API, метрики) | ✅ Реализован |
| 5 | Фронтенд (React 18 + TypeScript, адаптивный UI, WCAG 2.1 AA) | ✅ Реализован |
| 6 | Контейнеризация (Docker Compose, health-check, сети, volumes) | ✅ Реализован |
| 7 | Контроль версий (GitHub, README, .gitignore, CI-триггер) | ✅ Реализован |
| 8 | Мониторинг (Prometheus, Grafana, Alertmanager, Telegram) | ✅ Реализован |
| 9 | ИИ-ассистент (n8n + OpenAI, webhook, обработка ошибок) | ✅ Реализован |

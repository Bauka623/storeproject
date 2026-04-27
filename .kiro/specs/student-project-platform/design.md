# Design Document

## Overview

Платформа «Интернет-магазин» — полнофункциональное e-commerce приложение, развёрнутое на одной виртуальной машине с Linux. Система охватывает все девять модулей учебного задания и нацелена на экспертный уровень (95–100 баллов).

### Ключевые технологии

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

### Цели дизайна

1. **Воспроизводимость** — вся инфраструктура описана как код; среда поднимается с нуля одной командой.
2. **Безопасность** — минимальные привилегии, шифрование трафика, защита от брутфорса.
3. **Наблюдаемость** — метрики хоста и приложения, алерты в Telegram, Grafana-дашборды.
4. **Корректность** — транзакционная целостность заказов, валидация входных данных, JWT-авторизация.

---

## Architecture

### Общая схема

```mermaid
graph TB
    subgraph Internet
        User[Пользователь / Браузер]
        TG[Telegram]
    end

    subgraph VM["Виртуальная машина (Ubuntu 22.04)"]
        FW[ufw / iptables\nпорты 22, 80, 443]
        F2B[Fail2Ban]

        subgraph Docker Compose
            NX[Nginx\nReverse Proxy\n:80/:443]

            subgraph frontend-net
                FE[Frontend\nReact/TS\n:3000]
            end

            subgraph backend-net
                API[API\nFastAPI\n:8000]
                DB[(PostgreSQL\n:5432)]
                PROM[Prometheus\n:9090]
                NE[Node Exporter\n:9100]
                GRAF[Grafana\n:3001]
                AM[Alertmanager\n:9093]
                N8N[n8n\n:5678]
            end
        end

        JENKINS[Jenkins\n:8080]
        BACKUP[Backup Cron]
    end

    User -->|HTTPS :443| FW
    FW --> NX
    NX -->|/api/*| API
    NX -->|/*| FE
    NX -->|/grafana| GRAF
    API --> DB
    API --> N8N
    N8N -->|OpenAI API| Internet
    PROM --> NE
    PROM --> API
    PROM --> AM
    AM -->|webhook| TG
    JENKINS -->|deploy| Docker Compose
    BACKUP --> DB
```

### Сетевая топология Docker

```
frontend-net:  Nginx ↔ Frontend
backend-net:   Nginx ↔ API ↔ PostgreSQL ↔ Prometheus ↔ Grafana ↔ Alertmanager ↔ n8n ↔ Node Exporter
```

Nginx подключён к обеим сетям. Прямой доступ из `frontend-net` в `backend-net` запрещён.

### Порядок запуска (health-check зависимости)

```
PostgreSQL (healthy) → API (healthy) → Frontend
Prometheus → Alertmanager → Grafana
n8n (независимо)
```

---

## Components and Interfaces

### 1. Nginx (Reverse Proxy)

**Роль:** терминация TLS, маршрутизация запросов, редирект HTTP→HTTPS.

**Конфигурация маршрутов:**

| Путь | Upstream | Примечание |
|---|---|---|
| `/api/` | `api:8000` | strip prefix `/api` |
| `/docs` | `api:8000/docs` | Swagger UI |
| `/metrics-internal` | — | закрыт снаружи |
| `/grafana/` | `grafana:3001` | sub-path |
| `/*` | `frontend:3000` | SPA fallback |

**TLS:** Let's Encrypt через Certbot (certbot/dns-challenge или webroot). Сертификат монтируется в контейнер через volume.

### 2. FastAPI Backend (API)

**Роль:** бизнес-логика, REST API, аутентификация, работа с БД.

**Структура модулей:**

```
app/
├── main.py              # точка входа, регистрация роутеров
├── core/
│   ├── config.py        # настройки через pydantic-settings
│   ├── security.py      # JWT encode/decode, password hashing
│   └── database.py      # SQLAlchemy async engine, session factory
├── models/              # SQLAlchemy ORM-модели
├── schemas/             # Pydantic v2 схемы (request/response)
├── routers/
│   ├── auth.py
│   ├── products.py
│   ├── categories.py
│   ├── cart.py
│   ├── orders.py
│   └── ai_assistant.py
├── services/            # бизнес-логика (отдельно от роутеров)
├── dependencies.py      # FastAPI Depends (get_db, get_current_user)
└── metrics.py           # prometheus_fastapi_instrumentator
```

**Аутентификация:** JWT (HS256), срок действия 60 минут, refresh-токен не требуется по условию задания.

**Метрики:** `prometheus-fastapi-instrumentator` автоматически экспортирует `http_requests_total`, `http_request_duration_seconds` на `/metrics`.

### 3. React Frontend

**Роль:** SPA, взаимодействие с API через `fetch`/`axios`, адаптивный UI.

**Структура:**

```
src/
├── api/           # axios-клиент, типизированные функции запросов
├── components/    # переиспользуемые UI-компоненты
├── pages/
│   ├── Home.tsx
│   ├── Catalog.tsx
│   ├── ProductDetail.tsx
│   ├── Cart.tsx
│   ├── Checkout.tsx
│   ├── OrderConfirmation.tsx
│   ├── OrderHistory.tsx
│   ├── Login.tsx
│   └── Register.tsx
├── store/         # Zustand или React Context для состояния
├── hooks/         # кастомные хуки
└── types/         # TypeScript-интерфейсы
```

**Сборка:** Vite, статические файлы раздаются Nginx (multi-stage Dockerfile).

### 4. PostgreSQL

**Роль:** персистентное хранилище всех данных платформы.

**Конфигурация безопасности:**
- `pg_hba.conf`: разрешены подключения только с `backend-net` (172.20.0.0/16)
- Пользователь `shop_user` с правами SELECT/INSERT/UPDATE/DELETE (без DDL)
- `password_encryption = scram-sha-256`

### 5. Prometheus + Grafana + Alertmanager

**Prometheus** scrape-конфигурация:

```yaml
scrape_configs:
  - job_name: node
    static_configs:
      - targets: ['node-exporter:9100']
    scrape_interval: 15s
  - job_name: api
    static_configs:
      - targets: ['api:8000']
    metrics_path: /metrics
    scrape_interval: 15s
```

**Alertmanager** отправляет уведомления через Telegram Bot API (webhook-receiver).

**Grafana** дашборды:
- Node Exporter Full (ID: 1860) — CPU, RAM, диск, сеть
- FastAPI метрики — RPS, latency, error rate

### 6. n8n (AI Assistant)

**Роль:** оркестратор workflow для ИИ-ассистента.

**Workflow:**
1. Webhook-триггер принимает POST `/webhook/ai-chat` от Frontend
2. HTTP-запрос к API для получения контекста каталога (`GET /api/products?limit=100`)
3. Формирование system-prompt с контекстом каталога
4. Запрос к OpenAI Chat Completions API
5. Возврат ответа во Frontend

**Таймаут:** 10 секунд (настраивается в n8n workflow).

### 7. Jenkins (CI/CD)

**Pipeline (Jenkinsfile):**

```groovy
pipeline {
  agent any
  stages {
    stage('Checkout')  { ... }
    stage('Test')      { sh 'docker compose -f docker-compose.test.yml run --rm api pytest' }
    stage('Build')     { sh 'docker compose build' }
    stage('Deploy')    { sh 'docker compose up -d --no-deps api frontend' }
  }
}
```

**Триггер:** GitHub webhook на push в `main`.

### 8. Backup Service

**Реализация:** cron-задача на хосте (или отдельный контейнер).

```bash
# /etc/cron.d/db-backup
0 2 * * * root /opt/backup/backup.sh
```

**Скрипт `backup.sh`:**
1. `pg_dump` → сжатый `.sql.gz` с меткой времени
2. Проверка целостности (`gzip -t`)
3. Запись результата в syslog (`logger`)
4. Ротация: удаление файлов старше 7 дней

---

## Data Models

### Entity-Relationship Diagram

```mermaid
erDiagram
    users {
        uuid id PK
        varchar email UK
        varchar hashed_password
        varchar full_name
        varchar role
        boolean is_active
        timestamp created_at
    }

    categories {
        int id PK
        varchar name UK
        varchar slug UK
        text description
    }

    products {
        uuid id PK
        varchar name
        text description
        numeric price
        int stock_quantity
        varchar image_url
        int category_id FK
        boolean is_active
        timestamp created_at
        timestamp updated_at
    }

    orders {
        uuid id PK
        uuid user_id FK
        varchar status
        numeric total_amount
        text shipping_address
        timestamp created_at
        timestamp updated_at
    }

    order_items {
        uuid id PK
        uuid order_id FK
        uuid product_id FK
        int quantity
        numeric unit_price
    }

    cart_items {
        uuid id PK
        uuid user_id FK
        uuid product_id FK
        int quantity
        timestamp added_at
    }

    users ||--o{ orders : "places"
    users ||--o{ cart_items : "has"
    categories ||--o{ products : "contains"
    orders ||--o{ order_items : "includes"
    products ||--o{ order_items : "referenced in"
    products ||--o{ cart_items : "added to"
```

### SQL DDL (ключевые таблицы)

```sql
-- Расширения
CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Пользователи
CREATE TABLE users (
    id              UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    email           VARCHAR(255) NOT NULL UNIQUE,
    hashed_password VARCHAR(255) NOT NULL,
    full_name       VARCHAR(255),
    role            VARCHAR(20)  NOT NULL DEFAULT 'user' CHECK (role IN ('user', 'admin')),
    is_active       BOOLEAN      NOT NULL DEFAULT TRUE,
    created_at      TIMESTAMPTZ  NOT NULL DEFAULT NOW()
);

-- Категории
CREATE TABLE categories (
    id          SERIAL PRIMARY KEY,
    name        VARCHAR(100) NOT NULL UNIQUE,
    slug        VARCHAR(100) NOT NULL UNIQUE,
    description TEXT
);

-- Товары
CREATE TABLE products (
    id             UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    name           VARCHAR(255) NOT NULL,
    description    TEXT,
    price          NUMERIC(12, 2) NOT NULL CHECK (price >= 0),
    stock_quantity INT            NOT NULL DEFAULT 0 CHECK (stock_quantity >= 0),
    image_url      VARCHAR(500),
    category_id    INT            NOT NULL REFERENCES categories(id),
    is_active      BOOLEAN        NOT NULL DEFAULT TRUE,
    created_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at     TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_products_category ON products(category_id);
CREATE INDEX idx_products_name_trgm ON products USING gin(name gin_trgm_ops);

-- Заказы
CREATE TABLE orders (
    id               UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id          UUID           NOT NULL REFERENCES users(id),
    status           VARCHAR(20)    NOT NULL DEFAULT 'pending'
                         CHECK (status IN ('pending','confirmed','shipped','delivered','cancelled')),
    total_amount     NUMERIC(12, 2) NOT NULL CHECK (total_amount >= 0),
    shipping_address TEXT           NOT NULL,
    created_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW(),
    updated_at       TIMESTAMPTZ    NOT NULL DEFAULT NOW()
);
CREATE INDEX idx_orders_user ON orders(user_id);

-- Позиции заказа
CREATE TABLE order_items (
    id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    order_id    UUID           NOT NULL REFERENCES orders(id) ON DELETE CASCADE,
    product_id  UUID           NOT NULL REFERENCES products(id),
    quantity    INT            NOT NULL CHECK (quantity > 0),
    unit_price  NUMERIC(12, 2) NOT NULL CHECK (unit_price >= 0)
);

-- Корзина
CREATE TABLE cart_items (
    id         UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id    UUID        NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    product_id UUID        NOT NULL REFERENCES products(id) ON DELETE CASCADE,
    quantity   INT         NOT NULL DEFAULT 1 CHECK (quantity > 0),
    added_at   TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, product_id)
);
```

### Индексы и производительность

| Индекс | Таблица | Цель |
|---|---|---|
| `idx_products_category` | products | фильтрация по категории < 100 мс |
| `idx_products_name_trgm` | products | полнотекстовый поиск по названию |
| `idx_orders_user` | orders | история заказов пользователя |

---

## API Endpoints

### Аутентификация

| Метод | Путь | Описание | Auth |
|---|---|---|---|
| POST | `/auth/register` | Регистрация пользователя | — |
| POST | `/auth/login` | Получение JWT-токена | — |
| GET | `/auth/me` | Профиль текущего пользователя | JWT |

### Каталог

| Метод | Путь | Описание | Auth |
|---|---|---|---|
| GET | `/products` | Список товаров (фильтр, поиск, пагинация) | — |
| GET | `/products/{id}` | Детали товара | — |
| POST | `/products` | Создать товар | Admin JWT |
| PUT | `/products/{id}` | Обновить товар | Admin JWT |
| DELETE | `/products/{id}` | Удалить товар | Admin JWT |
| GET | `/categories` | Список категорий | — |

### Корзина

| Метод | Путь | Описание | Auth |
|---|---|---|---|
| GET | `/cart` | Содержимое корзины | JWT |
| POST | `/cart/items` | Добавить товар в корзину | JWT |
| PUT | `/cart/items/{id}` | Изменить количество | JWT |
| DELETE | `/cart/items/{id}` | Удалить позицию | JWT |
| DELETE | `/cart` | Очистить корзину | JWT |

### Заказы

| Метод | Путь | Описание | Auth |
|---|---|---|---|
| POST | `/orders` | Оформить заказ | JWT |
| GET | `/orders` | История заказов пользователя | JWT |
| GET | `/orders/{id}` | Детали заказа | JWT |
| PUT | `/orders/{id}/status` | Изменить статус заказа | Admin JWT |

### ИИ-ассистент

| Метод | Путь | Описание | Auth |
|---|---|---|---|
| POST | `/ai/chat` | Отправить сообщение ассистенту | JWT |

### Служебные

| Метод | Путь | Описание |
|---|---|---|
| GET | `/health` | Health-check |
| GET | `/metrics` | Prometheus-метрики |
| GET | `/docs` | Swagger UI |

---

## Docker Compose Structure

```yaml
# docker-compose.yml (сокращённая схема)
version: "3.9"

networks:
  frontend-net:
    driver: bridge
  backend-net:
    driver: bridge

volumes:
  postgres_data:
  prometheus_data:
  grafana_data:
  n8n_data:
  certbot_certs:
  certbot_www:

services:

  # ── Reverse Proxy ──────────────────────────────────────────────
  nginx:
    image: nginx:1.25-alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx/nginx.conf:/etc/nginx/nginx.conf:ro
      - certbot_certs:/etc/letsencrypt:ro
      - certbot_www:/var/www/certbot:ro
    networks: [frontend-net, backend-net]
    depends_on:
      frontend: { condition: service_healthy }
      api:      { condition: service_healthy }
    restart: unless-stopped

  # ── Frontend ───────────────────────────────────────────────────
  frontend:
    build: ./frontend
    networks: [frontend-net]
    healthcheck:
      test: ["CMD", "wget", "-qO-", "http://localhost:3000/"]
      interval: 10s
      timeout: 5s
      retries: 3
    restart: unless-stopped

  # ── Backend API ────────────────────────────────────────────────
  api:
    build: ./backend
    env_file: .env
    networks: [backend-net]
    depends_on:
      postgres: { condition: service_healthy }
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:8000/health"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  # ── Database ───────────────────────────────────────────────────
  postgres:
    image: postgres:15-alpine
    env_file: .env
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./db/init:/docker-entrypoint-initdb.d:ro
    networks: [backend-net]
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U $POSTGRES_USER -d $POSTGRES_DB"]
      interval: 10s
      timeout: 5s
      retries: 5
    restart: unless-stopped

  # ── Monitoring ─────────────────────────────────────────────────
  prometheus:
    image: prom/prometheus:v2.48.0
    volumes:
      - ./monitoring/prometheus.yml:/etc/prometheus/prometheus.yml:ro
      - ./monitoring/alerts.yml:/etc/prometheus/alerts.yml:ro
      - prometheus_data:/prometheus
    networks: [backend-net]
    restart: unless-stopped

  alertmanager:
    image: prom/alertmanager:v0.26.0
    volumes:
      - ./monitoring/alertmanager.yml:/etc/alertmanager/alertmanager.yml:ro
    networks: [backend-net]
    restart: unless-stopped

  grafana:
    image: grafana/grafana:10.2.0
    volumes:
      - grafana_data:/var/lib/grafana
      - ./monitoring/grafana/provisioning:/etc/grafana/provisioning:ro
    networks: [backend-net]
    restart: unless-stopped

  node-exporter:
    image: prom/node-exporter:v1.7.0
    pid: host
    volumes:
      - /proc:/host/proc:ro
      - /sys:/host/sys:ro
      - /:/rootfs:ro
    command:
      - '--path.procfs=/host/proc'
      - '--path.sysfs=/host/sys'
      - '--collector.filesystem.mount-points-exclude=^/(sys|proc|dev|host|etc)($$|/)'
    networks: [backend-net]
    restart: unless-stopped

  # ── AI Assistant ───────────────────────────────────────────────
  n8n:
    image: n8nio/n8n:1.19.0
    env_file: .env
    volumes:
      - n8n_data:/home/node/.n8n
    networks: [backend-net]
    restart: unless-stopped

  # ── Certbot (one-shot для обновления сертификатов) ─────────────
  certbot:
    image: certbot/certbot:v2.7.4
    volumes:
      - certbot_certs:/etc/letsencrypt
      - certbot_www:/var/www/certbot
    entrypoint: /bin/sh -c "trap exit TERM; while :; do certbot renew; sleep 12h & wait $${!}; done"
    restart: unless-stopped
```

### Переменные окружения (.env)

```dotenv
# PostgreSQL
POSTGRES_DB=shopdb
POSTGRES_USER=shop_user
POSTGRES_PASSWORD=<vault>

# API
SECRET_KEY=<vault>
ALGORITHM=HS256
ACCESS_TOKEN_EXPIRE_MINUTES=60
DATABASE_URL=postgresql+asyncpg://shop_user:<vault>@postgres:5432/shopdb

# n8n
N8N_BASIC_AUTH_ACTIVE=true
N8N_BASIC_AUTH_USER=admin
N8N_BASIC_AUTH_PASSWORD=<vault>
OPENAI_API_KEY=<vault>

# Grafana
GF_SECURITY_ADMIN_PASSWORD=<vault>
GF_SERVER_ROOT_URL=https://<domain>/grafana/
```

---

## Monitoring Configuration

### Prometheus Alert Rules (`alerts.yml`)

```yaml
groups:
  - name: host_alerts
    rules:
      - alert: HighCPUUsage
        expr: 100 - (avg by(instance) (rate(node_cpu_seconds_total{mode="idle"}[2m])) * 100) > 85
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "CPU > 85% на {{ $labels.instance }}"
          description: "Загрузка CPU: {{ $value | printf \"%.1f\" }}%"

      - alert: HighDiskUsage
        expr: (node_filesystem_size_bytes - node_filesystem_free_bytes) / node_filesystem_size_bytes * 100 > 90
        for: 1m
        labels:
          severity: critical
        annotations:
          summary: "Диск > 90% на {{ $labels.instance }}"
          description: "Использование диска: {{ $value | printf \"%.1f\" }}%"

      - alert: APIHighErrorRate
        expr: rate(http_requests_total{status=~"5.."}[5m]) / rate(http_requests_total[5m]) > 0.05
        for: 2m
        labels:
          severity: warning
        annotations:
          summary: "Высокий процент ошибок API"
```

### Alertmanager (`alertmanager.yml`)

```yaml
global:
  resolve_timeout: 5m

route:
  receiver: telegram
  group_wait: 10s
  group_interval: 5m
  repeat_interval: 1h

receivers:
  - name: telegram
    webhook_configs:
      - url: 'https://api.telegram.org/bot<TOKEN>/sendMessage'
        send_resolved: true
        http_config:
          basic_auth: {}
        # Используется кастомный webhook-адаптер или alertmanager-bot
```

> **Примечание:** для интеграции с Telegram рекомендуется использовать [alertmanager-bot](https://github.com/metalmatze/alertmanager-bot) или встроенный `telegram_configs` (доступен в Alertmanager ≥ 0.25).

### Grafana Provisioning

```
monitoring/grafana/provisioning/
├── datasources/
│   └── prometheus.yml      # автоматическое подключение Prometheus
└── dashboards/
    ├── dashboard.yml        # провайдер дашбордов
    ├── node-exporter.json   # Node Exporter Full (ID 1860)
    └── fastapi.json         # кастомный дашборд FastAPI
```

---

## IaC Structure (Terraform + Ansible)

### Terraform

```
infra/terraform/
├── main.tf          # провайдер, ресурс VM (Yandex Cloud / Hetzner / VirtualBox)
├── variables.tf     # входные переменные (region, instance_type, ssh_key)
├── outputs.tf       # IP-адрес VM
├── network.tf       # VPC, subnet, security group
└── terraform.tfvars # значения переменных (не в git, в .gitignore)
```

**Пример `main.tf` (Yandex Cloud):**

```hcl
terraform {
  required_providers {
    yandex = {
      source  = "yandex-cloud/yandex"
      version = "~> 0.100"
    }
  }
}

resource "yandex_compute_instance" "shop_vm" {
  name        = "shop-vm"
  platform_id = "standard-v3"

  resources {
    cores  = 2
    memory = 4
  }

  boot_disk {
    initialize_params {
      image_id = var.ubuntu_image_id
      size     = 40
    }
  }

  network_interface {
    subnet_id = yandex_vpc_subnet.main.id
    nat       = true
  }

  metadata = {
    ssh-keys = "ubuntu:${file(var.ssh_public_key_path)}"
  }
}
```

### Ansible

```
infra/ansible/
├── inventory/
│   └── hosts.yml          # динамический инвентарь (IP из Terraform output)
├── group_vars/
│   └── all/
│       ├── vars.yml       # открытые переменные
│       └── vault.yml      # зашифрованные секреты (ansible-vault)
├── roles/
│   ├── common/            # базовая настройка OS, пользователи, SSH
│   ├── firewall/          # ufw правила
│   ├── fail2ban/          # установка и конфигурация Fail2Ban
│   ├── docker/            # установка Docker CE + Docker Compose
│   ├── certbot/           # получение SSL-сертификата
│   └── deploy/            # клонирование репо, запуск docker compose
└── site.yml               # главный плейбук
```

**`site.yml`:**

```yaml
---
- hosts: shop_vm
  become: true
  roles:
    - common
    - firewall
    - fail2ban
    - docker
    - certbot
    - deploy
```

**Идемпотентность:** все роли используют модули Ansible (`apt`, `ufw`, `copy`, `template`, `service`) с декларативным состоянием — повторный запуск не изменяет уже корректно настроенную систему.

**Секреты:** пароли БД, API-ключи хранятся в `vault.yml`, зашифрованном `ansible-vault encrypt`. Ключ vault передаётся через `--vault-password-file` или переменную окружения `ANSIBLE_VAULT_PASSWORD_FILE`.

---

## Project Directory Structure

```
shop/
├── backend/
│   ├── app/
│   │   ├── main.py
│   │   ├── core/
│   │   │   ├── config.py
│   │   │   ├── security.py
│   │   │   └── database.py
│   │   ├── models/
│   │   ├── schemas/
│   │   ├── routers/
│   │   ├── services/
│   │   ├── dependencies.py
│   │   └── metrics.py
│   ├── tests/
│   │   ├── unit/
│   │   └── integration/
│   ├── Dockerfile
│   └── requirements.txt
│
├── frontend/
│   ├── src/
│   │   ├── api/
│   │   ├── components/
│   │   ├── pages/
│   │   ├── store/
│   │   ├── hooks/
│   │   └── types/
│   ├── public/
│   ├── Dockerfile
│   ├── package.json
│   └── vite.config.ts
│
├── db/
│   └── init/
│       ├── 01_schema.sql
│       └── 02_seed.sql
│
├── nginx/
│   └── nginx.conf
│
├── monitoring/
│   ├── prometheus.yml
│   ├── alerts.yml
│   ├── alertmanager.yml
│   └── grafana/
│       └── provisioning/
│
├── infra/
│   ├── terraform/
│   └── ansible/
│
├── jenkins/
│   └── Jenkinsfile
│
├── scripts/
│   └── backup.sh
│
├── docker-compose.yml
├── docker-compose.test.yml
├── .env.example
├── .gitignore
└── README.md
```

---

## Correctness Properties

*A property is a characteristic or behavior that should hold true across all valid executions of a system — essentially, a formal statement about what the system should do. Properties serve as the bridge between human-readable specifications and machine-verifiable correctness guarantees.*

### Property 1: Backup integrity verification

*For any* database dump file produced by the backup script, the integrity check (`gzip -t`) should return success for valid dumps and failure for corrupt dumps, and in both cases the result should be written to the system log.

**Validates: Requirements 2.6**

---

### Property 2: JWT expiry correctness

*For any* valid user credentials submitted to `POST /auth/login`, the returned JWT token should decode successfully and its `exp` claim should be exactly 60 minutes (±5 seconds) after the time of issuance.

**Validates: Requirements 4.2**

---

### Property 3: Invalid credentials do not leak implementation details

*For any* combination of invalid credentials (wrong password, non-existent email, malformed email format), the API should return HTTP 401 and the response body should not contain stack traces, SQL query text, internal error codes, or any other implementation-specific details.

**Validates: Requirements 4.3**

---

### Property 4: Non-admin tokens are rejected for product mutations

*For any* JWT token that does not carry the `admin` role (including user-role tokens, expired tokens, and tokens with missing role claim), requests to create, update, or delete a product should return HTTP 403.

**Validates: Requirements 4.4**

---

### Property 5: Out-of-stock products cannot be added to cart

*For any* product with `stock_quantity = 0`, a request to add that product to any user's cart should return HTTP 409, and the cart contents should remain unchanged.

**Validates: Requirements 4.5**

---

### Property 6: Order placement is atomic

*For any* valid order for product P with initial stock S and requested quantity Q (where Q ≤ S), after a successful order placement: the product's `stock_quantity` should equal S − Q, and an `Order` record with the correct `total_amount` should exist — both changes visible in the same committed state with no intermediate partial state observable.

**Validates: Requirements 4.6**

---

### Property 7: Malformed request bodies produce structured validation errors

*For any* API endpoint that accepts a JSON body, a request with a missing required field or a field of the wrong type should return HTTP 422 with a response body containing a non-empty list of validation error objects, each identifying the offending field.

**Validates: Requirements 4.8**

---

### Property 8: Unauthenticated access to protected routes redirects to login

*For any* protected frontend route (cart, order history, checkout) accessed without a valid authentication token, the application should redirect the user to the `/login` page without rendering the protected content.

**Validates: Requirements 5.2**

---

### Property 9: Order confirmation displays correct order data

*For any* completed order with a given `order_id` and `total_amount`, the order confirmation page should display both the order number and the total amount exactly as returned by the API, without truncation or transformation.

**Validates: Requirements 5.4**

---

### Property 10: Mobile viewport has no horizontal overflow

*For any* viewport width strictly less than 768px, no page in the application should have a horizontal scrollbar (i.e., `document.documentElement.scrollWidth` should equal `document.documentElement.clientWidth`).

**Validates: Requirements 5.6**

---

### Property 11: LLM API failures produce safe user-facing error messages

*For any* type of external LLM API failure (connection timeout, HTTP 5xx, HTTP 429 rate limit, HTTP 401 auth error), the AI assistant should return a user-friendly error message that does not contain API keys, stack traces, HTTP status codes, or any other technical implementation details.

**Validates: Requirements 9.3**

---

### Property 12: Ansible playbook is idempotent

*For any* correctly configured system state (after a successful first run of the Ansible playbook), executing the playbook a second time should result in zero `changed` tasks — all tasks should report `ok` or `skipped`.

**Validates: Requirements 10.4**

---

## Error Handling

### API Error Response Format

Все ошибки API возвращаются в едином формате:

```json
{
  "detail": "Human-readable error message",
  "error_code": "MACHINE_READABLE_CODE"
}
```

Для ошибок валидации (HTTP 422) FastAPI возвращает стандартный формат Pydantic:

```json
{
  "detail": [
    {
      "loc": ["body", "field_name"],
      "msg": "field required",
      "type": "missing"
    }
  ]
}
```

### Таблица кодов ошибок

| HTTP | Сценарий | Сообщение пользователю |
|---|---|---|
| 400 | Некорректный запрос | "Invalid request parameters" |
| 401 | Неверные учётные данные | "Invalid email or password" |
| 401 | Отсутствует/истёк JWT | "Authentication required" |
| 403 | Недостаточно прав | "Access denied" |
| 404 | Ресурс не найден | "Resource not found" |
| 409 | Товар не в наличии | "Product is out of stock" |
| 409 | Конфликт данных | "Conflict with existing data" |
| 422 | Ошибка валидации | Список полей с ошибками |
| 500 | Внутренняя ошибка | "Internal server error" |

**Принцип:** сообщения об ошибках никогда не раскрывают детали реализации (SQL, stack trace, имена внутренних переменных).

### Обработка ошибок ИИ-ассистента

```
LLM API недоступен → n8n возвращает: "Ассистент временно недоступен. Попробуйте позже."
Таймаут (>10с)     → n8n возвращает: "Запрос занял слишком много времени. Попробуйте ещё раз."
Ошибка контекста   → n8n возвращает: "Не удалось загрузить данные каталога."
```

### Транзакционная безопасность

Оформление заказа выполняется в одной транзакции PostgreSQL:

```python
async with db.begin():
    # 1. SELECT ... FOR UPDATE на строки products
    # 2. Проверка stock_quantity >= requested_quantity
    # 3. UPDATE products SET stock_quantity = stock_quantity - quantity
    # 4. INSERT INTO orders ...
    # 5. INSERT INTO order_items ...
    # При любой ошибке — автоматический ROLLBACK
```

---

## Testing Strategy

### Подход

Используется двойная стратегия тестирования:
- **Unit-тесты** — конкретные примеры, граничные случаи, обработка ошибок
- **Property-based тесты** — универсальные свойства на широком диапазоне входных данных

### Инструменты

| Слой | Инструмент |
|---|---|
| Python unit/property | `pytest` + `hypothesis` |
| FastAPI integration | `pytest` + `httpx` (AsyncClient) |
| Frontend unit | `vitest` + `@testing-library/react` |
| Frontend property | `fast-check` |
| E2E | `playwright` (опционально) |
| Линтинг Python | `ruff` + `mypy` |
| Линтинг TS | `eslint` + `tsc --noEmit` |

### Property-Based тесты (Hypothesis / fast-check)

Каждый property-тест выполняется минимум **100 итераций** и помечается тегом:

```
Feature: student-project-platform, Property {N}: {property_text}
```

**Пример (Python/Hypothesis):**

```python
from hypothesis import given, settings, HealthCheck
from hypothesis import strategies as st

@settings(max_examples=100, suppress_health_check=[HealthCheck.function_scoped_fixture])
@given(
    email=st.emails(),
    password=st.text(min_size=8, max_size=64)
)
async def test_jwt_expiry_correctness(client, email, password):
    """Feature: student-project-platform, Property 2: JWT expiry correctness"""
    # register user, login, decode token, check exp
    ...
```

**Пример (TypeScript/fast-check):**

```typescript
import fc from 'fast-check';

test('Property 8: unauthenticated redirect', () => {
  // Feature: student-project-platform, Property 8: unauthenticated access redirects to login
  fc.assert(
    fc.property(
      fc.constantFrom('/cart', '/orders', '/checkout'),
      (route) => {
        // render without auth token, verify redirect to /login
      }
    ),
    { numRuns: 100 }
  );
});
```

### Unit-тесты (конкретные примеры)

- Регистрация с уже существующим email → HTTP 409
- Получение списка товаров с фильтром по категории → корректная фильтрация
- Добавление товара в корзину дважды → обновление количества (не дублирование)
- Отображение каталога с фильтром и поиском → компоненты присутствуют
- README.md содержит обязательные разделы
- `.gitignore` содержит паттерны для `.env`, `__pycache__`, `node_modules`

### Integration-тесты

- Полный цикл заказа: регистрация → добавление в корзину → оформление → проверка остатка
- Prometheus scrape `/metrics` → метрики присутствуют в ответе
- Docker Compose health-check: API не стартует до готовности PostgreSQL
- Привилегии БД: `shop_user` не может выполнить DDL

### Smoke-тесты (CI/CD)

- `terraform validate` — синтаксис Terraform корректен
- `ansible-lint` — плейбуки без ошибок
- `docker compose config` — конфигурация Docker Compose валидна
- `GET /health` → HTTP 200 после деплоя
- `GET /docs` → HTTP 200 (Swagger UI доступен)

### Структура тестов

```
backend/tests/
├── unit/
│   ├── test_security.py        # JWT encode/decode, password hashing
│   ├── test_schemas.py         # Pydantic validation
│   └── test_services.py        # бизнес-логика (без БД)
├── integration/
│   ├── test_auth.py            # /auth/register, /auth/login
│   ├── test_products.py        # CRUD товаров, авторизация
│   ├── test_cart.py            # корзина, проверка остатка
│   ├── test_orders.py          # оформление заказа, транзакция
│   └── test_metrics.py         # /metrics endpoint
└── property/
    ├── test_jwt_properties.py  # Property 2, 3
    ├── test_auth_properties.py # Property 4
    ├── test_cart_properties.py # Property 5
    ├── test_order_properties.py # Property 6, 7
    └── test_backup_properties.py # Property 1

frontend/src/__tests__/
├── unit/
│   ├── Catalog.test.tsx
│   ├── Cart.test.tsx
│   └── OrderConfirmation.test.tsx
└── property/
    ├── auth-redirect.property.test.ts  # Property 8
    ├── order-display.property.test.ts  # Property 9
    └── responsive.property.test.ts     # Property 10
```

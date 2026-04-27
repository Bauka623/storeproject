# Implementation Plan: Student Project Platform

## Overview

Реализация полнофункциональной e-commerce платформы на стеке Python/FastAPI + React/TypeScript, развёрнутой на одной VM через Docker Compose. Задачи разбиты по девяти модулям учебного задания: инфраструктура, база данных, бэкенд, фронтенд, контейнеризация, мониторинг, CI/CD, ИИ-ассистент, IaC. Каждая задача атомарна и реализуема кодовым агентом.

## Tasks

- [x] 1. Структура репозитория и базовая конфигурация
  - Создать корневую структуру директорий: `backend/`, `frontend/`, `db/init/`, `nginx/`, `monitoring/grafana/provisioning/`, `infra/terraform/`, `infra/ansible/`, `jenkins/`, `scripts/`
  - Создать `.gitignore` исключающий `.env`, `*.tfvars`, `vault.yml`, `__pycache__/`, `node_modules/`, `dist/`, `*.pyc`
  - Создать `.env.example` со всеми переменными окружения из дизайна (без реальных значений)
  - Создать `README.md` с описанием архитектуры, инструкцией по развёртыванию и таблицей переменных окружения
  - _Requirements: 7.1, 7.2, 7.4_

- [x] 2. База данных — схема и начальные данные
  - [x] 2.1 Создать SQL-схему базы данных
    - Написать `db/init/01_schema.sql`: расширение `pgcrypto`, таблицы `users`, `categories`, `products`, `orders`, `order_items`, `cart_items` с CHECK-ограничениями, внешними ключами и индексами (`idx_products_category`, `idx_products_name_trgm`, `idx_orders_user`)
    - Добавить пользователя `shop_user` с правами SELECT/INSERT/UPDATE/DELETE (без DDL), настройку `scram-sha-256`
    - _Requirements: 3.1, 3.3, 3.4, 3.5, 3.6_

  - [x] 2.2 Создать seed-данные
    - Написать `db/init/02_seed.sql`: минимум 5 категорий и 50 товарных позиций с реалистичными ценами, описаниями и остатками
    - _Requirements: 3.2_

- [x] 3. Бэкенд — ядро приложения (FastAPI)
  - [x] 3.1 Создать структуру проекта и зависимости
    - Создать `backend/requirements.txt` с зафиксированными версиями: `fastapi`, `uvicorn[standard]`, `sqlalchemy[asyncio]`, `asyncpg`, `pydantic-settings`, `python-jose[cryptography]`, `passlib[bcrypt]`, `prometheus-fastapi-instrumentator`, `hypothesis`, `pytest`, `pytest-asyncio`, `httpx`
    - Создать `backend/app/__init__.py`, `backend/app/main.py` с регистрацией роутеров и CORS
    - _Requirements: 4.1_

  - [x] 3.2 Реализовать конфигурацию и подключение к БД
    - Написать `backend/app/core/config.py` через `pydantic-settings` (DATABASE_URL, SECRET_KEY, ALGORITHM, ACCESS_TOKEN_EXPIRE_MINUTES)
    - Написать `backend/app/core/database.py`: async SQLAlchemy engine, `AsyncSession`, фабрика сессий, `get_db` dependency
    - _Requirements: 4.1_

  - [x] 3.3 Реализовать ORM-модели
    - Написать `backend/app/models/` — SQLAlchemy-модели для всех таблиц схемы: `User`, `Category`, `Product`, `Order`, `OrderItem`, `CartItem`
    - _Requirements: 3.1, 4.1_

  - [x] 3.4 Реализовать Pydantic-схемы
    - Написать `backend/app/schemas/` — схемы запросов и ответов для всех сущностей (UserCreate, UserResponse, ProductCreate, ProductResponse, OrderCreate, OrderResponse, CartItemCreate, CartItemResponse, Token и т.д.)
    - _Requirements: 4.1, 4.8_

  - [x] 3.5 Реализовать аутентификацию и безопасность
    - Написать `backend/app/core/security.py`: хэширование паролей через `passlib/bcrypt`, создание и верификация JWT (HS256, exp = 60 мин)
    - Написать `backend/app/routers/auth.py`: `POST /auth/register`, `POST /auth/login`, `GET /auth/me`
    - Написать `backend/app/dependencies.py`: `get_current_user`, `require_admin`
    - _Requirements: 4.2, 4.3, 4.4_

  - [ ]* 3.6 Написать property-тест: корректность срока действия JWT (Property 2)
    - **Property 2: JWT expiry correctness**
    - Использовать `hypothesis` + `@given(email=st.emails(), password=st.text(min_size=8))` для генерации учётных данных
    - Проверить, что `exp` в декодированном токене равен времени выдачи + 3600 секунд (±5 с)
    - **Validates: Requirements 4.2**

  - [ ]* 3.7 Написать property-тест: утечка деталей реализации при неверных учётных данных (Property 3)
    - **Property 3: Invalid credentials do not leak implementation details**
    - Использовать `hypothesis` + `@given(email=st.text(), password=st.text())` для генерации невалидных данных
    - Проверить: HTTP 401, тело ответа не содержит слов `traceback`, `sql`, `sqlalchemy`, `psycopg`, `exception`
    - **Validates: Requirements 4.3**

  - [x] 3.8 Реализовать каталог товаров
    - Написать `backend/app/routers/products.py`: `GET /products` (фильтр по категории, поиск по названию, пагинация), `GET /products/{id}`, `POST /products`, `PUT /products/{id}`, `DELETE /products/{id}`
    - Написать `backend/app/routers/categories.py`: `GET /categories`
    - Написать `backend/app/services/product_service.py` с бизнес-логикой
    - _Requirements: 4.1, 4.4_

  - [ ]* 3.9 Написать property-тест: отклонение не-admin токенов для мутаций товаров (Property 4)
    - **Property 4: Non-admin tokens are rejected for product mutations**
    - Использовать `hypothesis` + `@given(role=st.sampled_from(['user', None, 'expired']))` для генерации токенов без роли admin
    - Проверить: POST/PUT/DELETE `/products` возвращают HTTP 403
    - **Validates: Requirements 4.4**

  - [x] 3.10 Реализовать корзину
    - Написать `backend/app/routers/cart.py`: `GET /cart`, `POST /cart/items`, `PUT /cart/items/{id}`, `DELETE /cart/items/{id}`, `DELETE /cart`
    - Написать `backend/app/services/cart_service.py`: проверка `stock_quantity > 0` перед добавлением, возврат HTTP 409 при нулевом остатке
    - _Requirements: 4.1, 4.5_

  - [ ]* 3.11 Написать property-тест: товар с нулевым остатком нельзя добавить в корзину (Property 5)
    - **Property 5: Out-of-stock products cannot be added to cart**
    - Использовать `hypothesis` + `@given(user_id=st.uuids(), product_id=st.uuids())` для генерации запросов к товарам с `stock_quantity=0`
    - Проверить: HTTP 409, содержимое корзины не изменилось
    - **Validates: Requirements 4.5**

  - [x] 3.12 Реализовать оформление заказов
    - Написать `backend/app/routers/orders.py`: `POST /orders`, `GET /orders`, `GET /orders/{id}`, `PUT /orders/{id}/status`
    - Написать `backend/app/services/order_service.py`: транзакционное оформление заказа (`SELECT ... FOR UPDATE` → проверка остатка → `UPDATE stock_quantity` → `INSERT orders` → `INSERT order_items`), автоматический ROLLBACK при ошибке
    - _Requirements: 4.1, 4.6_

  - [ ]* 3.13 Написать property-тест: атомарность оформления заказа (Property 6)
    - **Property 6: Order placement is atomic**
    - Использовать `hypothesis` + `@given(stock=st.integers(min_value=1, max_value=100), qty=st.integers(min_value=1))` с фильтром `qty <= stock`
    - Проверить: после успешного заказа `stock_quantity == initial_stock - qty` и запись Order существует; при ошибке — оба изменения отсутствуют
    - **Validates: Requirements 4.6**

  - [ ]* 3.14 Написать property-тест: структурированные ошибки валидации (Property 7)
    - **Property 7: Malformed request bodies produce structured validation errors**
    - Использовать `hypothesis` + `@given(body=st.fixed_dictionaries({}))` для генерации тел запросов с отсутствующими/неверными полями
    - Проверить: HTTP 422, тело содержит непустой список объектов с полем `loc`
    - **Validates: Requirements 4.8**

  - [x] 3.15 Реализовать метрики и health-check
    - Написать `backend/app/metrics.py`: подключить `prometheus-fastapi-instrumentator`, экспортировать `/metrics`
    - Добавить `GET /health` endpoint возвращающий `{"status": "ok"}`
    - _Requirements: 8.2_

- [x] 4. Checkpoint — бэкенд
  - Убедиться, что все тесты бэкенда проходят: `pytest backend/tests/ -v`
  - Убедиться, что `GET /health` возвращает 200, `GET /docs` открывает Swagger UI
  - Спросить пользователя, если возникнут вопросы.

- [x] 5. Бэкенд — ИИ-ассистент (роутер)
  - [x] 5.1 Реализовать роутер AI-ассистента
    - Написать `backend/app/routers/ai_assistant.py`: `POST /ai/chat` — принимает `{"message": str}`, проксирует запрос к n8n webhook (`POST /webhook/ai-chat`), возвращает ответ пользователю
    - Обработать таймаут (10 с) и ошибки n8n: возвращать пользователю информативное сообщение без технических деталей
    - _Requirements: 9.1, 9.2, 9.3_

  - [ ]* 5.2 Написать property-тест: безопасные сообщения об ошибках LLM API (Property 11)
    - **Property 11: LLM API failures produce safe user-facing error messages**
    - Использовать `hypothesis` + `@given(error_type=st.sampled_from(['timeout', '500', '429', '401']))` для симуляции сбоев внешнего API
    - Проверить: ответ не содержит API-ключей, stack trace, HTTP-кодов статуса, слов `openai`, `api_key`, `traceback`
    - **Validates: Requirements 9.3**

- [x] 6. Бэкенд — Dockerfile
  - Написать `backend/Dockerfile`: multi-stage build (builder → runtime), базовый образ `python:3.11-slim`, копирование `requirements.txt`, установка зависимостей, копирование `app/`, команда запуска `uvicorn app.main:app --host 0.0.0.0 --port 8000`
  - _Requirements: 6.1_

- [x] 7. Фронтенд — базовая структура и конфигурация
  - [x] 7.1 Инициализировать React/TypeScript/Vite проект
    - Создать `frontend/` с `package.json` (зафиксированные версии: `react@18`, `typescript`, `vite`, `axios`, `zustand`, `react-router-dom`, `vitest`, `@testing-library/react`, `fast-check`)
    - Создать `frontend/vite.config.ts` с proxy на `/api` → `http://api:8000`
    - Создать `frontend/tsconfig.json` со строгими настройками TypeScript
    - _Requirements: 5.1_

  - [x] 7.2 Определить TypeScript-типы и API-клиент
    - Написать `frontend/src/types/index.ts`: интерфейсы `User`, `Product`, `Category`, `CartItem`, `Order`, `OrderItem`, `Token`
    - Написать `frontend/src/api/client.ts`: axios-инстанс с базовым URL `/api`, интерцептором для добавления JWT-заголовка и обработкой 401
    - Написать `frontend/src/api/` — типизированные функции для всех эндпоинтов (auth, products, cart, orders, ai)
    - _Requirements: 5.1_

  - [x] 7.3 Реализовать хранилище состояния
    - Написать `frontend/src/store/authStore.ts` (Zustand): хранение токена, пользователя, методы `login`, `logout`, `loadUser`
    - Написать `frontend/src/store/cartStore.ts` (Zustand): хранение позиций корзины, методы `addItem`, `updateItem`, `removeItem`, `clearCart`
    - _Requirements: 5.2, 5.3_

- [x] 8. Фронтенд — страницы и компоненты
  - [x] 8.1 Реализовать аутентификацию (Login, Register)
    - Написать `frontend/src/pages/Login.tsx` и `frontend/src/pages/Register.tsx` с формами, валидацией и обработкой ошибок
    - Написать `frontend/src/components/ProtectedRoute.tsx`: редирект на `/login` при отсутствии токена
    - _Requirements: 5.2_

  - [ ]* 8.2 Написать property-тест: редирект неаутентифицированных пользователей (Property 8)
    - **Property 8: Unauthenticated access to protected routes redirects to login**
    - Использовать `fast-check` + `fc.constantFrom('/cart', '/orders', '/checkout')` для генерации защищённых маршрутов
    - Проверить: при отсутствии токена компонент `ProtectedRoute` рендерит `<Navigate to="/login" />`, защищённый контент не рендерится
    - **Validates: Requirements 5.2**

  - [x] 8.3 Реализовать каталог товаров
    - Написать `frontend/src/pages/Catalog.tsx`: список товаров с фильтром по категории (select) и поиском по названию (debounced input), пагинация
    - Написать `frontend/src/pages/ProductDetail.tsx`: детальная страница товара с кнопкой «Добавить в корзину»
    - Написать `frontend/src/pages/Home.tsx`: главная страница с featured-товарами
    - _Requirements: 5.1_

  - [x] 8.4 Реализовать корзину и оформление заказа
    - Написать `frontend/src/pages/Cart.tsx`: список позиций корзины, изменение количества, удаление, итоговая сумма, кнопка «Оформить заказ»
    - Написать `frontend/src/pages/Checkout.tsx`: форма адреса доставки, подтверждение заказа
    - Написать `frontend/src/pages/OrderConfirmation.tsx`: отображение номера заказа и итоговой суммы
    - _Requirements: 5.3, 5.4_

  - [ ]* 8.5 Написать property-тест: корректность отображения данных заказа (Property 9)
    - **Property 9: Order confirmation displays correct order data**
    - Использовать `fast-check` + `fc.record({ id: fc.uuid(), total_amount: fc.float({ min: 0.01 }) })` для генерации данных заказа
    - Проверить: компонент `OrderConfirmation` отображает `order.id` и `order.total_amount` без усечения или трансформации
    - **Validates: Requirements 5.4**

  - [x] 8.6 Реализовать историю заказов и ИИ-ассистент
    - Написать `frontend/src/pages/OrderHistory.tsx`: список заказов пользователя с деталями
    - Написать `frontend/src/components/AiChat.tsx`: чат-виджет, отправка сообщений на `POST /api/ai/chat`, отображение ответов, обработка ошибок
    - _Requirements: 5.1, 9.1, 9.2_

  - [x] 8.7 Обеспечить адаптивность и доступность
    - Добавить CSS media queries для viewport < 768px во все страницы и компоненты (без горизонтального overflow)
    - Добавить ARIA-атрибуты (`aria-label`, `role`, `aria-live` для динамического контента) для соответствия WCAG 2.1 AA
    - _Requirements: 5.5, 5.6_

  - [ ]* 8.8 Написать property-тест: отсутствие горизонтального overflow на мобильных (Property 10)
    - **Property 10: Mobile viewport has no horizontal overflow**
    - Использовать `fast-check` + `fc.integer({ min: 320, max: 767 })` для генерации ширин viewport
    - Проверить: `document.documentElement.scrollWidth === document.documentElement.clientWidth` для каждой страницы
    - **Validates: Requirements 5.6**

- [x] 9. Фронтенд — Dockerfile
  - Написать `frontend/Dockerfile`: multi-stage build (node:20-alpine builder → nginx:1.25-alpine runtime), `npm ci`, `npm run build`, копирование `dist/` в `/usr/share/nginx/html`, nginx конфиг с SPA fallback (`try_files $uri /index.html`)
  - _Requirements: 6.1_

- [x] 10. Checkpoint — фронтенд
  - Убедиться, что все тесты фронтенда проходят: `npm run test -- --run`
  - Убедиться, что `npm run build` завершается без ошибок TypeScript
  - Спросить пользователя, если возникнут вопросы.

- [x] 11. Nginx — конфигурация reverse proxy
  - Написать `nginx/nginx.conf`: upstream-блоки для `api:8000` и `frontend:3000`, маршруты `/api/` (strip prefix), `/docs`, `/grafana/`, `/*` (SPA fallback), редирект HTTP→HTTPS, заголовки безопасности (`X-Frame-Options`, `X-Content-Type-Options`, `Strict-Transport-Security`)
  - Добавить блок для Let's Encrypt webroot challenge (`/.well-known/acme-challenge/`)
  - _Requirements: 2.3, 6.1_

- [x] 12. Docker Compose — оркестрация всех сервисов
  - [x] 12.1 Написать основной `docker-compose.yml`
    - Описать все сервисы: `nginx`, `frontend`, `api`, `postgres`, `prometheus`, `alertmanager`, `grafana`, `node-exporter`, `n8n`, `certbot`
    - Настроить health-check для каждого сервиса, зависимости `depends_on: condition: service_healthy`, политику `restart: unless-stopped`
    - Определить сети `frontend-net` и `backend-net`, именованные volumes
    - _Requirements: 6.1, 6.2, 6.3, 6.4, 6.5_

  - [x] 12.2 Написать `docker-compose.test.yml`
    - Описать сервис `api` с тестовой БД (PostgreSQL in-memory или отдельная БД), команда `pytest tests/ -v --tb=short`
    - _Requirements: 7.3, 8.6_

- [x] 13. Мониторинг — Prometheus, Grafana, Alertmanager
  - [x] 13.1 Настроить Prometheus
    - Написать `monitoring/prometheus.yml`: scrape-конфигурации для `node-exporter:9100` (интервал 15 с) и `api:8000/metrics` (интервал 15 с), ссылка на `alerts.yml`
    - _Requirements: 8.1, 8.2_

  - [x] 13.2 Написать правила алертов
    - Написать `monitoring/alerts.yml`: правила `HighCPUUsage` (CPU > 85% в течение 2 мин), `HighDiskUsage` (диск > 90% в течение 1 мин), `APIHighErrorRate` (5xx > 5% в течение 2 мин)
    - _Requirements: 8.3, 8.4_

  - [x] 13.3 Настроить Alertmanager с Telegram
    - Написать `monitoring/alertmanager.yml`: receiver `telegram` с `telegram_configs` (bot_token, chat_id из переменных окружения), `group_wait: 10s`, `repeat_interval: 1h`
    - _Requirements: 8.3, 8.4_

  - [x] 13.4 Настроить Grafana provisioning
    - Написать `monitoring/grafana/provisioning/datasources/prometheus.yml`: автоподключение Prometheus как datasource
    - Написать `monitoring/grafana/provisioning/dashboards/dashboard.yml`: провайдер дашбордов из директории
    - Добавить `monitoring/grafana/provisioning/dashboards/node-exporter.json` (Node Exporter Full, ID 1860) и `fastapi.json` (кастомный дашборд с RPS, latency, error rate)
    - _Requirements: 8.5_

- [x] 14. CI/CD — Jenkins Pipeline
  - Написать `jenkins/Jenkinsfile`: стадии `Checkout`, `Test` (`docker compose -f docker-compose.test.yml run --rm api pytest`), `Build` (`docker compose build`), `Deploy` (`docker compose up -d --no-deps api frontend`)
  - Добавить `post { always { ... } }` блок для очистки тестовых контейнеров
  - _Requirements: 7.3, 8.6_

- [x] 15. Резервное копирование
  - [x] 15.1 Написать скрипт резервного копирования
    - Написать `scripts/backup.sh`: `pg_dump` с меткой времени → сжатие `gzip` → проверка целостности `gzip -t` → запись результата в syslog через `logger` → ротация файлов старше 7 дней (`find ... -mtime +7 -delete`)
    - Сделать скрипт исполняемым (`chmod +x`)
    - _Requirements: 2.5, 2.6_

  - [ ]* 15.2 Написать property-тест: верификация целостности резервных копий (Property 1)
    - **Property 1: Backup integrity verification**
    - Использовать `hypothesis` + `@given(data=st.binary(min_size=1))` для генерации валидных и повреждённых gzip-файлов
    - Проверить: `gzip -t` возвращает 0 для валидных и ненулевой код для повреждённых; в обоих случаях результат записан в syslog
    - **Validates: Requirements 2.6**

- [x] 16. Checkpoint — Docker Compose и мониторинг
  - Убедиться, что `docker compose config` проходит без ошибок валидации
  - Убедиться, что все сервисы описаны с health-check и корректными зависимостями
  - Спросить пользователя, если возникнут вопросы.

- [x] 17. IaC — Terraform
  - [x] 17.1 Написать Terraform-конфигурацию
    - Написать `infra/terraform/variables.tf`: переменные `region`, `instance_type`, `ssh_public_key_path`, `ubuntu_image_id`
    - Написать `infra/terraform/network.tf`: VPC, subnet, security group (порты 22, 80, 443)
    - Написать `infra/terraform/main.tf`: провайдер (Yandex Cloud / Hetzner), ресурс VM (2 CPU, 4 GB RAM, 40 GB диск), SSH-ключ из переменной
    - Написать `infra/terraform/outputs.tf`: вывод IP-адреса VM
    - Добавить `infra/terraform/.gitignore` исключающий `terraform.tfvars`, `.terraform/`, `*.tfstate`
    - _Requirements: 10.1, 10.3_

- [x] 18. IaC — Ansible
  - [x] 18.1 Написать Ansible inventory и переменные
    - Написать `infra/ansible/inventory/hosts.yml`: группа `shop_vm` с IP из Terraform output
    - Написать `infra/ansible/group_vars/all/vars.yml`: открытые переменные (docker_compose_version, domain_name и т.д.)
    - Создать `infra/ansible/group_vars/all/vault.yml` (зашифрованный через `ansible-vault`): пароли БД, API-ключи
    - _Requirements: 10.5_

  - [x] 18.2 Написать Ansible роли
    - Написать роль `common`: обновление пакетов, создание non-root sudo-пользователя, отключение root SSH-доступа, настройка временной зоны
    - Написать роль `firewall`: ufw правила (allow 22, 80, 443; deny all incoming by default)
    - Написать роль `fail2ban`: установка Fail2Ban, конфигурация jail для SSH (maxretry=5, findtime=60, bantime=600)
    - Написать роль `docker`: установка Docker CE и Docker Compose plugin через apt
    - Написать роль `certbot`: получение Let's Encrypt сертификата через webroot challenge
    - Написать роль `deploy`: клонирование репозитория, копирование `.env` из vault, запуск `docker compose up -d`
    - _Requirements: 1.2, 2.1, 2.2, 2.4, 10.2, 10.4_

  - [x] 18.3 Написать главный плейбук
    - Написать `infra/ansible/site.yml`: применение ролей `common`, `firewall`, `fail2ban`, `docker`, `certbot`, `deploy` к группе `shop_vm`
    - _Requirements: 10.2, 10.4_

  - [ ]* 18.4 Написать property-тест: идемпотентность Ansible плейбука (Property 12)
    - **Property 12: Ansible playbook is idempotent**
    - Написать тест `infra/ansible/tests/test_idempotency.py`: запустить плейбук дважды через `subprocess`, распарсить вывод второго запуска
    - Проверить: количество `changed` задач во втором запуске равно 0 (все задачи `ok` или `skipped`)
    - **Validates: Requirements 10.4**

- [x] 19. Финальный checkpoint — интеграция
  - Убедиться, что все unit и property-тесты бэкенда проходят: `pytest backend/tests/ -v`
  - Убедиться, что все тесты фронтенда проходят: `npm run test -- --run`
  - Убедиться, что `docker compose build` завершается без ошибок
  - Убедиться, что `terraform validate` проходит без ошибок
  - Убедиться, что `ansible-playbook --syntax-check site.yml` проходит без ошибок
  - Спросить пользователя, если возникнут вопросы.

## Notes

- Задачи, помеченные `*`, являются опциональными и могут быть пропущены для ускорения MVP
- Каждая задача ссылается на конкретные требования для обеспечения трассируемости
- Property-based тесты используют `hypothesis` (Python) и `fast-check` (TypeScript)
- Каждый property-тест выполняется минимум 100 итераций
- Checkpoints обеспечивают инкрементальную валидацию на каждом этапе
- Все секреты хранятся в Ansible Vault или переменных окружения, не попадают в репозиторий

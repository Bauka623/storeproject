# Requirements Document

## Introduction

Учебный проект «Интернет-магазин» — полнофункциональная платформа электронной коммерции, развёрнутая на виртуальной машине с Linux. Проект охватывает все девять модулей учебного задания и нацелен на экспертный уровень (95–100 баллов): веб-приложение на Python (FastAPI) + React/TypeScript, база данных PostgreSQL, контейнеризация через Docker Compose, мониторинг через Prometheus/Grafana с Telegram-оповещениями, CI/CD через Jenkins, ИИ-ассистент через n8n, инфраструктура как код через Terraform + Ansible.

---

## Glossary

- **Platform** — вся система интернет-магазина в совокупности (бэкенд, фронтенд, БД, инфраструктура).
- **API** — бэкенд-сервис на FastAPI, предоставляющий REST-эндпоинты.
- **Frontend** — клиентское React/TypeScript приложение.
- **Database** — экземпляр PostgreSQL, хранящий данные платформы.
- **User** — зарегистрированный покупатель.
- **Admin** — привилегированный пользователь с правами управления каталогом и заказами.
- **Product** — товарная позиция в каталоге.
- **Order** — оформленный заказ пользователя.
- **Cart** — корзина покупок пользователя.
- **Reverse_Proxy** — Nginx, принимающий входящие HTTP/HTTPS-запросы и перенаправляющий их к API и Frontend.
- **Firewall** — iptables/ufw, контролирующий сетевой трафик на хосте.
- **Monitoring_Stack** — совокупность Prometheus, Node Exporter и Grafana.
- **Alert_Manager** — компонент Prometheus, отправляющий оповещения.
- **Telegram_Bot** — бот, доставляющий оповещения в Telegram-канал.
- **CI_CD_Pipeline** — конвейер Jenkins для автоматической сборки, тестирования и деплоя.
- **AI_Assistant** — ИИ-ассистент, интегрированный через n8n и внешний LLM API.
- **IaC** — инфраструктура как код: Terraform для провизионирования ресурсов, Ansible для конфигурации серверов.
- **Container_Orchestrator** — Docker Compose, управляющий жизненным циклом контейнеров.
- **Backup_Service** — сервис резервного копирования дампов базы данных.
- **SSL_Certificate** — TLS-сертификат, обеспечивающий шифрование HTTPS-трафика.

---

## Requirements

### Requirement 1: Развёртывание операционной системы

**User Story:** As an Admin, I want the platform to run on a Linux virtual machine, so that I have a stable and reproducible server environment.

#### Acceptance Criteria

1. THE Platform SHALL run on Ubuntu Server 22.04 LTS (или совместимом Linux-дистрибутиве), развёрнутом на виртуальной машине.
2. WHEN the virtual machine is provisioned, THE IaC SHALL configure the OS with a non-root sudo-пользователем и отключённым root SSH-доступом.
3. THE Platform SHALL использовать файловую систему с разделами, смонтированными согласно принципу наименьших привилегий (отдельные разделы для `/var`, `/tmp`).

---

### Requirement 2: Сетевая безопасность

**User Story:** As an Admin, I want the server to be protected against unauthorized access and attacks, so that the platform remains secure and available.

#### Acceptance Criteria

1. THE Firewall SHALL разрешать входящий трафик только на портах 22 (SSH), 80 (HTTP) и 443 (HTTPS), блокируя все остальные входящие соединения.
2. WHEN an SSH connection is established, THE Platform SHALL требовать аутентификацию по SSH-ключу и отклонять аутентификацию по паролю.
3. THE Reverse_Proxy SHALL терминировать TLS с использованием SSL_Certificate и перенаправлять HTTP-запросы на HTTPS.
4. WHEN more than 5 failed SSH login attempts occur within 60 seconds from the same IP address, THE Platform SHALL блокировать этот IP-адрес на 600 секунд через Fail2Ban.
5. THE Backup_Service SHALL создавать дамп базы данных не реже одного раза в сутки и сохранять его в защищённое хранилище с ротацией за последние 7 дней.
6. WHEN a backup is created, THE Backup_Service SHALL верифицировать целостность дампа и записывать результат в системный журнал.

---

### Requirement 3: База данных

**User Story:** As a Developer, I want a PostgreSQL database with structured data, so that the application can store and retrieve product, user, and order information reliably.

#### Acceptance Criteria

1. THE Database SHALL хранить сущности: `users`, `products`, `categories`, `orders`, `order_items`, `cart_items` с внешними ключами и ограничениями целостности.
2. WHEN the platform is first deployed, THE Database SHALL содержать не менее 50 товарных позиций в не менее чем 5 категориях в качестве начальных данных (seed data).
3. THE Database SHALL принимать подключения только с хостов, явно указанных в `pg_hba.conf`, отклоняя все остальные.
4. WHEN a database user is created for the API, THE Database SHALL предоставлять этому пользователю только необходимые привилегии (SELECT, INSERT, UPDATE, DELETE) без прав DDL.
5. THE Database SHALL использовать шифрование паролей пользователей через `scram-sha-256`.
6. WHEN a query to retrieve products by category is executed, THE Database SHALL возвращать результат менее чем за 100 мс при наборе данных до 10 000 товаров (обеспечивается индексами).

---

### Requirement 4: Веб-приложение — бэкенд (API)

**User Story:** As a User, I want to browse products, manage my cart, and place orders through a web interface, so that I can shop online conveniently.

#### Acceptance Criteria

1. THE API SHALL предоставлять REST-эндпоинты для: регистрации и аутентификации пользователей, управления каталогом товаров, управления корзиной, оформления и просмотра заказов.
2. WHEN a User submits valid credentials, THE API SHALL возвращать JWT-токен со сроком действия 60 минут.
3. WHEN a User submits invalid credentials, THE API SHALL возвращать HTTP 401 с описательным сообщением об ошибке, не раскрывающим детали реализации.
4. WHEN an Admin sends a request to create, update, or delete a Product, THE API SHALL проверять наличие роли `admin` в JWT-токене и отклонять запрос с HTTP 403 при её отсутствии.
5. WHEN a User adds a Product to the Cart, THE API SHALL проверять наличие товара на складе и возвращать HTTP 409 при нулевом остатке.
6. WHEN a User places an Order, THE API SHALL атомарно уменьшать остаток товара и создавать запись Order в рамках одной транзакции базы данных.
7. THE API SHALL документировать все эндпоинты через OpenAPI (Swagger UI), доступный по пути `/docs`.
8. WHEN the API receives a request with a malformed JSON body, THE API SHALL возвращать HTTP 422 с перечнем ошибок валидации.

---

### Requirement 5: Веб-приложение — фронтенд (Frontend)

**User Story:** As a User, I want a responsive web interface, so that I can use the store from both desktop and mobile devices.

#### Acceptance Criteria

1. THE Frontend SHALL отображать каталог товаров с фильтрацией по категории и поиском по названию.
2. WHEN a User is not authenticated and attempts to access the cart or order history, THE Frontend SHALL перенаправлять пользователя на страницу входа.
3. THE Frontend SHALL отображать корзину с возможностью изменения количества товаров и удаления позиций.
4. WHEN a User completes an order, THE Frontend SHALL отображать подтверждение заказа с его номером и итоговой суммой.
5. THE Frontend SHALL соответствовать стандарту WCAG 2.1 уровня AA для обеспечения доступности.
6. WHEN the Frontend is loaded on a viewport narrower than 768px, THE Frontend SHALL отображать адаптивный мобильный макет без горизонтальной прокрутки.

---

### Requirement 6: Контейнеризация

**User Story:** As a Developer, I want the entire stack to be containerized, so that the platform can be deployed consistently in any environment with a single command.

#### Acceptance Criteria

1. THE Container_Orchestrator SHALL запускать все сервисы (API, Frontend, Database, Reverse_Proxy, Monitoring_Stack, AI_Assistant) через единственную команду `docker compose up -d`.
2. WHEN the Container_Orchestrator starts, THE Container_Orchestrator SHALL применять health-check для каждого сервиса и не запускать зависимые сервисы до тех пор, пока зависимость не перейдёт в состояние `healthy`.
3. THE Container_Orchestrator SHALL использовать именованные Docker volumes для персистентного хранения данных Database и Monitoring_Stack.
4. WHEN a container crashes, THE Container_Orchestrator SHALL автоматически перезапускать его согласно политике `restart: unless-stopped`.
5. THE Container_Orchestrator SHALL изолировать сервисы в отдельных Docker-сетях: `frontend-net` (Frontend ↔ Reverse_Proxy) и `backend-net` (API ↔ Database ↔ Monitoring_Stack).

---

### Requirement 7: Контроль версий

**User Story:** As a Developer, I want the source code to be version-controlled and publicly available, so that the project can be reviewed and collaborated on.

#### Acceptance Criteria

1. THE Platform SHALL хранить весь исходный код, Dockerfile, docker-compose.yml, Ansible-плейбуки и Terraform-конфигурации в публичном GitHub-репозитории.
2. THE Platform SHALL содержать файл `README.md` с описанием архитектуры, инструкцией по развёртыванию и описанием переменных окружения.
3. WHEN a commit is pushed to the `main` branch, THE CI_CD_Pipeline SHALL автоматически запускать сборку и тесты.
4. THE Platform SHALL использовать файл `.gitignore`, исключающий секреты, `.env`-файлы и артефакты сборки из репозитория.

---

### Requirement 8: Наблюдаемость и мониторинг

**User Story:** As an Admin, I want real-time visibility into system health and automatic alerts, so that I can respond to incidents before they affect users.

#### Acceptance Criteria

1. THE Monitoring_Stack SHALL собирать метрики CPU, RAM, дискового пространства и сетевого трафика с хоста через Node Exporter с интервалом не более 15 секунд.
2. THE Monitoring_Stack SHALL собирать метрики приложения (количество запросов, задержка, коды ответов) через эндпоинт `/metrics` API.
3. WHEN CPU utilization exceeds 85% for more than 2 minutes, THE Alert_Manager SHALL отправлять уведомление через Telegram_Bot в течение 30 секунд.
4. WHEN disk usage exceeds 90% on any monitored volume, THE Alert_Manager SHALL отправлять уведомление через Telegram_Bot в течение 30 секунд.
5. THE Monitoring_Stack SHALL предоставлять Grafana-дашборд с панелями для всех ключевых метрик, доступный по защищённому URL.
6. WHEN a new commit is pushed to the `main` branch, THE CI_CD_Pipeline SHALL выполнять сборку Docker-образа, прогон тестов и деплой на сервер без ручного вмешательства.

---

### Requirement 9: Интеллектуальный слой (ИИ-ассистент)

**User Story:** As a User, I want an AI assistant on the website, so that I can get product recommendations and answers to questions about the store.

#### Acceptance Criteria

1. THE AI_Assistant SHALL быть интегрирован через n8n workflow, получающий запросы от Frontend и обращающийся к внешнему LLM API (OpenAI или совместимому).
2. WHEN a User sends a message to the AI_Assistant, THE AI_Assistant SHALL возвращать ответ в течение 10 секунд при нормальной нагрузке.
3. WHEN the external LLM API is unavailable, THE AI_Assistant SHALL возвращать пользователю информативное сообщение об ошибке, не раскрывающее технических деталей.
4. THE AI_Assistant SHALL иметь доступ к контексту каталога товаров для формирования релевантных рекомендаций.
5. WHEN a User asks the AI_Assistant about a product, THE AI_Assistant SHALL предоставлять ответ, основанный исключительно на данных каталога платформы, без вымышленных сведений.

---

### Requirement 10: Автоматизация инфраструктуры (IaC)

**User Story:** As a Developer, I want the entire infrastructure to be described as code, so that the environment can be reproduced from scratch automatically without manual steps.

#### Acceptance Criteria

1. THE IaC SHALL описывать провизионирование виртуальной машины (CPU, RAM, диск, сеть) в Terraform-конфигурации, позволяющей воспроизвести окружение командой `terraform apply`.
2. THE IaC SHALL содержать Ansible-плейбук, автоматически выполняющий: установку Docker и Docker Compose, настройку Firewall, настройку Fail2Ban, настройку SSH-ключей и деплой приложения.
3. WHEN `terraform apply` is executed on a clean environment, THE IaC SHALL завершать провизионирование инфраструктуры без ошибок менее чем за 10 минут.
4. WHEN the Ansible playbook is executed, THE IaC SHALL быть идемпотентным: повторный запуск не должен изменять уже корректно настроенную систему.
5. THE IaC SHALL хранить чувствительные данные (пароли, API-ключи) в Ansible Vault или переменных окружения, не допуская их попадания в репозиторий в открытом виде.

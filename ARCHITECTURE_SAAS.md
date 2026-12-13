# PhotoFlow — Multi-Tenant SaaS Архітектура та Документація Проєкту

Цей документ описує архітектуру мультитенантної (багатокористувацької) платформи **PhotoFlow**, усі підключені зовнішні сервіси, модель ізоляції даних між фотостудіями, процес самостійної реєстрації та аппруву через **SuperAdmin**, а також покроковий гайд для запуску автономного екземпляра системи для окремої студії.

---

## 1. Модель мультитенантності (Multi-Tenant Isolation)

PhotoFlow працює за принципом **Shared Database / Strict `studioId` Isolation**:

- Кожна фотостудія представлена записом у таблиці `Studio` (`id`, `slug`, `name`, `status`: `PENDING | APPROVED | SUSPENDED`, `plan`, `expiresAt`, `notes`).
- Головна студія засновника (`BARTOSH photography`) автоматично існує з `id = "default"` і `slug = "bartosh"`, зберігаючи всі історичні дані без міграційних втрат.
- Усі основні сутності прив'язані до `studioId` з індексом `@@index([studioId])` та каскадним видаленням `onDelete: Cascade`:
  - `User` (користувачі з ролями `SUPER_ADMIN` або `STUDIO_OWNER`, хешування паролів PBKDF2-SHA256)
  - `StudioSettings` (`1:1` до `Studio`, включаючи унікальний `calendarToken`, `webhookSecret`, `telegramChatId`, `telegramThreadId`, `googleSheetsWebAppUrl`, брендинг, таймзону і реквізити інвойсів)
  - `Client`, `Lead`, `Shoot`, `Contractor`, `Expense`, `GearPreset`, `GearItem`, `ShootBrief`, `ServicePackage`, `Quote`, `AlbumProject`
- Дочірні сутності (`ShootContractor`, `ShootGearItem`, `ShootReference`, `ProofingImage`, `ModelRelease`, `AlbumStudent`, `AlbumPhoto`, `AlbumStudentChoice`, `ClientActivity`) ізолюються через батьківські `Shoot` / `AlbumProject` / `Client`.
- Всі Server Actions, SSR-сторінки (`src/app/(app)/**`) та API routes (`/api/search`, `/api/export/*`, `/api/shoots/*`, `/api/proofing/*`, `/api/albums/image`, `/api/integrations/google-sheets`) читають `session.studioId` із підписаної HMAC-SHA256 cookie-сесії (`photoflow_session`) та перевіряють приналежність запису до `session.studioId`.

---

## 2. Автономний онбординг нових студій та роль SuperAdmin

### Життєвий цикл підключення нової студії

1. **Самостійна реєстрація (`/register`):**
   - Фотограф або керівник студії відкриває публічну сторінку `/register`.
   - Заповнює форму: назва студії, ім'я власника, Email, телефон / Telegram, часовий пояс IANA, пароль та примітку.
   - Система транзакційно створює:
     - `Studio` зі статусом `PENDING`, тарифом `TRIAL` та унікальним URL-сумісним `slug`.
     - `StudioSettings` з індивідуальним `calendarToken` і таймзоною студії.
     - `User` з роллю `STUDIO_OWNER` та сіллю + PBKDF2-SHA256 хешем пароля.
2. **Миттєве сповіщення SuperAdmin:**
   - Бекенд викликає `notifyNewStudioRegistered()` та надсилає повідомлення в Telegram-групу адміністратора платформи із даними заявки й прямим посиланням на `/superadmin`.
3. **Захист до підтвердження:**
   - Поки `Studio.status === "PENDING"` (або `"SUSPENDED"`, чи минула дата `expiresAt`), вхід на `/login` заблоковано із зрозумілим поясненням статусу.
4. **Аппрув та керування (`/superadmin`):**
   - SuperAdmin авторизується через майстер-пароль (`ADMIN_PASSWORD`) або користувача з роллю `SUPER_ADMIN`.
   - У консолі `/superadmin` доступно:
     - Перегляд усіх студій, контактів, кількості зйомок/клієнтів/лідів/альбомів і статусу Telegram.
     - Підтвердження заявки в 1 клік (**Аппрувити** -> `APPROVED`) або призупинення доступу (**Призупинити** -> `SUSPENDED`).
     - Керування тарифом (`TRIAL`, `PRO`, `PARTNER`, `FOUNDER`), датою закінчення доступу (`expiresAt`) та нотатками оплати членських внесків.
     - Створення студії вручну з миттєвою активацією.
     - **Перемикання робочого простору (`switchActiveStudioAction`):** SuperAdmin може тимчасово увійти в кабінет будь-якої студії через cookie `photoflow_active_studio` для допомоги або перевірки, і в 1 клік повернутися в консоль.

### Персоналізовані автономні посилання для кожної студії

Після аппруву студія отримує повністю автономний набір посилань у розділі **Налаштування (`/settings`)** та **Зйомки (`/shoots`)**:

- **Онлайн-бріф клієнта:** `/s/brief?studio=<slug>&lang=uk|de|en` — підтягує назву, логотип і колір бренду саме цієї студії, створює клієнта та ліда виключно в її базі та надсилає сповіщення в Telegram цієї студії.
- **iCal-підписка для Google Calendar / Apple Calendar:** `/api/calendar/<studioSettings.calendarToken>.ics` — видає `.ics` фід лише зі зйомками цієї студії.
- **Зовнішній Webhook для форм сайту:** `POST /api/webhooks/leads?studio=<slug>` із заголовком `Authorization: Bearer <studioSettings.webhookSecret>`.
- **Магічні клієнтські посилання:** `/s/client/[token]`, `/s/gallery/[token]`, `/s/quote/[token]`, `/s/crew/[token]`, `/s/album/[token]`, `/s/album/s/[studentToken]` — працюють без пароля за UUID-токенами та брендуються під `studioId` конкретного запису.

---

## 3. Зовнішні сервіси та інфраструктура, що використовуються зараз

| Сервіс | Призначення в PhotoFlow | Чи обов'язковий | Де налаштовується |
| :--- | :--- | :--- | :--- |
| **Vercel** | Хостинг Next.js App Router, автоматичні деплої з GitHub, Vercel Cron | Так (для production) | Vercel Dashboard (`vercel.json`) |
| **PostgreSQL 16 / Neon** | Основна реляційна БД через Prisma ORM (`DATABASE_URL`, `DATABASE_URL_UNPOOLED`) | Так | Vercel Storage / Neon або Docker Postgres |
| **Cloudflare R2** | Presigned-завантаження та зберігання прев'ю/архівів для Proofing-галерей і Випускних альбомів (ключі `shoots/<studioId>/...` та `albums/<studioId>/...`) | Ні (опціонально — без R2 працює імпорт Google Drive або стислі DataURL) | `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL` |
| **Google Drive API** | Прямий імпорт фотографій із публічних папок Google Drive в Proofing і Випускні альбоми | Ні (опціонально) | `GOOGLE_DRIVE_API_KEY` або `GOOGLE_API_KEY` |
| **Google Sheets (Apps Script)** | Двостороння синхронізація бази клієнтів кожної студії з власною Google-таблицею | Ні (опціонально на рівні кожної студії) | Налаштовується самою студією в UI (`/clients` -> Google Sheets) |
| **Telegram Bot API** | Сповіщення SuperAdmin про нові студії, щоденний дайджест, нагадування по таймзонах, тихі години, голосове/текстове додавання зйомок і лідів (`/shoot`, `/lead`, `/today`, `/deadlines`) | Ні (опціонально) | Глобальний токен `TELEGRAM_BOT_TOKEN`; кожна студія вказує власний `Chat ID` / `Topic ID` у `/settings` |
| **Google Gemini API / OpenAI** | Розпізнавання голосових повідомлень у Telegram (`gemini-2.5-flash` / `whisper-1`) та AI-парсинг розкиданого тексту клієнтів/зйомок | Ні (fallback працює регулярними виразами) | `GEMINI_API_KEY` або `OPENAI_API_KEY` |
| **GitHub** | Зберігання коду та CI/CD тригер деплоїв на гілку `main` | Для автодеплою | Репозиторій GitHub підключений до Vercel |

---

## 4. Змінні середовища (`.env`)

Дивіться актуальний шаблон у [`.env.example`](./.env.example). Ключові групи змінних:

1. **База даних та авторизація (обов'язково):**
   - `DATABASE_URL` — рядок підключення до PostgreSQL (з connection pooler, напр. Neon pooled URL).
   - `DATABASE_URL_UNPOOLED` — пряме підключення без pooler для безпечного запуску `prisma migrate deploy` під час білду.
   - `ADMIN_PASSWORD` — майстер-пароль для входу SuperAdmin (якщо поле Email на `/login` залишене порожнім).
   - `SESSION_SECRET` — довгий криптографічний секрет (32+ символи) для підпису сесійних cookie та токенів.
   - `COOKIE_SECURE` — `"true"` у production (HTTPS).
2. **URL застосунку та Cron:**
   - `NEXT_PUBLIC_APP_URL` — канонічний URL (напр. `https://photoflow-xi.vercel.app`), використовується в посиланнях Telegram-бота.
   - `CRON_SECRET` — Bearer-токен для захисту `/api/cron/telegram-digest` (якщо використовується зовнішній щогодинний Cron, напр. cron-job.org).
3. **Медіа-сховища та AI (опціонально):**
   - `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, `R2_BUCKET_NAME`, `R2_PUBLIC_URL`
   - `GOOGLE_DRIVE_API_KEY` (або `GOOGLE_API_KEY`)
   - `GEMINI_API_KEY`, `OPENAI_API_KEY`
4. **Telegram Bot (опціонально):**
   - `TELEGRAM_BOT_TOKEN`, `TELEGRAM_BOT_USERNAME`
   - `TELEGRAM_CHAT_ID`, `TELEGRAM_THREAD_ID`, `TELEGRAM_ADMIN_IDS` — канал/група головної студії (`default`) та сповіщень SuperAdmin.
   - `TELEGRAM_WEBHOOK_SECRET` — опціональний явний секрет (якщо не задано, обчислюється детерміновано через HMAC від `SESSION_SECRET`).

---

## 5. Що потрібно, щоб запустити окремий автономний екземпляр для іншої студії

Якщо стороння студія хоче не користуватися спільним SaaS-доменом, а підняти **повністю незалежний власний сервер/інстанс PhotoFlow**, потрібно:

### Варіант А — Швидкий деплой на Vercel + Neon (безкоштовний / дешевий тариф)
1. **Форк / копія репозиторію** на власний GitHub-акаунт.
2. **Окрема БД PostgreSQL:** створити проєкт у [Neon](https://neon.tech) або Vercel Postgres, скопіювати `DATABASE_URL` та `DATABASE_URL_UNPOOLED`.
3. **Проєкт у Vercel:** імпортувати репозиторій, виставити Build Command:
   ```bash
   npx prisma generate && DATABASE_URL="${DATABASE_URL_UNPOOLED:-$DATABASE_URL}" PRISMA_SCHEMA_DISABLE_ADVISORY_LOCK=true npx prisma migrate deploy && next build
   ```
4. **Задати мінімальні Env Vars у Vercel:**
   - `DATABASE_URL`, `DATABASE_URL_UNPOOLED`
   - `ADMIN_PASSWORD` (новий пароль власника)
   - `SESSION_SECRET` (новий випадковий 64-символьний рядок)
   - `COOKIE_SECURE=true`
   - `NEXT_PUBLIC_APP_URL=https://<your-domain>`
5. **Опціонально підключити R2, Google Drive API, Telegram-бота (@BotFather) та Gemini API** — достатньо вписати ключі студії в ті самі змінні.
6. Після деплою відкрити `/settings`, заповнити назву студії, логотип, банківські реквізити (`IBAN`, `BIC`, `Steuernummer`), таймзону, тихі години та натиснути **«Підключити Webhook»** у блоці Telegram.

### Варіант Б — Власний VPS / Docker (Self-Hosted)
1. На сервері з Docker & Docker Compose скопіювати `.env.example` -> `.env` та заповнити `POSTGRES_*`, `DATABASE_URL`, `ADMIN_PASSWORD`, `SESSION_SECRET`.
2. Запустити стек:
   ```bash
   docker compose up -d --build
   docker compose exec app npx prisma migrate deploy
   ```
3. Поставити перед контейнером `app` реверс-проксі (Caddy або Nginx) з HTTPS (для Telegram webhook та secure cookies потрібен HTTPS).
4. Налаштувати системний або зовнішній щогодинний Cron для `GET https://your-domain/api/cron/telegram-digest` з заголовком `Authorization: Bearer <CRON_SECRET>`.

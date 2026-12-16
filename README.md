# Neo Organic Marketing

AI органичен маркетинг и автоматично публикуване на видеа по график.

- **AI анализ на сайта** (Claude + уеб търсене): клиенти, проблеми, възражения, трендове в нишата, ключови думи.
- **Готови постове** и AI текстове към всяко видео.
- **Форуми и общности**: AI намира къде са клиентите, с бутон за регистрация; Discourse форумите се свързват и публикуват автоматично.
- **Съдържание**: папки с видеа, за всеки файл „N пъти на ден“ или „на всеки X часа“ в часови прозорец.
- **Канали**: Facebook страница (Reels), Instagram Reels, YouTube, Telegram, Discourse.
- **Автоматично промотиране**: всяко ново видео във Facebook може да се пусне като реклама към нишата (Meta Marketing API).
- **Статистика**: гледания, харесвания, коментари по видео и по канал.

## Стек

Next.js 16 (App Router), Postgres + Drizzle, Vercel Blob, Google Gemini (`@google/genai`).

## Настройка във Vercel

1. Импортирайте репото във Vercel.
2. Storage → добавете **Neon Postgres** (дава `DATABASE_URL`) и **Blob** (дава `BLOB_READ_WRITE_TOKEN`).
3. Environment Variables: `AUTH_SECRET`, `CRON_SECRET` (дълги случайни низове), `APP_URL`, `GEMINI_API_KEY` (от [aistudio.google.com/apikey](https://aistudio.google.com/apikey)), `META_APP_ID`, `META_APP_SECRET`, `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`. Виж `.env.example`.
4. Миграциите на базата се пускат автоматично при всеки build (`scripts/migrate.mjs`).
5. Планировчикът: Vercel Cron (`vercel.json`) вика `/api/cron/publish` на всеки 10 минути и праща `CRON_SECRET` сам. Нужен е Pro план; на Hobby cron може само веднъж дневно.

### Meta (Facebook + Instagram + реклами)

1. [developers.facebook.com](https://developers.facebook.com) → Create App → тип Business.
2. Добавете продуктите **Facebook Login for Business**, **Instagram Graph API**, **Marketing API**.
3. Valid OAuth Redirect URI: `https://<домейн>/api/oauth/meta/callback`.
4. Права: `pages_show_list, pages_read_engagement, pages_manage_posts, read_insights, business_management, instagram_basic, instagram_content_publish, instagram_manage_insights, ads_management, ads_read`.
5. Докато приложението е в Development режим, работи за администраторите и тестерите му. За клиенти е нужен App Review.
6. Instagram профилът трябва да е Business/Creator и свързан с Facebook страницата.

### Google (YouTube)

1. Google Cloud Console → нов проект → включете **YouTube Data API v3**.
2. OAuth consent screen + OAuth Client ID (Web). Redirect URI: `https://<домейн>/api/oauth/google/callback`.
3. Видеата, качени от непроверено (unverified) приложение, остават частни, докато Google не одобри приложението (API audit).

### Telegram

Създайте бот през @BotFather и го направете администратор в канала/групата. В таблото въведете токена и `@канала`.

### Discourse форуми

В „Канали“ или „Форуми и общности“ → „Свържи профила“: отваря се форумът, натискате Authorize, копирате показания код обратно в таблото.

## Локално

```bash
cp .env.example .env.local   # попълнете DATABASE_URL, AUTH_SECRET, CRON_SECRET
npm install
npm run db:migrate
npm run dev
```

Без `BLOB_READ_WRITE_TOKEN` качването използва локалната папка `public/uploads` (само в dev).

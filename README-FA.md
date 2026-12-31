# جم لایف — نسخهٔ ارتقایافته

جم لایف یک بازار محلی فارسی (RTL) برای شهر جم است: کاتالوگ فروشگاه‌ها، جست‌وجو و
مقایسهٔ قیمت، سبد خرید، منوی دیجیتال با QR، پنل کسب‌وکار، باشگاه مشتریان و
بازی‌های درون‌برنامه‌ای (جم‌پلی).

مبنا: <https://github.com/MrOsram/Jam-Life> · بستهٔ حرفه‌ای
`professional-jam-life-enhancement` در `82ca67a`.

## دموی آنلاین

<https://llematl.github.io/Jam-Life/>

این آدرس خروجی استاتیک `main` است. گردش‌کار «Deploy demo to GitHub Pages»
(`.github/workflows/pages.yml`) با هر push روی `main` بیلد را از نو می‌سازد و
روی شاخهٔ `gh-pages` منتشر می‌کند؛ پس دمو هیچ‌وقت از کد عقب نمی‌ماند و کار
دستی لازم نیست. برای اجرای همان خروجی روی رایانه:

```bash
NEXT_PUBLIC_BASE_PATH=/Jam-Life npm run build:static
NEXT_PUBLIC_BASE_PATH=/Jam-Life npm run serve:static   # http://localhost:4000/Jam-Life/
```

---

## اجرای سریع (حالت سرور، کامل)

```bash
npm ci
cp .env.example .env          # DATABASE_URL را تنظیم کنید
npx drizzle-kit push --config=drizzle.config.json
npm run build && npm start    # http://localhost:3000
```

مسیرهای API، پنل، سلامت و دستیار منو در این حالت فعال‌اند:

| مسیر | کار |
| --- | --- |
| `/api/market` | عملیات بازار (خواندن، ورود، سفارش، پنل) |
| `/api/health` | بررسی اتصال پایگاه داده |
| `/health` | آمادگی سرویس فرانت (بدون پایگاه داده) |
| `/api/menu-assistant` | پیشنهاد منو از متن/عکس (اختیاری، پیش‌فرض خاموش) |
| `/api/photo/[id]` | عکس محصولِ آپلودشدهٔ فروشنده |
| `/api/studio`, `/api/opinions`, `/api/position` | استودیوی منو، نظرها، موقعیت پیک |

## خروجی استاتیک (بدون سرور، برای GitHub Pages)

```bash
NEXT_PUBLIC_BASE_PATH=/Jam-Life npm run build:static
NEXT_PUBLIC_BASE_PATH=/Jam-Life npm run serve:static   # http://localhost:4000/Jam-Life/
```

در این حالت فقط کاتالوگ نمایشی سرو می‌شود (`STATIC_EXPORT=1`) و route handlerها
از بیلد کنار گذاشته می‌شوند، چون `output: "export"` نمی‌تواند POST داشته باشد.
پوشهٔ `out/` را روی هر میزبان فایل‌محور (GitHub Pages، Netlify، Cloudflare Pages)
بگذارید. `scripts/postbuild-static.mjs` تنها چیزهایی را که Next خودش پیشوند نمی‌زند
(`url()` در CSS و styleهای درون‌خطی) بازنویسی می‌کند و اجرای دوباره‌اش بی‌خطر است.

> اگر سایت روی ریشه سرو می‌شود، `NEXT_PUBLIC_BASE_PATH` را خالی بگذارید. هیچ مسیری
> در کد به `/Jam-Life` گره نخورده است؛ همه از `withBase()` در
> `src/lib/base-path.ts` عبور می‌کنند.

---

## متغیرهای محیطی

| نام | پیش‌فرض | توضیح |
| --- | --- | --- |
| `DATABASE_URL` | — | اتصال PostgreSQL (بدون آن، برنامه در حالت نمایشی می‌ماند) |
| `NEXT_PUBLIC_BASE_PATH` | خالی | زیرمسیر استقرار (`/Jam-Life`) |
| `NEXT_PUBLIC_SITE_URL` | `http://localhost:3000` | مبنای canonical/OG/sitemap |
| `STATIC_EXPORT` | خاموش | ساخت خروجی استاتیک |
| `NEXT_PUBLIC_DEMO_MODE` | خودکار | نمایش کاتالوگ نمونه |
| `JAM_ADMIN_SECRET` | — | ساخت کاربر مدیر (مقایسهٔ ثابت‌زمان) |
| `JAM_MENU_AI` + `OPENAI_API_KEY` | خاموش | دستیار هوش مصنوعی منو |
| `API_INTERNAL_URL` | — | پروکسی `/api/*` به Django |

## دستورها

```bash
npm run dev         # توسعه
npm run build       # بیلد سرور
npm start           # اجرای بیلد
npm run build:static# خروجی استاتیک + پس‌پردازش basePath
npm run serve:static# پیش‌نمایش out/ با basePath
npm run typecheck   # tsc --noEmit
npm run lint        # eslint
npm test            # تست‌ها (Node test runner + ts-loader)
npm run play:audit  # ممیزی واقعی گیم‌پلی با Chromium (نیازمند build:static)
npm run test:play   # همان ممیزی در حالت سریع — برای CI
npm run verify      # همهٔ موارد بالا به‌ترتیب
npm run assets:cats # بازسازی بندانگشتی‌های مربع دسته‌بندی‌ها
```

## ظاهر و دسترس‌پذیری

- ریل دسته‌بندی صفحهٔ خانه از `public/cats/c*.webp` استفاده می‌کند: نُه
  بندانگشتی مربع ۱۷۶×۱۷۶ که با `npm run assets:cats` از تصویرهای اصلی ساخته
  می‌شوند (برش هوشمند، مجموعاً ≈۵۰KB در برابر ≈۲۹۰KB اصل). کاشی‌ها هم‌اندازه و
  مربع‌اند، برچسب دو خط بیشتر نمی‌شود و شبکه در ۱۰/۵ ستون (+ ریزتنظیم ۳۲۰px)
  می‌نشیند؛ هدف لمسی هر کاشی از ۴۴px کمتر نمی‌شود.
- نمای فروشگاهی (`commerce-view`) عمداً همیشه روشن است و توکن‌های رنگ سراسری
  را در همان محدوده به پالت روشن قفل می‌کند؛ وگرنه با تم تاریک، متنِ روشن روی
  سطح سفید می‌افتاد (همان اتفاقی که برچسب دسته‌ها را ناخوانا کرده بود).
- تست `tests/home-categories.test.ts` این قراردادها را قفل می‌کند: نبود سرریز،
  مربع‌بودن کاشی، حداقل اندازهٔ لمسی، حالت فوکوس، احترام به
  `prefers-reduced-motion` و سلامت فایل‌های تصویری.

## تست و کیفیت

- ۱۰۶ تست واحد/رگرسیون با `node:test`؛ بدون وابستگی اضافه.
- `npm run verify` ترکیب typecheck + lint + test + build است و در CI
  (`.github/workflows/ci.yml`) هم اجرا می‌شود، همراه با بیلد استاتیک زیرمسیر.
- هدرهای امنیتی (CSP، `nosniff`، `Referrer-Policy`، `Permissions-Policy`،
  `frame-ancestors`) در حالت سرور از `next.config.ts` می‌آیند. در حالت استاتیک
  این هدرها وظیفهٔ میزبان است (نمونهٔ Caddyfile در ریشهٔ آرشیو مبنا).

## امنیت

- رمزها با `scrypt` و نمک اختصاصی ذخیره و با `timingSafeEqual` مقایسه می‌شوند.
- نشست‌ها کوکی `httpOnly` + `sameSite=lax` (+ `secure` روی HTTPS) هستند و شناسهٔ
  نشست فقط به‌صورت SHA-256 در پایگاه داده نگه داشته می‌شود.
- ورود و دستیار منو سقف تلاش دارند؛ نقشهٔ تلاش‌ها خودپاک‌شو است.
- عکس محصول فقط از نوع jpeg/png/webp و زیر ۳ مگابایت سرو می‌شود.
- `.env` و آرشیوهای سورس هرگز نباید در `public` یا گیت باشند.

## محدودهٔ نسخهٔ نمایشی

فروشگاه‌هایی که «نمونه» برچسب دارند دادهٔ نمایشی‌اند؛ پرداخت و ارسال واقعی ندارند.
اطلاعات شخصی واقعی وارد نکنید.

آرشیوهای مرجع (`jam-main (10).zip`، `professional-jam-life-enhancement (1).zip`،
حدود ۱۰ مگابایت) از شاخهٔ جاری حذف شده‌اند تا کلون و CI سبک بمانند؛ برنامه هیچ
وابستگی‌ای به آن‌ها نداشت. هر وقت لازم شد، از تاریخچه در دسترس‌اند:

```bash
git show e94125a:"jam-main (10).zip" > jam-main.zip
git show e94125a:"professional-jam-life-enhancement (1).zip" > enhancement.zip
```

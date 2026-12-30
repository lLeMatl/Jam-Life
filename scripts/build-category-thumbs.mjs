#!/usr/bin/env node
/**
 * ساخت بندانگشتی‌های مربع دسته‌بندی‌ها
 * ------------------------------------------------------------
 * تصویرهای اصلی `public/cat0.webp … cat8.webp` نسبت‌های متفاوتی
 * دارند (۰٫۶۷ تا ۱٫۵ و ۴۸۰ تا ۷۰۰ پیکسل). گذاشتن‌شان داخل کاشی
 * مربع، یا نوار رنگی بالا/پایین می‌گذاشت (contain) یا سوژه را از
 * کادر بیرون می‌انداخت (cover).
 *
 * این اسکریپت هر تصویر را با برش هوشمند (attention) به مربع
 * ۱۷۶×۱۷۶ تبدیل می‌کند؛ ۲× اندازهٔ نمایش (۸۸px) تا روی نمایشگرهای
 * پرچگالی هم شارپ بماند. خروجی هم‌اندازه، هم‌وزن و بسیار سبک‌تر از
 * اصل است (≈۵KB در برابر ۹ تا ۹۲KB).
 *
 * اجرا:  npm run assets:cats
 * خروجی: public/cats/c0.webp … c8.webp
 */
import { mkdir, stat } from "node:fs/promises";
import { join } from "node:path";
import sharp from "sharp";

const SOURCE = (i) => join("public", `cat${i}.webp`);
const OUT_DIR = join("public", "cats");
const SIZE = 176; // 2× 88px
const COUNT = 9; // cat9.webp وجود ندارد؛ آیکون «همه دسته‌ها» است

await mkdir(OUT_DIR, { recursive: true });

let total = 0;
for (let i = 0; i < COUNT; i += 1) {
  const target = join(OUT_DIR, `c${i}.webp`);
  await sharp(SOURCE(i))
    .resize(SIZE, SIZE, { fit: "cover", position: "attention" })
    .webp({ quality: 82, effort: 6 })
    .toFile(target);
  const { size } = await stat(target);
  const original = await stat(SOURCE(i));
  total += size;
  console.log(
    `c${i}.webp  ${(size / 1024).toFixed(1)}KB  (اصل ${(original.size / 1024).toFixed(0)}KB)`,
  );
}
console.log(`— مجموع ${(total / 1024).toFixed(1)}KB در ${COUNT} فایل`);

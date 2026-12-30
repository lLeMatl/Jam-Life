/* =========================================================
   رمزگشایی عکس محصول (/api/photo/<id>)
   فروشنده‌ها عکس را به‌صورت data URL ذخیره می‌کنند؛ این تابع تنها
   جای مجاز برای تبدیل آن به بایت است، پس همهٔ محدودیت‌ها اینجا
   اعمال می‌شود: نوع MIME، شکل base64، اندازه و خالی نبودن.
   ========================================================= */

/** فقط فرمت‌هایی که خودمان در ثبت محصول می‌پذیریم. */
export const ALLOWED_IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;

/** سقف ۳ مگابایت برای عکس رمزگشایی‌شده. */
export const MAX_IMAGE_BYTES = 3 * 1024 * 1024;

const DATA_URL = /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/;

export type DecodedImage = { mime: string; body: Buffer };

/**
 * data URL تصویر را به بایت تبدیل می‌کند؛ هر ورودی نامعتبر، بزرگ یا
 * از نوع نامجاز `null` می‌گیرد تا مسیر API پاسخ ۴۰۴ بدهد.
 */
export function decodePhoto(value: unknown, maxBytes: number = MAX_IMAGE_BYTES): DecodedImage | null {
  if (typeof value !== "string") return null;
  const match = DATA_URL.exec(value);
  if (!match) return null;
  const mime = match[1];
  if (!(ALLOWED_IMAGE_TYPES as readonly string[]).includes(mime)) return null;
  // رشتهٔ base64 معتبر نمی‌تواند بیشتر از ۴/۳ برابر سقف بایت باشد.
  if (match[2].length > Math.ceil((maxBytes * 4) / 3) + 4) return null;
  const body = Buffer.from(match[2], "base64");
  if (!body.length || body.length > maxBytes) return null;
  return { mime, body };
}

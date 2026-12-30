import { eq } from "drizzle-orm";
import { db } from "@/db";
import { catalog } from "@/db/schema";
import { decodePhoto } from "@/lib/photo";

/* =========================================================
   عکس محصول فروشنده (/api/photo/<id>?v=<update>)
   فروشنده‌ها عکس را به‌صورت data URL در رکورد محصول ذخیره
   می‌کنند. این مسیر همان را با نوع درست و کش طولانی برمی‌گرداند
   تا تصویر محصول در همهٔ صفحه‌ها دیده شود، بدون آن‌که رشتهٔ عظیم
   base64 داخل JSON محصول به مرورگر برود. پیش از این، این آدرس
   ۴۰۴ می‌داد و عکس تازه‌آپلودشدهٔ فروشنده برای خریدار باز نمی‌شد.

   امنیت: ورودی فقط شناسهٔ موجود در پایگاه داده است (نه مسیر یا
   URL)، نوع و اندازه در lib/photo اعتبارسنجی می‌شود، پاسخ
   ‎nosniff‎ و sandboxed است و کش آن تغییرناپذیر (immutable) است
   چون آدرس با v= نسخه‌دار می‌شود.
   ========================================================= */

export const dynamic = "force-dynamic";

const ID = /^[A-Za-z0-9_-]{1,64}$/;

const notFound = () =>
  new Response("عکس پیدا نشد", {
    status: 404,
    headers: { "Content-Type": "text/plain; charset=utf-8", "Cache-Control": "no-store" },
  });

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  if (!ID.test(id)) return notFound();

  let img: unknown;
  try {
    const rows = await db
      .select({ data: catalog.data })
      .from(catalog)
      .where(eq(catalog.id, id))
      .limit(1);
    img = rows[0]?.data?.img;
  } catch {
    /* پایگاه داده در دسترس نیست: ۴۰۴ تا صفحه نشکند */
    return notFound();
  }

  const photo = decodePhoto(img);
  if (!photo) return notFound();

  const etag = `"${id}-${new URL(request.url).searchParams.get("v") || "0"}"`;
  const headers = new Headers({
    "Content-Type": photo.mime,
    "Content-Length": String(photo.body.length),
    "Cache-Control": "public, max-age=31536000, immutable",
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy": "default-src 'none'; sandbox",
    ETag: etag,
  });

  if (request.headers.get("if-none-match") === etag) return new Response(null, { status: 304, headers });
  return new Response(new Uint8Array(photo.body), { status: 200, headers });
}

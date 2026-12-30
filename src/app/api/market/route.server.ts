import { db } from "@/db";
import {
  catalog,
  config,
  events,
  orders,
  reviews,
  sessions,
  stores,
  users,
} from "@/db/schema";
import {
  goods,
  samples,
  rule,
  discountFor,
  stages,
  type Order,
  type Product,
  type Shop,
} from "@/lib/market";
import { suggest } from "@/lib/assistant";
import { cookies } from "next/headers";
import sharp from "sharp";
import { or, eq, sql, desc } from "drizzle-orm";
import {
  randomUUID as uid,
  randomInt,
  scrypt,
  timingSafeEqual,
  createHash,
} from "crypto";
import { promisify } from "util";
import { z } from "zod";
const hash = (s: string) => createHash("sha256").update(s).digest("hex");
const derive = async (p: string, s: string) =>
  (await promisify(scrypt)(p, s, 64)) as Buffer;
const str = z.string().trim().max(600),
  name = str.min(2).max(100),
  num = z.number().int().min(0).max(1000000000),
  img = z
    .string()
    .max(240000)
    .regex(/^(?:data:image\/(?:jpeg|png|webp);base64,[a-zA-Z0-9+/=]+|)$/);
const pic = z.union([
  img,
  z.string().regex(/^\/api\/photo\/[a-f0-9-]+\?v=\d+$/),
  z.string().regex(/^\/(?:c|cat)[0-8]\.webp$/),
]);
const point = {
  lat: z.number().min(-90).max(90),
  lng: z.number().min(-180).max(180),
};
const product = z.object({
  id: str.optional(),
  updated: z.number().int().optional(),
  name,
  group: str,
  brand: str,
  sku: str,
  variant: str,
  about: str,
  price: num.min(1),
  old: num,
  stock: num.max(1000000),
  img: pic,
  rank: num,
});
const shop = z.object({
  name,
  cat: num.max(9),
  about: str,
  address: name,
  phone: z.string().regex(/^0\d{10}$/),
  hours: str,
  fee: num.nullable(),
  rewards: z.boolean(),
  online: z.boolean(),
  lat: point.lat.optional(),
  lng: point.lng.optional(),
});
class Invalid extends Error {}
function check(
  ok: unknown,
  msg = "دسترسی مجاز نیست یا وضعیت تغییر کرده است",
): asserts ok {
  if (!ok) throw new Invalid(msg);
}
const attempts = new Map<string, number[]>();
/** سقف کلیدهای نگه‌داری‌شده؛ بدون آن، نام‌های کاربری تصادفی حافظه را پر می‌کنند. */
const ATTEMPTS_MAX = 5000;

/** ثبت و بررسی سقف تلاش‌ها در یک پنجرهٔ زمانی. */
function rateLimit(key: string, now: number, max: number, windowMs: number): boolean {
  const recent = (attempts.get(key) || []).filter((t) => t > now - windowMs);
  if (attempts.size > ATTEMPTS_MAX) {
    for (const [k, times] of attempts) {
      if (!times.some((t) => t > now - windowMs)) attempts.delete(k);
    }
    if (attempts.size > ATTEMPTS_MAX) attempts.clear();
  }
  const allowed = recent.length < max;
  if (allowed) attempts.set(key, [...recent, now]);
  else attempts.set(key, recent);
  return allowed;
}

/** مقایسهٔ ثابت‌زمان برای رازها؛ طول‌های متفاوت هم بدون نشت زمانی رد می‌شوند. */
function safeEqual(a: string, b: string): boolean {
  const left = createHash("sha256").update(a).digest();
  const right = createHash("sha256").update(b).digest();
  return timingSafeEqual(left, right);
}
const day = () => new Date(Date.now() + 12600000).toISOString().slice(0, 10);
export async function POST(req: Request) {
  try {
    check(
      req.headers.get("content-type") === "application/json" &&
        Number(req.headers.get("content-length")) < 1300000,
    );
    const b = await req.json(),
      a = name.parse(b.action),
      now = Date.now();
    if (!process.env.DATABASE_URL) {
      if (a === "read")
        return Response.json({
          user: "", role: "", addresses: [], shops: [], items: goods,
          rules: rule, plans: [], ai: !!process.env.OPENAI_API_KEY,
          reviews: [], balance: 0, unlocks: [], events: [], ledger: [],
          audit: [], members: [], orders: [], tasks: [],
        });
      return Response.json({ error: "برای سفارش و حساب کاربری، اتصال پایگاه داده لازم است" }, { status: 503 });
    }
    const jar = await cookies(),
      sid = hash(jar.get("jam")?.value || "");
    const [session] = await db
      .select()
      .from(sessions)
      .where(eq(sessions.id, sid));
    const who = session && session.time > now ? session.user : "";
    if (a === "logout") {
      await db.delete(sessions).where(eq(sessions.id, sid));
      jar.delete("jam");
      return Response.json({});
    }
    if (a === "login" || a === "register") {
      const id = z
          .string()
          .regex(/^[\p{L}0-9_]{3,32}$/u)
          .parse(b.user)
          .toLowerCase(),
        password = z.string().min(8).max(128).parse(b.password);
      check(rateLimit(id, now, 8, 60000), "یک دقیقه دیگر تلاش کنید");
      const [row] = await db.select().from(users).where(eq(users.id, id));
      const salt = row?.password.split(":")[0] || uid(),
        key = await derive(password, salt);
      if (a === "register") {
        check(!row, "نام کاربری قبلاً ثبت شده");
        const role =
          b.secret &&
          process.env.JAM_ADMIN_SECRET &&
          safeEqual(String(b.secret), process.env.JAM_ADMIN_SECRET)
            ? "admin"
            : "customer";
        check(!b.secret || role === "admin", "کد مدیریت معتبر نیست");
        await db.insert(users).values({
          id,
          password: salt + ":" + key.toString("hex"),
          addresses: [],
          role,
        });
      } else
        check(
          row &&
            timingSafeEqual(
              key,
              Buffer.from(row.password.split(":")[1], "hex"),
            ),
          "نام کاربری یا رمز اشتباه است",
        );
      const token = uid() + uid();
      await db
        .insert(sessions)
        .values({ id: hash(token), user: id, time: now + 604800000 });
      jar.set("jam", token, {
        httpOnly: true,
        sameSite: "lax",
        secure: new URL(req.url).protocol === "https:",
        maxAge: 604800,
        path: "/",
      });
      return Response.json({});
    }
    if (a === "assistant") {
      const [store] = await db
        .select()
        .from(stores)
        .where(eq(stores.owner, who));
      check(store);
      const items = await db
        .select()
        .from(catalog)
        .where(eq(catalog.shop, store.id));
      check(rateLimit("ai:" + who, now, 6, 60000), "کمی بعد دوباره تلاش کنید");
      const proposals = await suggest(
        z.string().max(8000).parse(b.text),
        img.parse(b.image),
        items.map((x) => x.data),
      ).catch(() => {
        throw new Invalid(
          "استخراج انجام نشد؛ متن، تصویر یا اتصال دستیار را بررسی کنید",
        );
      });
      await db.insert(events).values({
        id: uid(),
        time: now,
        actor: who,
        user: who,
        shop: store.id,
        message: "پیشنهاد دستیار برای بررسی",
        coins: 0,
      });
      return Response.json({ proposals });
    }
    const result = await db.transaction(async (tx) => {
      if (a !== "read")
        await tx.execute(sql`select pg_advisory_xact_lock(715234)`);
      const [me] = await tx.select().from(users).where(eq(users.id, who));
      const admin = me?.role === "admin",
        mod = admin || me?.role === "moderator",
        rider = me?.role === "courier";
      const all = await tx.select().from(stores),
        mine = all.find((x) => x.owner === who)?.data,
        shops = all.map((x) => x.data),
        items =
          a === "read"
            ? (
                await tx
                  .select({
                    data: sql<Product>`case when ${catalog.data}->>'img' like 'data:%' then jsonb_set(${catalog.data}, '{img}',to_jsonb('/api/photo/' || ${catalog.id} || '?v=' || (${catalog.data}->>'updated'))) else ${catalog.data} end`,
                  })
                  .from(catalog)
              ).map((x) => x.data)
            : ["checkout", "transition", "menu", "products"].includes(a)
              ? (
                  await tx
                    .select()
                    .from(catalog)
                    .where(
                      a === "menu" || a === "products"
                        ? eq(catalog.shop, mine?.id || "")
                        : undefined,
                    )
                ).map((x) => x.data)
              : [];
      const [{ rules, plans } = { rules: rule, plans: [] }] = await tx
        .select()
        .from(config);
      const history =
          who &&
          ["read", "review", "checkout", "transition", "location"].includes(a)
            ? (
                await tx
                  .select()
                  .from(orders)
                  .where(
                    admin
                      ? undefined
                      : or(
                          eq(orders.customer, who),
                          eq(orders.shop, mine?.id || ""),
                          rider
                            ? sql`(${orders.data}->>'courier' = ${who} or ${orders.data}->>'status' = '2')`
                            : undefined,
                        ),
                  )
              ).map((x) => x.data)
            : [],
        own = history.filter((o) => o.customer === who);
      const logs = who
          ? await tx
              .select()
              .from(events)
              .where(admin ? undefined : eq(events.user, who))
              .orderBy(desc(events.time))
          : [],
        personal = logs.filter((x) => x.user === who),
        balance = personal.reduce((sum, x) => sum + x.coins, 0);
      const unlocked = (id: string) => {
        const last = personal.find(
          (x) =>
            x.shop === id && ["مجوز تخفیف", "مصرف مجوز"].includes(x.message),
        );
        return (
          last?.message === "مجوز تخفیف" &&
          !own.some((o) => o.shop === id && o.coins && o.status < 6)
        );
      };
      const log = async (message: string, user = who, shop = "", coins = 0) => {
        await tx.insert(events).values({
          id: uid(),
          actor: who,
          user,
          shop,
          message,
          time: Date.now(),
          coins,
        });
      };
      if (a === "read") {
        const visible = shops.filter(
          (s) => s.active || s.id === mine?.id || mod,
        );
        const feedback = (await tx.select().from(reviews))
          .map((x) => x.data)
          .filter((x) => mod || !x.hidden);
        return {
          user: who,
          role: me?.role,
          addresses: me?.addresses || [],
          shops: visible,
          items: items
            .filter((p) => visible.some((s) => s.id === p.shop))
            .map((p) => (p.shop === mine?.id ? p : { ...p, sku: "" })),
          mine: mine?.id,
          rules,
          plans,
          ai: !!process.env.OPENAI_API_KEY,
          reviews: feedback,
          balance,
          unlocks: visible.filter((s) => unlocked(s.id)).map((s) => s.id),
          events: personal.slice(0, 150),
          ledger: personal.filter((x) => x.coins),
          audit: admin ? logs.slice(0, 200) : [],
          members: admin
            ? await tx.select({ id: users.id, role: users.role }).from(users)
            : [],
          orders: history
            .filter(
              (o) =>
                admin ||
                o.customer === who ||
                o.shop === mine?.id ||
                (rider && o.courier === who),
            )
            .map((o) => ({
              ...o,
              ...(rider && o.courier === who && o.status >= 5
                ? { note: "", address: "", customer: "" }
                : {}),
              reference: admin ? o.reference : undefined,
              location:
                o.customer === who || o.courier === who
                  ? o.location
                  : undefined,
            }))
            .reverse(),
          tasks: rider
            ? history
                .filter(
                  (o) =>
                    o.address &&
                    o.status === 2 &&
                    o.customer !== who &&
                    o.shop !== mine?.id,
                )
                .map(({ id, shop, fee }) => ({ id, shop, fee }))
            : [],
        };
      }
      check(me, "ابتدا وارد حساب خود شوید");
      if (a === "address") {
        await tx
          .update(users)
          .set({ addresses: z.array(name).max(15).parse(b.addresses) })
          .where(eq(users.id, who));
        return {};
      }
      if (a === "profile") {
        const data = shop.parse(b);
        check((data.lat == null) === (data.lng == null));
        const id = mine?.id || uid();
        const updated: Shop = {
          active: false,
          publish: false,
          theme: 0,
          until: 0,
          ...mine,
          ...data,
          id,
        };
        if (
          mine &&
          ["name", "cat", "phone", "address", "lat", "lng"].some(
            (k) => mine[k as keyof Shop] !== updated[k as keyof Shop],
          )
        )
          updated.active = false;
        await tx
          .insert(stores)
          .values({ id, data: updated, owner: who })
          .onConflictDoUpdate({ target: stores.id, set: { data: updated } });
        await log("ثبت اطلاعات فروشگاه", who, id);
      } else if (a === "products") {
        check(mine);
        const rows = z.array(product).min(1).max(100).parse(b.items);
        for (const p of rows) {
          const before = items.find((x) => x.id === p.id);
          check(!p.id || before?.shop === mine.id);
          check(
            !before || before.updated === p.updated,
            "موجودی یا قیمت تغییر کرده است. دوباره کالا را باز کنید",
          );
          if (p.img.startsWith("/api/")) {
            check(
              before && p.img === `/api/photo/${before.id}?v=${before.updated}`,
            );
            p.img = before.img;
          } else if (p.img.startsWith("data:")) {
            const bytes = Buffer.from(p.img.split(",")[1], "base64");
            const safe = await sharp(bytes, { limitInputPixels: 4000000 })
              .resize(800, 800, { fit: "inside", withoutEnlargement: true })
              .webp({ quality: 80 })
              .toBuffer();
            p.img = "data:image/webp;base64," + safe.toString("base64");
          } else if (!p.img) p.img = `/cat${Math.min(8, mine.cat)}.webp`;
          check(!p.old || p.old > p.price, "قیمت قبل باید بیشتر باشد");
          const id = p.id || uid();
          const data: Product = {
            ...p,
            id,
            shop: mine.id,
            updated: Date.now(),
            source: p.img.startsWith("data:")
              ? "بارگذاری فروشنده • حقوق بررسی نشده"
              : "تصویر نمادین",
          };
          await tx
            .insert(catalog)
            .values({ id, shop: mine.id, data })
            .onConflictDoUpdate({ target: catalog.id, set: { data } });
          await log(
            `کالا ${id} • ${p.name} • ${before?.price ?? "—"} ← ${p.price} • موجودی ${p.stock}`,
            who,
            mine.id,
          );
        }
        if (
          mine.publish &&
          mine.plan &&
          items.filter((p) => p.shop === mine.id).length +
            rows.filter((p) => !p.id).length >
            mine.plan.limit
        )
          throw new Invalid("سقف منوی فعال؛ ابتدا انتشار را متوقف کنید");
      } else if (a === "menu") {
        check(mine);
        const theme = num.max(2).parse(b.theme),
          publish = z.boolean().parse(b.publish);
        check(
          !publish ||
            (mine.plan &&
              mine.until > now &&
              mine.plan.templates > theme &&
              items.filter((p) => p.shop === mine.id).length <=
                mine.plan.limit),
          "اشتراک، قالب و سقف کالا را بررسی کنید",
        );
        await tx
          .update(stores)
          .set({ data: { ...mine, publish, theme } })
          .where(eq(stores.id, mine.id));
        await log(publish ? "انتشار منو" : "توقف انتشار", who, mine.id);
      } else if (a === "checkout") {
        const key = z.string().uuid().parse(b.key);
        const existing = own.find((o) => o.id === key);
        if (existing) {
          check(
            existing.lines.length === b.lines?.length &&
              existing.lines.every(
                (l, i) =>
                  l.id === b.lines[i].id &&
                  l.qty === b.lines[i].qty &&
                  l.price === b.lines[i].price,
              ) &&
              existing.address === b.address &&
              existing.discount === b.discount &&
              existing.fee === b.fee,
            "شناسه تکراری با سفارش متفاوت",
          );
          return { id: key };
        }
        const cart = z
          .array(
            z.object({
              id: name,
              qty: num.min(1).max(99),
              price: num,
              updated: z.number(),
            }),
          )
          .min(1)
          .max(50)
          .parse(b.lines);
        check(new Set(cart.map((x) => x.id)).size === cart.length);
        const lines = cart.map((x) => {
          const p = [...items, ...goods].find((y) => y.id === x.id);
          check(
            p &&
              p.price === x.price &&
              p.updated === x.updated &&
              p.stock >= x.qty,
            "قیمت یا موجودی عوض شده؛ سبد را دوباره بسازید",
          );
          return {
            ...p,
            sku: "",
            img: p.img.startsWith("data:") ? "" : p.img,
            qty: x.qty,
          };
        });
        const target = all.find((x) => x.id === lines[0].shop),
          s = target?.data || samples.find((x) => x.id === lines[0].shop);
        check(
          s?.active &&
            s.online &&
            lines.every((p) => p.shop === s.id) &&
            target?.owner !== who,
        );
        const address = str.parse(b.address),
          fee = address ? s.fee : 0;
        check(
          fee !== null &&
            fee === b.fee &&
            (!address || me.addresses.includes(address)),
          "هزینه یا آدرس معتبر نیست",
        );
        const amount = lines.reduce((n, p) => n + p.price * p.qty, 0);
        check(amount <= 1000000000);
        const discount =
          b.redeem && s.rewards && unlocked(s.id)
            ? discountFor(amount, balance, rules)
            : 0;
        check(
          discount === b.discount && (!b.redeem || discount > 0),
          "تخفیف معتبر نیست",
        );
        const coins = Math.ceil((discount * rules.unit) / rules.value);
        check(
          Number.isSafeInteger(coins) &&
            coins <= balance &&
            coins <= 2147483647,
        );
        const o: Order = {
          id: key,
          shop: s.id,
          customer: who,
          lines,
          time: now,
          fee,
          address,
          note: str.parse(b.note),
          total: amount + fee - discount,
          discount,
          coins,
          status: 0,
          demo: s.demo,
          eligible:
            s.rewards &&
            !discount &&
            amount >= rules.minimum &&
            lines.every((p) => !p.old),
        };
        if (!s.demo) {
          for (const line of lines) {
            const p = items.find((x) => x.id === line.id)!;
            await tx
              .update(catalog)
              .set({
                data: { ...p, stock: p.stock - line.qty, updated: Date.now() },
              })
              .where(eq(catalog.id, p.id));
          }
          if (coins) await log("رزرو سکه " + key, who, s.id, -coins);
          await log("سفارش جدید " + key, target!.owner, s.id);
        }
        await tx
          .insert(orders)
          .values({ id: key, customer: who, shop: s.id, data: o });
        await log(
          (s.demo ? "درخواست آزمایشی " : "ثبت سفارش ") + key,
          who,
          s.id,
        );
        return { id: key };
      } else if (a === "transition" || a === "location") {
        const o = history.find((o) => o.id === b.id);
        check(o);
        const merchant = o.shop === mine?.id,
          owner = o.customer === who,
          assigned = rider && o.courier === who;
        const prev = o.status;
        if (a === "location") {
          check(assigned && prev === 4);
          if (b.stop) delete o.location;
          else {
            const { lat, lng } = z.object(point).parse(b);
            o.location = [lat, lng, now];
          }
        } else {
          const n = num.max(7).parse(b.status);
          check(!o.demo || n === 7);
          if (n === 7) {
            check(prev === 0 && (owner || merchant));
            if (!o.demo)
              for (const line of o.lines) {
                const p = items.find((p) => p.id === line.id)!;
                await tx
                  .update(catalog)
                  .set({
                    data: {
                      ...p,
                      stock: p.stock + line.qty,
                      updated: Date.now(),
                    },
                  })
                  .where(eq(catalog.id, p.id));
              }
            if (o.coins)
              await log("رفع رزرو " + o.id, o.customer, o.shop, o.coins);
          } else if (n === 3) {
            check(prev === 2 && o.address && rider && !owner && !merchant);
            o.courier = who;
          } else if (n === 6) {
            check(
              prev === 5 && admin && !owner && !merchant && o.courier !== who,
            );
            const ref = name.min(6).parse(b.reference);
            check(!history.some((x) => x.reference === ref), "رسید تکراری");
            o.reference = ref;
            if (o.coins) await log("مصرف مجوز", o.customer, o.shop);
            else if (o.eligible) await log("مجوز تخفیف", o.customer, o.shop);
          } else
            check(
              (merchant && prev < 2 && n === prev + 1) ||
                (assigned && prev === 3 && n === 4) ||
                (n === 5 &&
                  ((merchant && prev === 2 && !o.address) ||
                    (assigned && prev === 4))),
            );
          o.status = n;
          delete o.location;
          for (const user of new Set([
            o.customer,
            all.find((x) => x.id === o.shop)?.owner,
          ]))
            if (user) await log(stages[n] + " " + o.id, user, o.shop);
        }
        await tx.update(orders).set({ data: o }).where(eq(orders.id, o.id));
      } else if (a === "review") {
        const o = own.find((x) => x.id === b.id);
        check(o?.status === 6);
        await tx.insert(reviews).values({
          id: o.id,
          data: {
            id: o.id,
            shop: o.shop,
            text: name.parse(b.text),
            stars: num.min(1).max(5).parse(b.stars),
          },
        });
        await log("نظر خریدار", who, o.shop);
      } else if (["reply", "report", "moderate"].includes(a)) {
        const [r] = await tx
          .select()
          .from(reviews)
          .where(eq(reviews.id, name.parse(b.id)));
        check(r);
        const d = r.data;
        if (a === "report") d.reported = true;
        else if (a === "reply") {
          check(d.shop === mine?.id);
          d.reply = name.parse(b.text);
        } else {
          check(mod);
          d.hidden = z.boolean().parse(b.hidden);
          d.reported = false;
        }
        await tx.update(reviews).set({ data: d }).where(eq(reviews.id, d.id));
        await log(a + " " + d.id, who, d.shop);
      } else if (a === "game") {
        let g = me.game;
        if (!g || g.day !== day()) {
          const deck = [0, 1, 2, 3, 4, 5, 0, 1, 2, 3, 4, 5];
          for (let i = 11; i > 0; i--) {
            const j = randomInt(i + 1);
            [deck[j], deck[i]] = [deck[i], deck[j]];
          }
          g = { deck, found: [], open: [], last: 0, day: day() };
        }
        if (b.index !== undefined) {
          const i = num.max(11).parse(b.index);
          check(now - g.last >= 320 && !g.found.includes(i), "کمی صبر کنید");
          if (g.open.length === 2) g.open = [];
          check(!g.open.includes(i));
          g.open.push(i);
          g.last = now;
          if (g.open.length === 2 && g.deck[i] === g.deck[g.open[0]]) {
            g.found.push(...g.open);
            g.open = [];
            if (g.found.length === 12)
              await log("چالش حافظه " + day(), who, "", rules.game);
          }
        }
        await tx.update(users).set({ game: g }).where(eq(users.id, who));
        return {
          found: g.found,
          board: g.deck.map((v, i) =>
            g.found.includes(i) || g.open.includes(i) ? v : -1,
          ),
        };
      } else {
        check(admin);
        if (a === "role") {
          const role = z
            .enum(["courier", "moderator", "customer"])
            .parse(b.role);
          check(b.id !== who);
          await tx
            .update(users)
            .set({ role })
            .where(
              sql`${users.id}=${name.parse(b.id)} and ${users.role}<>'admin'`,
            );
          await log("نقش " + role, name.parse(b.id));
        } else if (a === "settings") {
          const rules = z
              .object({
                minimum: num.min(1),
                percent: num.min(1).max(10),
                unit: num.min(1).max(10000),
                value: num.min(1).max(10000),
                game: num.max(100000),
              })
              .parse(b.rules),
            plans = z
              .array(
                z.object({
                  name,
                  price: num,
                  days: num.min(1).max(3650),
                  limit: num.min(1),
                  templates: num.min(1).max(3),
                }),
              )
              .max(20)
              .parse(b.plans);
          await tx
            .insert(config)
            .values({ id: "main", plans, rules })
            .onConflictDoUpdate({ target: config.id, set: { plans, rules } });
          await log(JSON.stringify({ plans, rules }));
        } else {
          const row = all.find((x) => x.id === b.id);
          check(row && row.owner !== who);
          const s = row.data;
          if (a === "activate") {
            s.active = z.boolean().parse(b.active);
            await log(
              s.active ? "تأیید فروشگاه" : "تعلیق فروشگاه",
              row.owner,
              s.id,
            );
          } else {
            check(a === "subscribe");
            const plan = plans[num.parse(b.plan)];
            check(plan);
            const receipt = name.min(6).parse(b.reference);
            check(
              !logs.some((l) =>
                l.message.startsWith("اشتراک " + receipt + " |"),
              ),
              "رسید تکراری",
            );
            check(
              s.until <= now || JSON.stringify(plan) === JSON.stringify(s.plan),
              "تغییر طرح پس از پایان دوره",
            );
            s.plan = plan;
            s.until = Math.max(now, s.until) + plan.days * 86400000;
            s.publish = false;
            await log(
              "اشتراک " + receipt + " | " + JSON.stringify(plan),
              row.owner,
              s.id,
            );
          }
          await tx.update(stores).set({ data: s }).where(eq(stores.id, s.id));
        }
      }
      return {};
    });
    return Response.json(result);
  } catch (e) {
    return Response.json(
      {
        error:
          e instanceof Invalid
            ? e.message
            : "درخواست نامعتبر یا تکراری است؛ اطلاعات را بررسی کنید",
      },
      { status: 400 },
    );
  }
}

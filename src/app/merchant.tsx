"use client";
import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  themes,
  cats,
  money,
  date,
  fa,
  menuActive,
  type Product,
  type Shop,
} from "@/lib/market";
import { useMarket, Panel, Blank, call } from "./shared";
import { Orders, Feedback } from "./operations";
import MapView from "./Map";
function ImageInput({ change }: { change: (s: string) => void }) {
  const { notice } = useMarket();
  return (
    <input
      type="file"
      accept="image/jpeg,image/png,image/webp"
      onChange={async (e) => {
        try {
          const file = e.target.files?.[0];
          if (!file) return;
          if (file.size > 8000000) throw Error();
          const bitmap = await createImageBitmap(file);
          const canvas = document.createElement("canvas"),
            scale = Math.min(1, 800 / Math.max(bitmap.width, bitmap.height));
          canvas.width = bitmap.width * scale;
          canvas.height = bitmap.height * scale;
          canvas
            .getContext("2d")!
            .drawImage(bitmap, 0, 0, canvas.width, canvas.height);
          bitmap.close();
          const data = canvas.toDataURL("image/webp", 0.76);
          if (data.length > 240000) throw Error();
          change(data);
        } catch {
          notice("تصویر کوچک‌تری انتخاب کنید");
        }
      }}
    />
  );
}
export function MenuView({
  shop,
  items,
  preview = false,
}: {
  shop: Shop;
  items: Product[];
  preview?: boolean;
}) {
  const { product } = useMarket();
  const list = [...items].sort((a, b) => a.rank - b.rank);
  return (
    <section className={"menu theme" + shop.theme}>
      <h1>{shop.name}</h1>
      <p>{shop.about}</p>
      {Array.from(new Set(list.map((p) => p.group))).map((group) => (
        <div key={group}>
          <h2>{group || "سایر"}</h2>
          <div className="menuList">
            {list
              .filter((x) => x.group === group)
              .map((p) => (
                <button
                  disabled={preview}
                  key={p.id}
                  onClick={() => product(p)}
                >
                  <img src={p.img} alt="" />
                  <div>
                    <b>
                      {p.name} {p.variant}
                    </b>
                    <p>{p.about}</p>
                  </div>
                  <strong>{p.stock ? money(p.price) : "ناموجود"}</strong>
                </button>
              ))}
          </div>
        </div>
      ))}
      {!list.length && <Blank>هنوز موردی افزوده نشده است.</Blank>}
    </section>
  );
}
function Builder({ shop: s, items }: { shop: Shop; items: Product[] }) {
  const { d, run } = useMarket();
  const [theme, T] = useState(s.theme);
  const url = location.origin + "/?menu=" + s.id;
  return (
    <>
      <Panel title="مدیریت منو و اشتراک">
        <div className="stack">
          {s.plan ? (
            <span>
              {s.plan.name} • تا {date(s.until)} • سقف {fa(s.plan.limit)} کالا
            </span>
          ) : (
            "بدون اشتراک"
          )}
          <small>
            با پایان اشتراک، نمایش عمومی منو متوقف و داده‌ها حفظ می‌شوند.
            فعال‌سازی پس از بررسی رسید توسط مدیر است.
          </small>
          {!d.plans.length
            ? "هنوز طرحی برای فروش تعریف نشده است."
            : d.plans.map((p, i) => (
                <p key={i}>
                  {p.name} • {money(p.price)} برای {fa(p.days)} روز •{" "}
                  {fa(p.templates)} قالب • {fa(p.limit)} کالا
                </p>
              ))}
          <label>
            قالب پیش‌نمایش
            <select value={theme} onChange={(e) => T(+e.target.value)}>
              {themes.map((x, i) => (
                <option key={x} value={i}>
                  {x}
                </option>
              ))}
            </select>
          </label>
          <div className="flex">
            <button
              className="outline"
              onClick={() =>
                run("menu", { theme, publish: false }, "پیش‌نویس ذخیره شد")
              }
            >
              ذخیره بدون انتشار
            </button>
            <button
              className="primary"
              onClick={() =>
                run("menu", { theme, publish: true }, "تنظیمات انتشار ثبت شد")
              }
            >
              انتشار منو
            </button>
          </div>
          {menuActive(s) && (
            <>
              <QRCodeSVG value={url} marginSize={3} size={180} />
              <a className="link" href={url} target="_blank" rel="noopener noreferrer">
                {url}
              </a>
              <button className="outline" onClick={() => window.print()}>
                چاپ QR
              </button>
            </>
          )}
        </div>
      </Panel>
      <MenuView shop={{ ...s, theme }} items={items} preview />
    </>
  );
}
function Catalog({ s, items }: { s: Shop; items: Product[] }) {
  const { d, notice, run, busy } = useMarket();
  const [drafts, set] = useState<Partial<Product>[]>([]),
    [text, T] = useState(""),
    [image, I] = useState(""),
    [waiting, W] = useState(false);
  const empty = {
    name: "",
    group: "",
    brand: "",
    sku: "",
    variant: "",
    about: "",
    price: 0,
    stock: 0,
    old: 0,
    rank: 0,
    img: `/cat${Math.min(s.cat, 8)}.webp`,
  };
  const assist = async () => {
    W(true);
    try {
      const { proposals } = await call("assistant", { text, image });
      if (!proposals.length) notice("کالایی تشخیص داده نشد");
      set(
        proposals.map((p: Partial<Product>) => ({
          ...items.find((x) => p.id && x.id === p.id),
          ...p,
        })),
      );
    } catch (e) {
      notice((e as Error).message);
    } finally {
      W(false);
    }
  };
  return (
    <>
      <Panel title="ورود گروهی و دستیار">
        <div className="stack">
          <small>
            {d.ai
              ? "درخواست و مشخصات فهرست برای پردازش به OpenAI ارسال می‌شود."
              : "حالت متنی ساده • اتصال AI تنظیم نشده است. هر خط نام و قیمت به تومان."}
          </small>
          <textarea
            placeholder={"اسپرسو ۸۰۰۰۰\nآمریکانو ۱۰۰۰۰۰"}
            value={text}
            onChange={(e) => T(e.target.value)}
          />
          {d.ai && <ImageInput change={I} />}
          <button
            className="outline"
            disabled={waiting || (!text && !image)}
            onClick={assist}
          >
            {waiting ? "در حال بررسی…" : "استخراج و پیش‌نمایش"}
          </button>
        </div>
      </Panel>
      <button className="primary" onClick={() => set([...drafts, {}])}>
        + افزودن {s.cat === 8 ? "خدمت" : "کالا یا آیتم منو"}
      </button>
      {!!drafts.length && (
        <form
          onSubmit={async (e) => {
            e.preventDefault();
            if (
              await run(
                "products",
                { items: drafts.map((x) => ({ ...empty, ...x })) },
                "ذخیره شد",
              )
            )
              set([]);
          }}
        >
          <p>
            هر رنگ، اندازه یا گزینه را جدا ثبت کنید. موجودی صفر به معنای ناموجود
            است.
          </p>
          {drafts.map((draft, i) => {
            const p = { ...empty, ...draft };
            const update = (field: string, value: string | number) =>
              set(
                drafts.map((x, j) => (j === i ? { ...x, [field]: value } : x)),
              );
            return (
              <section className="panel fields" key={i}>
                {(
                  [
                    "name",
                    "group",
                    "price",
                    "old",
                    "stock",
                    "brand",
                    "variant",
                    "sku",
                    "rank",
                    "about",
                  ] as const
                ).map((k) => (
                  <label key={k}>
                    {
                      {
                        name: "نام",
                        group: "گروه",
                        price: "قیمت نهایی (تومان)",
                        old: "قیمت قبل از تخفیف یا صفر",
                        stock: "موجودی",
                        brand: "برند",
                        variant:
                          [
                            "اندازه و گزینه",
                            "وزن و واحد",
                            "اندازه و گزینه",
                            "وزن و واحد",
                            "سایز و رنگ",
                            "مدل و رنگ",
                          ][s.cat] || "مدل / مشخصات",
                        sku: "کد داخلی",
                        rank: "ترتیب نمایش",
                        about: "توضیحات و ویژگی‌ها",
                      }[k]
                    }
                    <input
                      value={p[k]}
                      required={k === "name" || k === "price"}
                      min={k === "price" ? 1 : 0}
                      type={typeof p[k] === "number" ? "number" : "text"}
                      onChange={(e) =>
                        update(
                          k,
                          typeof p[k] === "number"
                            ? +e.target.value
                            : e.target.value,
                        )
                      }
                    />
                  </label>
                ))}
                <label>
                  تصویر مجاز شما
                  <ImageInput change={(v) => update("img", v)} />
                </label>
                <img className="thumb" src={p.img} alt="پیش نمایش" />
                <button
                  type="button"
                  onClick={() => set(drafts.filter((_, j) => i !== j))}
                >
                  حذف از پیش‌نویس
                </button>
              </section>
            );
          })}
          <button disabled={busy} className="primary">
            تأیید و ذخیره تغییرات
          </button>
        </form>
      )}
      <Panel title="فهرست کالاها">
        {!items.length && "اولین مورد را اضافه کنید."}
        {items.map((p) => (
          <div className="line" key={p.id}>
            <img className="thumb" src={p.img} alt="" />
            {p.name} {p.variant} • {money(p.price)} • موجودی {fa(p.stock)}
            <button
              className="link"
              onClick={() => {
                set([p]);
                scrollTo(0, 280);
              }}
            >
              ویرایش
            </button>
          </div>
        ))}
      </Panel>
    </>
  );
}
export function Merchant() {
  const { d, run, busy } = useMarket();
  const s = d.shops.find((x) => x.id === d.mine);
  const [tab, T] = useState(s ? 0 : 1),
    [profile, F] = useState(
      s || {
        name: "",
        cat: 0,
        about: "",
        address: "",
        phone: "",
        hours: "",
        fee: null as number | null,
        rewards: false,
        online: false,
        lat: undefined as number | undefined,
        lng: undefined as number | undefined,
      },
    );
  const items = d.items.filter((x) => x.shop === s?.id),
    confirmed = d.orders.filter((x) => x.shop === s?.id && x.status === 6);
  return (
    <>
      {s && (
        <>
          <div className="row">
            <h3>{s.name}</h3>
            <span className="tag">
              {s.active ? "تأییدشده" : "در انتظار تأیید مدیر"}
            </span>
          </div>
          <div className="filters">
            {[
              "گزارش",
              "مشخصات",
              "کالا و دستیار",
              "سفارش‌ها",
              "منوی دیجیتال",
              "دیدگاه‌ها",
            ].map((v, i) => (
              <button
                className={tab === i ? "primary" : "outline"}
                key={v}
                onClick={() => T(i)}
              >
                {v}
              </button>
            ))}
          </div>
        </>
      )}
      {tab === 1 && (
        <Panel title="مشخصات کسب‌وکار">
          <form
            className="stack"
            onSubmit={async (e) => {
              e.preventDefault();
              if (await run("profile", profile, "اطلاعات ذخیره شد")) T(0);
            }}
          >
            <div className="fields">
              {(["name", "address", "phone", "hours", "about"] as const).map(
                (k) => (
                  <label key={k}>
                    {
                      {
                        name: "نام فروشگاه",
                        address: "نشانی دقیق",
                        phone: "تلفن با صفر (۱۱ رقم انگلیسی)",
                        hours: "ساعت کار",
                        about: "توضیحات و قوانین",
                      }[k]
                    }
                    <input
                      required={!["hours", "about"].includes(k)}
                      value={profile[k]}
                      onChange={(e) => F({ ...profile, [k]: e.target.value })}
                    />
                  </label>
                ),
              )}
              <label>
                دسته
                <select
                  value={profile.cat}
                  onChange={(e) => F({ ...profile, cat: +e.target.value })}
                >
                  {cats.map((c, i) => (
                    <option value={i} key={c}>
                      {c}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                هزینه ارسال به تومان (خالی = بدون ارسال)
                <input
                  type="number"
                  min={0}
                  value={profile.fee ?? ""}
                  onChange={(e) =>
                    F({
                      ...profile,
                      fee: e.target.value === "" ? null : +e.target.value,
                    })
                  }
                />
              </label>
            </div>
            <label>
              <input
                type="checkbox"
                checked={profile.online}
                onChange={(e) => F({ ...profile, online: e.target.checked })}
              />{" "}
              سفارش آنلاین با پرداخت هنگام تحویل
            </label>
            <label>
              <input
                type="checkbox"
                checked={profile.rewards}
                onChange={(e) => F({ ...profile, rewards: e.target.checked })}
              />{" "}
              تأمین تخفیف سکه از طرف فروشگاه (تا {fa(d.rules.percent)}٪)
            </label>
            محل دقیق فروشگاه را روی نقشه انتخاب کنید
            <MapView
              shops={[]}
              center={profile.lat != null ? [profile.lat, profile.lng!] : null}
              pick={([lat, lng]) => F({ ...profile, lat, lng })}
            />
            <small>انتشار و تغییر اطلاعات هویتی نیاز به تأیید مدیر دارد.</small>
            <button className="primary" disabled={busy}>
              ثبت اطلاعات
            </button>
          </form>
        </Panel>
      )}
      {s && tab === 0 && (
        <Panel title="عملکرد فروشگاه">
          <div className="stack">
            <p>تعداد خرید تأییدشده: {fa(confirmed.length)}</p>
            <p>
              فروش تأییدشده بدون ارسال:{" "}
              {money(confirmed.reduce((a, o) => a + o.total - o.fee, 0))}
            </p>
            <p>
              تخفیف سکه تأمین‌شده:{" "}
              {money(confirmed.reduce((a, o) => a + o.discount, 0))}
            </p>
            <p>
              ناموجود: {fa(items.filter((x) => !x.stock).length)} از{" "}
              {fa(items.length)}
            </p>
            <button className="primary" onClick={() => T(2)}>
              مدیریت کالا و قیمت
            </button>
          </div>
        </Panel>
      )}
      {s && tab === 2 && <Catalog s={s} items={items} />}
      {s && tab === 3 && <Orders mode="merchant" />}
      {s && tab === 4 && <Builder shop={s} items={items} />}
      {s && tab === 5 && <Feedback shop={s} manage />}
    </>
  );
}

"use client";
import { useState, useEffect, useRef, type ReactNode } from "react";
import "@fontsource-variable/nunito";
import Image from "next/image";
import {
  MapPin,
  ChevronDown,
  Search,
  UserRound,
  ShoppingBag,
  House,
  LayoutGrid,
  Store,
  BadgePercent,
  Map as MapIcon,
  Gamepad2,
  ChevronLeft,
  ChevronRight,
  ArrowLeft,
  Heart,
  Plus,
  Minus,
  X,
  SlidersHorizontal,
  LocateFixed,
  ArrowRight,
  Scale,
  Trash2,
  ShoppingCart,
  ArrowUpLeft,
  Trophy,
  QrCode,
  Sparkles,
  Download,
} from "lucide-react";
import {
  cats,
  goods,
  samples,
  date,
  money,
  fa,
  norm,
  discountFor,
  menuActive,
  identical,
  unitCost,
  type Product,
  type Shop,
  type Line,
} from "@/lib/market";
import {
  Context,
  call,
  empty,
  distance,
  Blank,
  maps,
  type Point,
  type Data,
} from "./shared";
import MapView from "./Map";
import { Operations, Addresses, Orders, Rewards, Feedback } from "./operations";
import { Merchant, MenuView } from "./merchant";
import { withBase } from "@/lib/base-path";
const featured = ["p301", "p206", "p101", "p409", "p307"];
const slides = [
  [
    "همه‌ی جَم،",
    "توی جیبته!",
    "از غذا و خرید روزانه تا خدمات، همه در جم‌ لایف",
    "شروع خرید",
    "browse",
  ],
  [
    "یک کالا،",
    "چند قیمت!",
    "قیمت یک محصول را بین فروشگاه‌های جم مقایسه کن",
    "مقایسه قیمت",
    "compare",
  ],
  [
    "بگرد و",
    "کشف کن!",
    "فروشگاه‌های محلی جم را روی نقشه پیدا کن",
    "مشاهده نقشه",
    "map",
  ],
];
const links = [
  ["home", "خانه", House],
  ["cats", "دسته‌بندی‌ها", LayoutGrid],
  ["shops", "فروشگاه‌ها", Store],
  ["offers", "تخفیف‌ها", BadgePercent],
  ["map", "نقشه", MapIcon],
  ["rewards", "بازی و جایزه", Gamepad2],
] as const;
const titles: Record<string, string> = {
  browse: "بازار جم",
  shops: "فروشگاه‌ها",
  offers: "تخفیف‌های ویژه",
  compare: "مقایسه قیمت",
  map: "نقشه فروشگاه‌ها",
  saved: "علاقه‌مندی‌ها",
  orders: "سفارش‌های من",
  merchant: "پنل کسب‌وکار",
  rewards: "بازی و جایزه",
  ops: "عملیات",
  account: "حساب کاربری",
  cart: "سبد خرید",
  menu: "منوی دیجیتال",
  alerts: "اعلان‌ها",
};
const defaults = {
  cat: -1,
  max: "",
  stock: false,
  delivery: false,
  sort: "",
  radius: "",
  rating: "",
};
function Logo() {
  return (
    <span dir="rtl" className="logo">
      <svg viewBox="0 0 44 48" width="39" fill="none" aria-hidden>
        <path
          d="M13 16V11a9 9 0 0 1 18 0v5"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path
          fill="currentColor"
          d="M4 16Q4 11 10 11H34Q40 11 40 16L43 38Q44 46 35 46H9Q0 46 1 38Z"
        />
        <path
          d="M13 26q8 13 18 0"
          stroke="white"
          strokeWidth="3.7"
          strokeLinecap="round"
        />
      </svg>
      <span>
        جم <b>لایف</b>
      </span>
    </span>
  );
}
function Dialog({
  close,
  children,
  toast,
}: {
  close: () => void;
  children: ReactNode;
  toast: string;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    ref.current?.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      onCancel={close}
      onClick={(e) => {
        if (e.target === ref.current) close();
      }}
    >
      <section>
        <button aria-label="بستن" className="close" onClick={close}>
          <X />
        </button>
        {children}
        {toast && (
          <div role="status" className="toast">
            {toast}
          </div>
        )}
      </section>
    </dialog>
  );
}
export default function Page() {
  const [d, set] = useState<Data>(empty),
    [page, P] = useState("home"),
    [panel, M] = useState(""),
    [toast, T] = useState(""),
    [q, Q] = useState(""),
    [filter, F] = useState(defaults),
    [compareSort, setCompareSort] = useState<"coverage" | "spread">("coverage"),
    [slide, S] = useState(0),
    [saved, V] = useState<string[]>([]),
    [recent, R] = useState<string[]>([]),
    [cart, C] = useState<Line[]>([]),
    [position, L] = useState<Point | null>(null),
    [pId, pick] = useState(""),
    [shopId, select] = useState(""),
    [busy, B] = useState(false),
    [register, A] = useState(false),
    [next, N] = useState(""),
    [address, D] = useState(""),
    [note, O] = useState(""),
    [redeem, U] = useState(false),
    [ready, loaded] = useState(false),
    [failed, fail] = useState(false);
  const timer = useRef(0),
    key = useRef(""),
    pending = useRef(false),
    rail = useRef<HTMLDivElement>(null);
  const notice = (v: string) => {
    T(v);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => T(""), 3300);
  };
  const refresh = async () => {
    try {
      set(await call("read"));
      fail(false);
      loaded(true);
    } catch {
      fail(true);
    }
  };
  useEffect(() => {
    void refresh();
    const params = new URLSearchParams(location.search);
    const id = params.get("menu") || params.get("store");
    if (id) {
      select(id);
      P(params.has("menu") ? "menu" : "store");
    }
    try {
      V(JSON.parse(localStorage.saved || "[]"));
      R(JSON.parse(localStorage.getItem("recent") || "[]"));
      C(JSON.parse(sessionStorage.getItem("cart") || "[]"));
      key.current = sessionStorage.getItem("cartKey") || crypto.randomUUID();
    } catch {}
  }, []);
  useEffect(() => {
    if (["orders", "ops", "merchant", "alerts"].includes(page)) {
      const t = setInterval(() => {
        if (!pending.current && !document.hidden) void refresh();
      }, 15000);
      return () => clearInterval(t);
    }
  }, [page]);
  const run = async (a: string, b: object = {}, msg = "") => {
    if (pending.current) return false;
    B(true);
    pending.current = true;
    try {
      await call(a, b);
      await refresh();
      if (msg) notice(msg);
      return true;
    } catch (e) {
      notice(e instanceof Error ? e.message : "خطای اتصال");
      return false;
    } finally {
      pending.current = false;
      B(false);
    }
  };
  const modal = (v: string) => {
    M(v);
    T("");
  };
  function go(v: string) {
    if (v === "cats") {
      modal("cats");
      return;
    }
    if (["orders", "account", "alerts"].includes(v) && !d.user) {
      N(v);
      modal("auth");
      return;
    }
    if (v === "merchant" && !d.user) {
      N(v);
      A(true);
      modal("auth");
      return;
    }
    if (location.search && v !== "menu")
      history.replaceState(null, "", location.pathname);
    modal("");
    F(defaults);
    Q("");
    P(v);
    window.scrollTo(0, 0);
  }
  function remember(id: string) {
    const ids = [id, ...recent.filter((x) => x !== id)].slice(0, 12);
    R(ids);
    localStorage.setItem("recent", JSON.stringify(ids));
  }
  const product = (p: Product) => {
      pick(p.id);
      remember(p.id);
      modal("product");
    },
    store = (s: Shop) => {
      select(s.id);
      remember(s.id);
      go("store");
    };
  const shops = [...d.shops.filter((s) => s.active), ...samples],
    items = [
      ...d.items.filter((p) => d.shops.some((s) => s.id === p.shop)),
      ...goods,
    ];
  const find = (id: string) => shops.find((s) => s.id === id)!;
  const shop = find(shopId),
    current = items.find((p) => p.id === pId),
    seller = find(cart[0]?.shop);
  const rating = (id: string) => {
    const r = d.reviews.filter((x) => x.shop === id && !x.hidden);
    return r.length ? r.reduce((a, x) => a + x.stars, 0) / r.length : 0;
  };
  function favorite(id: string) {
    const liked = saved.includes(id);
    return (
      <button
        aria-label={liked ? "حذف از علاقه‌مندی" : "ذخیره"}
        className={"fav " + (liked ? "liked" : "")}
        onClick={() => {
          const ids = liked ? saved.filter((x) => x !== id) : [...saved, id];
          V(ids);
          localStorage.saved = JSON.stringify(ids);
        }}
      >
        <Heart size={19} fill={liked ? "currentColor" : "none"} />
      </button>
    );
  }
  function change(rows: Line[]) {
    C(rows);
    key.current = crypto.randomUUID();
    try {
      sessionStorage.setItem("cartKey", key.current);
      sessionStorage.setItem("cart", JSON.stringify(rows));
    } catch {
      notice("سبد تنها در همین صفحه نگهداری می‌شود");
    }
    U(false);
    if (rows[0]?.shop !== cart[0]?.shop) D("");
  }
  function control(p: Product, full = false) {
    const line = cart.find((l) => l.id === p.id);
    if (!p.stock || !find(p.shop)?.online)
      return <small>{!p.stock ? "ناموجود" : "فقط حضوری"}</small>;
    const add = () => {
      if (line) {
        if (line.qty >= Math.min(p.stock, 99)) return notice("بیشتر از موجودی");
        change(cart.map((l) => (l.id === p.id ? { ...l, qty: l.qty + 1 } : l)));
      } else {
        if (
          cart.length &&
          cart[0].shop !== p.shop &&
          !confirm("برای خرید از فروشگاه دیگر، سبد فعلی پاک شود؟")
        )
          return;
        change([...(cart[0]?.shop === p.shop ? cart : []), { ...p, qty: 1 }]);
        notice("به سبد خرید اضافه شد");
      }
    };
    return line ? (
      <div className="qty">
        <button aria-label="افزایش" onClick={add}>
          <Plus />
        </button>
        {fa(line.qty)}
        <button
          aria-label="کاهش"
          onClick={() =>
            change(
              cart
                .map((l) => (l.id === p.id ? { ...l, qty: l.qty - 1 } : l))
                .filter((l) => l.qty),
            )
          }
        >
          {line.qty === 1 ? <Trash2 /> : <Minus />}
        </button>
      </div>
    ) : (
      <button
        className={full ? "primary" : "add"}
        aria-label="افزودن به سبد"
        onClick={add}
      >
        <Plus />
        {full && "افزودن به سبد"}
      </button>
    );
  }
  const categoryTints = [
    "#fff1e5", "#e6f7ed", "#f7eee6", "#fff0f1", "#f2edff",
    "#eaf3ff", "#fcecf5", "#fff5dc", "#ebf6f7", "#f1f3f5",
  ];
  const produce = (p:Product) => /میوه|سبزی|سیب درختی/.test(p.group + p.name);
  const categories = (
    <div className="categories" aria-label="دسته‌بندی کالاها">
      {cats.map((category, index) => {
        const count = items.filter((item) => find(item.shop).cat === index || (index === 3 && produce(item))).length;
        return (
          <button
            key={category}
            className="category-card"
            onClick={() => {
              go("browse");
              F({ ...defaults, cat: index });
            }}
          >
            <span className="category-icon" style={{ background: categoryTints[index] }}>
              {index === 9 ? (
                <LayoutGrid size={24} aria-hidden="true" />
              ) : (
                <img alt="" src={withBase(`/cat${index}.webp`)} loading="lazy" />
              )}
            </span>
            <span className="category-copy">
              <strong>{category}</strong>
              <small>{count ? `${fa(count)} کالا` : "در حال گسترش"}</small>
            </span>
            <ChevronLeft className="category-arrow" size={17} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
  const price = (p: Product) => (
    <div className="price">
      {p.old > 0 && <del>{fa(p.old)}</del>}
      <strong>
        {fa(p.price)} <small>تومان</small>
      </strong>
    </div>
  );
  function card(p: Product) {
    const s = find(p.shop);
    return (
      <article className="card" key={p.id}>
        <button
          onClick={() => product(p)}
          className="photo"
          aria-label={`تصویر ${p.name}`}
        >
          <img src={p.img} alt={p.name} loading="lazy" />
          {p.old > 0 && (
            <b className="discount">
              {fa(Math.floor(100 - (p.price * 100) / p.old))}٪
            </b>
          )}
        </button>
        {favorite(p.id)}
        <div className="body">
          <button className="name" onClick={() => product(p)}>
            {p.name}
          </button>
          <button className="sub" onClick={() => store(s)}>
            <Store size={15} />
            {s.name}
            {s.demo && " • نمونه"}
          </button>
          <div className="row">
            {price(p)}
            {control(p)}
          </div>
        </div>
      </article>
    );
  }
  function shopCard(s: Shop) {
    const p = items.find((p) => p.shop === s.id),
      km = distance(position, s);
    return (
      <article key={s.id} className="card">
        <button
          className="photo"
          onClick={() => store(s)}
          aria-label={`تصویر ${s.name}`}
        >
          <img alt={s.name} src={p?.img || withBase(`/cat${Math.min(s.cat, 8)}.webp`)} />
        </button>
        {favorite(s.id)}
        <div className="body">
          <button className="name" onClick={() => store(s)}>
            {s.name}
          </button>
          <small>
            {cats[s.cat]} {s.demo ? "• نمونه" : ""}{" "}
            {Number.isFinite(km) && ` • ${fa(+km.toFixed(1))} کیلومتر`}
          </small>
          {rating(s.id) > 0 && <span> ★ {fa(rating(s.id))}</span>}
        </div>
      </article>
    );
  }
  function heading(text: string, v: string, icon?: ReactNode) {
    return (
      <div className="heading">
        <h2>
          {icon}
          {text}
        </h2>
        <div className="flex">
          <button className="link" onClick={() => go(v)}>
            مشاهده همه <ChevronLeft size={17} />
          </button>
          {v === "offers" && (
            <div className="arrows">
              {[1, -1].map((dir) => (
                <button
                  key={dir}
                  aria-label={dir === 1 ? "قبلی" : "بعدی"}
                  onClick={() =>
                    rail.current?.scrollBy({
                      left: dir * rail.current.clientWidth * 0.8,
                      behavior: "smooth",
                    })
                  }
                >
                  {dir === 1 ? <ChevronRight /> : <ChevronLeft />}
                </button>
              ))}
            </div>
          )}
        </div>
      </div>
    );
  }
  const allowed = (s: Shop) =>
    (filter.cat === -1 || filter.cat === s.cat) &&
    (!filter.delivery || s.fee !== null) &&
    (!filter.radius || distance(position, s) <= +filter.radius) &&
    rating(s.id) >= +filter.rating;
  const match = (s: Shop, p?: Product) =>
    q
      .trim()
      .split(/\s+/)
      .every((w) =>
        norm(
          [
            s.name,
            cats[s.cat],
            s.address,
            p?.name,
            p?.variant,
            p?.brand,
            p?.group,
            p?.about,
          ].join(" "),
        ).includes(norm(w)),
      );
  const results = items
    .filter((p) => {
      const s = find(p.shop);
      return (
        (allowed(s) || (filter.cat === 3 && produce(p) && allowed({...s,cat:3}))) &&
        match(s, p) &&
        (!filter.stock || p.stock > 0) &&
        (!filter.max || p.price <= +filter.max) &&
        (page !== "offers" || !!p.old) &&
        (page !== "saved" || saved.includes(p.id))
      );
    })
    .sort((a, b) =>
      filter.sort === "cheap"
        ? a.price - b.price
        : filter.sort === "exp"
          ? b.price - a.price
          : filter.sort === "near"
            ? distance(position, find(a.shop)) -
              distance(position, find(b.shop))
            : 0,
    );
  const comparisonGroups = results
    .filter(
      (product, index) =>
        !results.slice(0, index).some(
          (earlier) =>
            identical(product, earlier) &&
            find(product.shop).demo === find(earlier.shop).demo,
        ),
    )
    .map((product) => {
      const offers = items
        .filter(
          (offer) =>
            identical(product, offer) &&
            find(offer.shop).demo === find(product.shop).demo,
        )
        .sort((a, b) => a.price - b.price);
      return { product, offers };
    })
    .sort((a, b) => {
      if (compareSort === "spread") {
        const spreadA = (a.offers.at(-1)?.price ?? 0) - (a.offers[0]?.price ?? 0);
        const spreadB = (b.offers.at(-1)?.price ?? 0) - (b.offers[0]?.price ?? 0);
        return spreadB - spreadA || b.offers.length - a.offers.length;
      }
      return b.offers.length - a.offers.length;
    });
  const comparisonOfferCount = comparisonGroups.reduce(
    (total, group) => total + group.offers.length,
    0,
  );
  const places = shops
    .filter(
      (s) =>
        allowed(s) &&
        ((match(s) && !filter.stock && !filter.max) ||
          results.some((p) => p.shop === s.id)) &&
        (page !== "saved" || saved.includes(s.id)),
    )
    .sort((a, b) =>
      filter.sort === "rating"
        ? rating(b.id) - rating(a.id)
        : distance(position, a) - distance(position, b),
    );
  const recommendations = shops
    .filter((s) => items.some((p) => p.shop === s.id && p.stock))
    .sort(
      (a, b) =>
        Number(saved.includes(b.id)) - Number(saved.includes(a.id)) ||
        rating(b.id) - rating(a.id) ||
        distance(position, a) - distance(position, b),
    );
  const filters = (
    <div className="filters">
      <select
        aria-label="دسته‌بندی"
        value={filter.cat}
        onChange={(e) => F({ ...filter, cat: +e.target.value })}
      >
        <option value={-1}>همه دسته‌ها</option>
        {cats.map((c, i) => (
          <option value={i} key={c}>
            {c}
          </option>
        ))}
      </select>
      <select
        aria-label="مرتب‌سازی"
        value={filter.sort}
        onChange={(e) => F({ ...filter, sort: e.target.value })}
      >
        <option value="">مرتب‌سازی</option>
        {page === "shops" ? (
          <option value="rating">بالاترین امتیاز</option>
        ) : (
          <>
            <option value="cheap">ارزان‌تر</option>
            <option value="exp">گران‌تر</option>
          </>
        )}
        {position && <option value="near">نزدیک‌تر</option>}
      </select>
      <button className="outline" onClick={() => modal("filters")}>
        <SlidersHorizontal />
        فیلترها
      </button>
      <button
        className="link"
        onClick={() => {
          F(defaults);
          Q("");
        }}
      >
        پاک کردن
      </button>
    </div>
  );
  const sum = cart.reduce((a, l) => a + l.price * l.qty, 0),
    fee = address ? seller?.fee || 0 : 0,
    canUse = seller?.rewards && d.unlocks.includes(seller.id) && d.balance > 0,
    discount = redeem && canUse ? discountFor(sum, d.balance, d.rules) : 0;
  const checkout = async () => {
    if (!d.user) {
      N("cart");
      modal("auth");
      return;
    }
    if (
      await run("checkout", {
        key: key.current,
        lines: cart.map(({ id, price, qty, updated }) => ({
          id,
          price,
          qty,
          updated,
        })),
        fee,
        discount,
        redeem: !!discount,
        address,
        note,
      })
    ) {
      change([]);
      O("");
      go("orders");
    }
  };
  const compare = (p: Product) => {
    const list = items
      .filter((x) => identical(p, x) && find(x.shop).demo === find(p.shop).demo)
      .sort((a, b) => a.price - b.price);
    const lowest = list[0]?.price;
    const highest = list[list.length - 1]?.price;
    const bestSeller = list[0] ? find(list[0].shop) : undefined;
    const spread = (highest ?? 0) - (lowest ?? 0);
    return (
      <section key={p.id} className="price-compare" aria-labelledby={`price-compare-title-${p.id}`}>
        <header className="price-compare-head">
          <div className="price-compare-product">
            <Image className="price-compare-image" src={p.img} alt="" width={68} height={68} unoptimized />
            <div className="price-compare-heading">
              <span className="price-compare-eyebrow"><Scale size={15} aria-hidden="true" /> مقایسهٔ شفاف قیمت</span>
              <h3 id={`price-compare-title-${p.id}`}>{p.name}</h3>
              <p>قیمت همین محصول را در فروشگاه‌های مختلف جم کنار هم ببینید.</p>
            </div>
          </div>
          <span className="price-compare-count"><Store size={16} aria-hidden="true" /> {fa(list.length)} فروشگاه</span>
        </header>
        <div className="price-compare-details" aria-label="مشخصات محصول">
          {p.brand && <span>{p.brand}</span>}
          {p.variant && <span>{p.variant}</span>}
          <span>تطابق بر اساس نام، برند و مشخصات</span>
          {find(p.shop).demo && <span className="price-compare-demo">دادهٔ نمایشی</span>}
        </div>
        <div className="price-compare-summary" aria-label="خلاصهٔ مقایسه">
          <div className="price-compare-stat price-compare-stat-best">
            <span>کمترین قیمت ثبت‌شده</span>
            <strong><bdi>{fa(lowest ?? 0)}</bdi><small>تومان</small></strong>
            <small>{bestSeller?.name ?? "فروشنده‌ای ثبت نشده"}</small>
          </div>
          <div className="price-compare-stat">
            <span>اختلاف کمترین تا بیشترین</span>
            <strong>{list.length > 1 ? <><bdi>{fa(spread)}</bdi><small>تومان</small></> : "—"}</strong>
            <small>{list.length > 1 ? "بین قیمت‌های ثبت‌شده" : "برای مقایسه، فروشندهٔ دیگری لازم است"}</small>
          </div>
          <div className="price-compare-stat">
            <span>فروشگاه‌های مقایسه‌شده</span>
            <strong>{fa(list.length)}</strong>
            <small>با مشخصات یکسان</small>
          </div>
        </div>
        <div className="price-compare-list-head" aria-hidden="true">
          <span>فروشگاه و موقعیت</span><span>قیمت و جزئیات</span><span>اقدام</span>
        </div>
        <div className="price-compare-list">
          {list.map((x, index) => {
            const seller = find(x.shop);
            const isLowest = x.price === lowest;
            const difference = x.price - (lowest ?? x.price);
            return (
              <article key={x.id} className={`price-compare-row${isLowest ? " is-lowest" : ""}`}>
                <div className="price-compare-rank" aria-hidden="true">{fa(index + 1)}</div>
                <div className="price-compare-seller">
                  <button className="price-compare-store" onClick={() => store(seller)}>
                    <Store size={17} aria-hidden="true" /> {seller.name}
                  </button>
                  <span className="price-compare-address"><MapPin size={14} aria-hidden="true" />{seller.address || "شهر جم"}</span>
                  {x.updated && <small>به‌روزرسانی قیمت: {date(x.updated)}</small>}
                </div>
                <div className="price-compare-offer">
                  {isLowest ? (
                    <span className="price-compare-best">ارزان‌ترین قیمت</span>
                  ) : (
                    <span className="price-compare-difference">{fa(difference)} تومان بیشتر</span>
                  )}
                  <button className="price-compare-price" onClick={() => product(x)} aria-label={`جزئیات ${x.name} با قیمت ${fa(x.price)} تومان`}>
                    {price(x)}
                  </button>
                  <small>{unitCost(x)}</small>
                </div>
                <div className="price-compare-action">{control(x, true)}</div>
              </article>
            );
          })}
        </div>
        <p className="price-compare-footnote">قیمت و موجودی ممکن است تغییر کند؛ جزئیات را پیش از خرید بررسی کنید.</p>
      </section>
    );
  };
  const activeSlide = slides[slide];
  const count = cart.reduce((a, l) => a + l.qty, 0);
  return (
    <Context.Provider
      value={{ d, go, modal, run, notice, busy, product, store, position }}
    >
      <header>
        <div className="wrap top">
          <button aria-label="جم لایف" onClick={() => go("home")}>
            <Logo />
          </button>
          <button className="city" onClick={() => modal("location")}>
            <MapPin /> {position ? "موقعیت من" : "شهر جم"}{" "}
            <ChevronDown size={15} />
          </button>
          <label className="search">
            <Search />
            <input
              type="search"
              value={q}
              placeholder="جستجو در محصولات، فروشگاه‌ها و خدمات..."
              onChange={(e) => {
                if (!["browse", "compare", "shops", "offers"].includes(page))
                  go("browse");
                Q(e.target.value);
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter" && page === "home") go("browse");
              }}
            />
          </label>
          <button
            className="login"
            aria-label="حساب کاربری"
            onClick={() => go("account")}
          >
            <UserRound />
            <span>{d.user || "ورود | ثبت‌نام"}</span>
          </button>
          <button className="savedShortcut" aria-label="علاقه‌مندی‌ها" onClick={() => go("saved")}><Heart fill={saved.length ? "#ee4857" : "none"} color={saved.length ? "#ee4857" : "currentColor"}/></button>
          <button
            className="cart"
            aria-label="سبد خرید"
            onClick={() => go("cart")}
          >
            <ShoppingCart />
            {count > 0 && <sup>{fa(count)}</sup>}
          </button>
        </div>
        <nav className="wrap">
          {links.map(([v, text, Icon]) => (
            <button
              key={v}
              onClick={() => go(v)}
              className={page === v ? "active" : ""}
            >
              <Icon />
              {text}
            </button>
          ))}
          <button className="merchant" onClick={() => go("merchant")}>
            <Store />
            {d.mine ? "پنل فروشگاه" : "ثبت کسب‌وکار"}
            <ArrowUpLeft size={17} />
          </button>
        </nav>
      </header>
      <main className="wrap" id="app" tabIndex={-1}>
        {failed && (
          <button className="warning" onClick={refresh}>
            ارتباط برقرار نشد • تلاش دوباره
          </button>
        )}
        {page === "home" ? (
          <>
            <section className="hero" aria-label="پیشنهادهای جم لایف">
              <img
                className="scene"
                src={[withBase("/express.webp"), withBase("/media/jam-life-market.webp"), withBase("/media/jam-life-hero.webp")][slide]} fetchPriority="high"
                alt=""
              />
              <div className="copy" aria-live="polite">
                <span className="localTag"><MapPin size={16}/> بازار محلی شهر جم</span>
                <h1>
                  {activeSlide[0]} <em>{activeSlide[1]}</em>
                </h1>
                <p>{activeSlide[2]}</p>
                <button className="primary" onClick={() => go(activeSlide[4])}>
                  {activeSlide[3]}
                  <ArrowLeft size={20} />
                </button>
              </div>
              <div className="slideControls">
                <button aria-label="اسلاید بعدی" onClick={() => S((slide+1)%slides.length)}><ChevronLeft size={18}/></button>
                <button aria-label="اسلاید قبلی" onClick={() => S((slide+slides.length-1)%slides.length)}><ChevronRight size={18}/></button>
              </div>
              <div className="dots">
                {slides.map((s, i) => (
                  <button
                    key={i}
                    aria-label={s[0]}
                    className={slide === i ? "selected" : ""}
                    onClick={() => S(i)}
                  />
                ))}
              </div>
            </section>
            <section className="quickLinks" aria-label="دسته‌بندی‌ها">
              {cats.map((name, i) => (
                <button
                  key={name}
                  type="button"
                  className={i === 9 ? "ql-all" : undefined}
                  onClick={() => {
                    if (i === 9) {
                      go("cats");
                      return;
                    }
                    go("browse");
                    F({ ...defaults, cat: i });
                  }}
                >
                  <span
                    className="ql-tile"
                    style={i === 9 ? undefined : { backgroundColor: categoryTints[i] }}
                  >
                    {i === 9 ? (
                      <LayoutGrid aria-hidden="true" />
                    ) : (
                      <img src={withBase(`/cats/c${i}.webp`)} alt="" loading="lazy" decoding="async" width={176} height={176} />
                    )}
                  </span>
                  <b className="ql-name">{i === 9 ? "همه دسته‌ها" : name}</b>
                </button>
              ))}
            </section>
            {heading(
              "تخفیف‌های ویژه",
              "offers",
              <BadgePercent className="saleIcon" />,
            )}
            <div className="rail" ref={rail}>
              {items.filter((p) => p.old && p.stock).sort((a,b) => (featured.indexOf(a.id)+1 || 100) - (featured.indexOf(b.id)+1 || 100)).map(card)}
            </div>
            {heading("فروشگاه‌های جم", "shops", <Store />)}
            <div className="grid">
              {recommendations.slice(0, 5).map(shopCard)}
            </div>
            <button className="panel row wide" onClick={() => go("compare")}>
              <h2>
                <Scale />
                مقایسه قیمت در جم
              </h2>
              <ArrowLeft />
            </button>
            {recent.length > 0 && (
              <>
                <h2>بازدیدهای اخیر</h2>
                <div className="grid">
                  {recent.map((id) => {
                    const p = items.find((x) => x.id === id);
                    return p ? card(p) : find(id) ? shopCard(find(id)) : null;
                  })}
                </div>
              </>
            )}
          </>
        ) : (
          <>
            <div className="heading">
              <h2>
                <button aria-label="بازگشت به خانه" onClick={() => go("home")}>
                  <ArrowRight />
                </button>
                {page === "store" ? shop?.name : titles[page]}
              </h2>
              {page === "browse" && (
                <button
                  className="link"
                  onClick={() => {
                    P("compare");
                  }}
                >
                  <Scale />
                  مقایسه قیمت
                </button>
              )}
            </div>
            {["shops", "offers", "browse", "saved", "compare", "map"].includes(
              page,
            ) && (
              <>
                {filters}
                {page === "map" && (
                  <>
                    <MapView shops={places} center={position} pick={L} />
                    <p>
                      برای تغییر مرکز جستجو روی نقشه بزنید. فقط مختصات ثبت‌شده
                      نمایش داده می‌شود.
                    </p>
                    <button className="link" onClick={() => modal("location")}>
                      <LocateFixed /> انتخاب موقعیت
                    </button>
                  </>
                )}
                {page === "compare" ? (
                  <>
                    <section className="compare-page-overview" aria-label="راهنمای مقایسه قیمت">
                      <div className="compare-page-intro">
                        <span className="compare-page-kicker">خرید آگاهانه، انتخاب مطمئن</span>
                        <h2>قیمت‌ها را کنار هم ببین؛ بهتر انتخاب کن</h2>
                        <p>فقط کالاهای هم‌نام و هم‌مشخصات با هم مقایسه می‌شوند؛ پیشنهادها از ارزان‌ترین شروع شده‌اند.</p>
                      </div>
                      <div className="compare-page-totals" aria-live="polite">
                        <div><strong>{fa(comparisonGroups.length)}</strong><span>کالای قابل مقایسه</span></div>
                        <div><strong>{fa(comparisonOfferCount)}</strong><span>قیمت از فروشگاه‌ها</span></div>
                      </div>
                    </section>
                    <div className="compare-page-toolbar">
                      <span>ترتیب نمایش کالاها</span>
                      <div role="group" aria-label="مرتب‌سازی کالاهای قابل مقایسه">
                        <button className={compareSort === "coverage" ? "selected" : ""} aria-pressed={compareSort === "coverage"} onClick={() => setCompareSort("coverage")}>
                          فروشگاه‌های بیشتر
                        </button>
                        <button className={compareSort === "spread" ? "selected" : ""} aria-pressed={compareSort === "spread"} onClick={() => setCompareSort("spread")}>
                          اختلاف قیمت بیشتر
                        </button>
                      </div>
                    </div>
                    {comparisonGroups.length ? (
                      comparisonGroups.map(({ product }) => compare(product))
                    ) : (
                      <div className="compare-page-empty">
                        <span><Scale size={23} aria-hidden="true" /></span>
                        <h3>هنوز نتیجه‌ای برای مقایسه نداریم</h3>
                        <p>عبارت جستجو یا فیلترها را تغییر بده تا کالاهای هم‌مشخصات را پیدا کنیم.</p>
                        <button className="outline" onClick={() => { F(defaults); Q(""); }}>پاک کردن جستجو و فیلترها</button>
                      </div>
                    )}
                  </>
                ) : (
                  <>
                    {!["shops", "map"].includes(page) && (
                      <div className="grid">{results.map(card)}</div>
                    )}
                    {page !== "offers" &&
                      (page !== "browse" || q || filter.cat !== -1) &&
                      places.length > 0 && (
                        <>
                          <h3>فروشگاه‌ها</h3>
                          <div className="grid">{places.map(shopCard)}</div>
                        </>
                      )}
                    {(!results.length || page === "shops" || page === "map") &&
                      !(page !== "offers" && places.length) && (
                        <Blank>چیزی برای نمایش نیست</Blank>
                      )}
                  </>
                )}
              </>
            )}
            {["store", "menu"].includes(page) &&
              (!shop ? (
                <Blank>
                  {ready ? "فروشگاه در دسترس نیست" : "در حال دریافت…"}
                </Blank>
              ) : page === "menu" ? (
                menuActive(shop) ? (
                  <MenuView
                    shop={shop}
                    items={items.filter((x) => x.shop === shop.id)}
                  />
                ) : (
                  <Blank>این منو در حال حاضر منتشر نیست</Blank>
                )
              ) : (
                <>
                  <section className="panel stack">
                    <div className="row">
                      <h3>
                        {cats[shop.cat]} {shop.demo ? " • نمونه" : ""}
                      </h3>
                      {favorite(shop.id)}
                    </div>
                    {shop.about}
                    <p>
                      <MapPin size={16} /> {shop.address} • {shop.hours}{" "}
                      {shop.online ? " • تحویل حضوری" : " • خرید حضوری"}{" "}
                      {shop.fee !== null && " • ارسال " + money(shop.fee)}
                    </p>
                    <div className="flex">
                      {!shop.demo && (
                        <>
                          <a
                            className="outline"
                            href={maps(shop)}
                            target="_blank" rel="noopener noreferrer"
                          >
                            مسیریابی
                          </a>
                          <a className="outline" href={"tel:" + shop.phone}>
                            {shop.phone}
                          </a>
                        </>
                      )}
                      {menuActive(shop) && (
                        <button className="primary" onClick={() => go("menu")}>
                          منوی دیجیتال
                        </button>
                      )}
                      <button
                        className="outline"
                        onClick={() =>
                          navigator.clipboard
                            .writeText(location.origin + "/?store=" + shop.id)
                            .then(() => notice("پیوند کپی شد"))
                            .catch(() => notice("اجازه کپی داده نشد"))
                        }
                      >
                        اشتراک‌گذاری
                      </button>
                    </div>
                  </section>
                  <h2>
                    {[0, 2].includes(shop.cat)
                      ? "منوی سفارش"
                      : shop.cat === 8
                        ? "خدمات"
                        : "محصولات"}
                  </h2>
                  <div className="grid">
                    {items.filter((x) => x.shop === shop.id).map(card)}
                  </div>
                  <Feedback shop={shop} />
                </>
              ))}
            {page === "cart" &&
              (!cart.length ? (
                <Blank>
                  سبد خریدت خالیه{" "}
                  <button className="link" onClick={() => go("browse")}>
                    شروع خرید
                  </button>
                </Blank>
              ) : !seller ? (
                <Blank>
                  فروشگاه در دسترس نیست{" "}
                  <button className="link" onClick={() => change([])}>
                    پاک کردن سبد
                  </button>
                </Blank>
              ) : (
                <section className="split">
                  <div className="panel">
                    <h2>{seller.name}</h2>
                    {cart.map((l) => (
                      <div className="line" key={l.id}>
                        <img className="thumb" src={l.img} alt="" />
                        <strong>
                          {l.name} {l.variant}
                        </strong>
                        {control(l)}
                        {money(l.price * l.qty)}
                      </div>
                    ))}
                    <button className="link" onClick={() => change([])}>
                      تخلیه سبد
                    </button>
                  </div>
                  <div className="panel stack">
                    <h3>روش دریافت</h3>
                    <select
                      aria-label="روش تحویل"
                      value={address}
                      onChange={(e) => D(e.target.value)}
                    >
                      <option value="">تحویل حضوری • {seller.address}</option>
                      {seller.fee !== null &&
                        d.addresses.map((a) => (
                          <option key={a} value={a}>
                            ارسال به {a}
                          </option>
                        ))}
                    </select>
                    {seller.fee !== null && d.user && <Addresses />}
                    <textarea
                      placeholder="یادداشت و توضیحات تحویل"
                      value={note}
                      onChange={(e) => O(e.target.value)}
                    />
                    <div className="row">
                      مبلغ کالاها<b>{money(sum)}</b>
                    </div>
                    <div className="row">
                      ارسال<b>{money(fee)}</b>
                    </div>
                    {canUse && (
                      <label>
                        <input
                          type="checkbox"
                          checked={redeem}
                          onChange={(e) => U(e.target.checked)}
                        />{" "}
                        تخفیف سکه • {money(discount)}
                      </label>
                    )}
                    <div className="row">
                      مبلغ نهایی<b>{money(sum + fee - discount)}</b>
                    </div>
                    <small>
                      {seller.demo
                        ? "آزمایشی؛ بدون خرید، ارسال یا پرداخت واقعی"
                        : "پرداخت حضوری هنگام دریافت"}
                    </small>
                    <button
                      className="primary"
                      disabled={busy}
                      onClick={checkout}
                    >
                      {!d.user
                        ? "ورود برای ادامه"
                        : seller.demo
                          ? "ثبت سفارش آزمایشی"
                          : "ثبت سفارش"}
                    </button>
                  </div>
                </section>
              ))}
            {page === "account" && (
              <div className="panel stack">
                <h2>
                  {d.user} • {fa(d.balance)} سکه
                </h2>
                {[
                  "orders",
                  "alerts",
                  "saved",
                  "rewards",
                  "merchant",
                  ...(["admin", "courier", "moderator"].includes(d.role)
                    ? ["ops"]
                    : []),
                ].map((x) => (
                  <button key={x} className="line" onClick={() => go(x)}>
                    {titles[x]}
                    <ChevronLeft />
                  </button>
                ))}
                <Addresses />
                <button
                  className="outline"
                  onClick={async () => {
                    if (await run("logout")) {
                      set(empty);
                      L(null);
                      R([]);
                      V([]);
                      O("");
                      A(false);
                      localStorage.removeItem("saved");
                      localStorage.removeItem("recent");
                      change([]);
                      D("");
                      go("home");
                    }
                  }}
                >
                  خروج
                </button>
              </div>
            )}
            {page === "alerts" &&
              (d.events.length ? (
                d.events.map((e) => (
                  <div className="line" key={e.id}>
                    {e.message}
                    <small>{date(e.time)}</small>
                  </div>
                ))
              ) : (
                <Blank>اعلان جدیدی ندارید</Blank>
              ))}
            {page === "orders" && <Orders mode="customer" />}
            {page === "merchant" && <Merchant />}
            {page === "ops" && <Operations />}
            {page === "rewards" && <Rewards />}
          </>
        )}
        <section className="ecosystem-section" aria-labelledby="ecosystem-title">
          <div className="ecosystem-head">
            <div className="ecosystem-intro">
              <span className="ecosystem-kicker">فراتر از خرید محلی</span>
              <h2 id="ecosystem-title">بیشتر در دنیای جم‌لایف</h2>
              <p>سرگرمی، ارتباط و ابزارهای رشد کسب‌وکار؛ در تجربه‌ای یکپارچه برای شهر جم.</p>
            </div>
            <a className="ecosystem-cta" href={withBase("/business")}>
              ویژهٔ کسب‌وکارها <ArrowLeft size={17} aria-hidden="true" />
            </a>
          </div>
          <div className="ecosystem-grid">
            <a className="ecosystem-card" href={withBase("/play")}>
              <span className="ecosystem-icon ecosystem-icon--play"><Gamepad2 aria-hidden="true" /></span>
              <span className="ecosystem-card-copy"><small className="ecosystem-label">سرگرمی</small><strong>بازی‌های جم</strong><small>چالش و رقابت با دوستان</small></span>
              <span className="ecosystem-card-more">ورود <ArrowUpLeft size={16} aria-hidden="true" /></span>
            </a>
            <a className="ecosystem-card" href={withBase("/club")}>
              <span className="ecosystem-icon ecosystem-icon--club"><Trophy aria-hidden="true" /></span>
              <span className="ecosystem-card-copy"><small className="ecosystem-label">جامعهٔ محلی</small><strong>باشگاه جم</strong><small>پروفایل و تجربه‌های اجتماعی</small></span>
              <span className="ecosystem-card-more">ورود <ArrowUpLeft size={16} aria-hidden="true" /></span>
            </a>
            <a className="ecosystem-card" href={withBase("/studio")}>
              <span className="ecosystem-icon ecosystem-icon--studio"><QrCode aria-hidden="true" /></span>
              <span className="ecosystem-card-copy"><small className="ecosystem-label">ابزار دیجیتال</small><strong>استودیوی منو</strong><small>منوی دیجیتال و QR اختصاصی</small></span>
              <span className="ecosystem-card-more">ورود <ArrowUpLeft size={16} aria-hidden="true" /></span>
            </a>
            <a className="ecosystem-card" href={withBase("/subscriptions")}>
              <span className="ecosystem-icon ecosystem-icon--plans"><Sparkles aria-hidden="true" /></span>
              <span className="ecosystem-card-copy"><small className="ecosystem-label">امکانات ویژه</small><strong>اشتراک‌ها</strong><small>راهکارهای بیشتر برای کسب‌وکار</small></span>
              <span className="ecosystem-card-more">مشاهده <ArrowUpLeft size={16} aria-hidden="true" /></span>
            </a>
            <a className="ecosystem-card" href={withBase("/business")}>
              <span className="ecosystem-icon ecosystem-icon--business"><Store aria-hidden="true" /></span>
              <span className="ecosystem-card-copy"><small className="ecosystem-label">رشد کسب‌وکار</small><strong>مرکز کسب‌وکار</strong><small>مدیریت فروشگاه و ابزارهای رشد</small></span>
              <span className="ecosystem-card-more">ورود <ArrowUpLeft size={16} aria-hidden="true" /></span>
            </a>
          </div>
        </section>
        <footer>
          <Logo />
          <span>
            ویترین‌های «نمونه» و تصاویر آن‌ها نمایشی‌اند و فروش واقعی ندارند.
          </span>
          {process.env.NEXT_PUBLIC_SHOW_DOWNLOAD === "true" && <a className="link" href={withBase("/Jam-Life-Pro.zip")} download><Download size={18}/> دانلود فایل پروژه</a>}
          <button className="link" onClick={() => go("merchant")}>
            پنل کسب‌وکار
          </button>
        </footer>
      </main>
      <aside className="commerce-bottom-nav">
        {[
          ...links.slice(0, 2),
          ["cart", "سبد خرید", ShoppingCart],
          ["saved", "ذخیره‌ها", Heart],
          ["account", "حساب من", UserRound],
        ].map(([v, text, Icon]) => (
          <button
            key={String(v)}
            className={v === page ? "active" : ""}
            onClick={() => go(String(v))}
          >
            <Icon />
            {String(text)}
          </button>
        ))}
      </aside>
      {panel ? (
        <Dialog key={panel} close={() => modal("")} toast={toast}>
          {panel === "cats" && (
            <section aria-labelledby="category-section-title">
              <h2 id="category-section-title">دسته‌بندی‌ها</h2>
              {categories}
              <button className="category-all-link" onClick={()=>go("browse")}>همهٔ کالاها <ArrowLeft size={17}/></button>
            </section>
          )}
          {panel === "filters" && (
            <div className="stack">
              <h2>فیلترها</h2>
              <label>
                حداکثر قیمت (تومان)
                <input
                  type="number"
                  min="0"
                  value={filter.max}
                  onChange={(e) => F({ ...filter, max: e.target.value })}
                />
              </label>
              <label>
                حداقل امتیاز
                <select
                  value={filter.rating}
                  onChange={(e) => F({ ...filter, rating: e.target.value })}
                >
                  {["", "3", "4", "5"].map((x) => (
                    <option key={x} value={x}>
                      {x || "همه"}
                    </option>
                  ))}
                </select>
              </label>
              {position ? (
                <label>
                  شعاع (کیلومتر)
                  <input
                    type="number"
                    value={filter.radius}
                    onChange={(e) => F({ ...filter, radius: e.target.value })}
                  />
                </label>
              ) : (
                <button className="link" onClick={() => modal("location")}>
                  تعیین موقعیت برای فاصله
                </button>
              )}
              <label>
                <input
                  type="checkbox"
                  checked={filter.stock}
                  onChange={(e) => F({ ...filter, stock: e.target.checked })}
                />{" "}
                فقط موجود
              </label>
              <label>
                <input
                  type="checkbox"
                  checked={filter.delivery}
                  onChange={(e) => F({ ...filter, delivery: e.target.checked })}
                />{" "}
                امکان ارسال
              </label>
              <button className="primary" onClick={() => modal("")}>
                نمایش نتایج
              </button>
            </div>
          )}
          {panel === "location" && (
            <div className="stack">
              <h2>موقعیت در جم</h2>
              <button
                className="link"
                onClick={() =>
                  navigator.geolocation?.getCurrentPosition(
                    (p) => L([p.coords.latitude, p.coords.longitude]),
                    () =>
                      notice(
                        "دسترسی به موقعیت ممکن نیست؛ روی نقشه انتخاب کنید",
                      ),
                  )
                }
              >
                <LocateFixed /> موقعیت فعلی من
              </button>
              <MapView center={position} pick={L} shops={[]} />
              برای تعیین موقعیت روی نقشه بزنید
              <button className="primary" onClick={() => modal("")}>
                تأیید موقعیت
              </button>
              <button
                onClick={() => {
                  L(null);
                  modal("");
                }}
              >
                کل شهر جم
              </button>
            </div>
          )}
          {panel === "auth" && (
            <form
              className="stack"
              onSubmit={async (e) => {
                e.preventDefault();
                if (
                  await run(
                    register ? "register" : "login",
                    Object.fromEntries(new FormData(e.currentTarget)),
                  )
                ) {
                  modal("");
                  P(next || "account");
                  N("");
                }
              }}
            >
              <h2>{register ? "ثبت‌نام در جم لایف" : "ورود به جم لایف"}</h2>
              <label>
                نام کاربری
                <input
                  name="user"
                  minLength={3}
                  required
                  placeholder="حداقل ۳ حرف، عدد یا زیرخط"
                />
              </label>
              <label>
                رمز عبور
                <input
                  name="password"
                  type="password"
                  minLength={8}
                  required
                  placeholder="حداقل ۸ کاراکتر"
                />
              </label>
              {register && (
                <details>
                  <summary>دعوت‌نامه مدیریت</summary>
                  <input
                    name="secret"
                    type="password"
                    placeholder="کد خصوصی مدیر"
                  />
                </details>
              )}
              <button className="primary" disabled={busy}>
                {register ? "ایجاد حساب" : "ورود"}
              </button>
              <button
                type="button"
                className="link"
                onClick={() => A(!register)}
              >
                {register ? "قبلاً ثبت‌نام کردی؟ ورود" : "حساب نداری؟ ثبت‌نام"}
              </button>
            </form>
          )}
          {panel === "product" && current && (
            <div className="stack">
              <img className="detail" src={current.img} alt={current.name} />
              <small>{current.source}</small>
              <div className="row">
                <h2>{current.name}</h2>
                {favorite(current.id)}
              </div>
              <button
                className="link"
                onClick={() => store(find(current.shop))}
              >
                <Store />
                {find(current.shop).name}
              </button>
              <b>
                {current.brand} {current.variant}
              </b>
              <small>{unitCost(current)}</small>
              <div className="flex">
                {items
                  .filter(
                    (p) =>
                      p.shop === current.shop &&
                      p.id !== current.id &&
                      p.name === current.name &&
                      p.brand === current.brand &&
                      p.variant &&
                      p.variant !== current.variant,
                  )
                  .map((p) => (
                    <button
                      className="outline"
                      onClick={() => product(p)}
                      key={p.id}
                    >
                      {p.variant}
                    </button>
                  ))}
              </div>
              {current.about}
              <small>
                {current.updated
                  ? "آخرین تغییر: " + date(current.updated)
                  : "کالای نمونه"}{" "}
                • موجودی {fa(current.stock)}
              </small>
              <div className="row">
                {price(current)}
                {control(current, true)}
              </div>
              {cart.some((l) => l.id === current.id) && (
                <button className="primary" onClick={() => go("cart")}>
                  مشاهده سبد خرید
                </button>
              )}
              <details>
                <summary>مقایسه قیمت</summary>
                {compare(current)}
              </details>
            </div>
          )}
        </Dialog>
      ) : (
        toast && (
          <div className="toast" role="status">
            {toast}
          </div>
        )
      )}
    </Context.Provider>
  );
}

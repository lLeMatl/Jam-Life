import { STORES, productPhoto } from "./data";
import { withBase } from "@/lib/base-path";

export const cats = [
  "رستوران",
  "سوپرمارکت",
  "کافه",
  "میوه و سبزی",
  "مد و پوشاک",
  "کالای دیجیتال",
  "زیبایی و سلامت",
  "خانه و آشپزخانه",
  "خدمات",
  "سایر",
];
export const themes = ["کلاسیک", "کافه", "ویترین"];
export type Plan = {
  name: string;
  limit: number;
  templates: number;
  days: number;
  price: number;
};
export type Shop = {
  id: string;
  name: string;
  cat: number;
  about: string;
  address: string;
  phone: string;
  hours: string;
  fee: number | null;
  active: boolean;
  rewards: boolean;
  online: boolean;
  lat?: number;
  lng?: number;
  demo?: boolean;
  theme: number;
  publish: boolean;
  until: number;
  plan?: Plan;
};
export type Product = {
  id: string;
  shop: string;
  name: string;
  group: string;
  brand: string;
  variant: string;
  sku: string;
  about: string;
  price: number;
  old: number;
  stock: number;
  img: string;
  updated: number;
  rank: number;
  source: string;
};
export type Line = Product & { qty: number };
export type Order = {
  id: string;
  shop: string;
  customer: string;
  lines: Line[];
  fee: number;
  address: string;
  note: string;
  total: number;
  discount: number;
  coins: number;
  time: number;
  status: number;
  courier?: string;
  demo?: boolean;
  location?: number[];
  eligible: boolean;
  reference?: string;
};
export type Review = {
  id: string;
  shop: string;
  text: string;
  stars: number;
  reply?: string;
  reported?: boolean;
  hidden?: boolean;
};
export const stages = [
  "در انتظار پذیرش",
  "در حال آماده‌سازی",
  "آماده تحویل",
  "پیک تعیین شد",
  "در مسیر",
  "در انتظار بررسی پرداخت",
  "تکمیل شده",
  "لغو شده",
];
export const rule = {
  minimum: 200000,
  percent: 10,
  unit: 1000,
  value: 1000,
  game: 0,
};
export const fa = (n: number) => n.toLocaleString("fa-IR");
export const money = (n: number) => fa(n) + " تومان";
export const date = (n: number) =>
  new Date(n).toLocaleString("fa-IR", {
    dateStyle: "short",
    timeStyle: "short",
    timeZone: "Asia/Tehran",
  });
export const digits = (s: string) =>
  s.replace(/[۰-۹٠-٩]/g, (x) => String(x.charCodeAt(0) & 15));
export const norm = (s: string) =>
  digits(s.toLowerCase())
    .replace(/ي/g, "ی")
    .replace(/ك/g, "ک")
    .replace(/آ/g, "ا")
    .replace(/[ً-ْ\s‌\-]/g, "");
export const identical = (a: Product, b: Product) =>
  a.id === b.id ||
  !!(
    a.brand &&
    a.variant &&
    [a.name, a.brand, a.variant].every(
      (v, i) =>
        v.trim().toLowerCase() ===
        [b.name, b.brand, b.variant][i].trim().toLowerCase(),
    )
  );
export const discountFor = (total: number, balance: number, r: typeof rule) =>
  Math.floor(
    Math.min(
      Math.floor((balance * r.value) / r.unit),
      (total * r.percent) / 100,
    ),
  );
export const menuActive = (s: Shop) =>
  s.publish && s.active && (s.demo || s.until > Date.now());
const categoryIndex: Record<string, number> = {
  restaurant: 0, cafe: 2, market: 1, hyper: 1, pastry: 9,
  fashion: 4, home: 7, services: 8,
};
function categoryOf(store: typeof STORES[number]) {
  if (store.id === "demo-audio") return 5;
  if (store.id === "demo-care") return 6;
  if (store.tone === "cafe") return 2;
  return categoryIndex[store.cat] ?? 9;
}
const dealImages: Record<string,string> = {p301:withBase("/deal0.webp"),p206:withBase("/deal1.webp"),p101:withBase("/deal2.webp"),p409:withBase("/deal3.webp"),p307:withBase("/deal4.webp")};
const sourceImage = (cat: number) =>
  cat === 0
    ? withBase("/media/jam-life-food.webp")
    : cat === 1 || cat === 3
      ? withBase("/media/jam-life-market.webp")
      : cat === 9
        ? withBase("/media/pastry.webp")
        : ["", "", withBase("/media/coffee.webp"), "", withBase("/media/fashion.webp"), withBase("/cat5.webp"), withBase("/cat6.webp"), withBase("/media/home.webp"), withBase("/media/laundry.webp")][cat];

// Use Jam-Life's existing local catalog as the reference storefront seed.
// These stores and prices are explicitly demo data in src/lib/data.ts, so
// orders stay in demo mode until a merchant publishes verified live details.
export const samples: Shop[] = STORES.map((store, i) => {
  const cat = categoryOf(store);
  return {
    id: store.id,
    name: store.name,
    cat,
    about: store.desc || store.tagline,
    address: store.address,
    phone: store.phone.replace(/[^0-9]/g, ""),
    hours: store.hours.map(([open, close]) => `${open}–${close}`).join("، "),
    fee: store.deliveryFee ?? 0,
    active: true,
    rewards: false,
    online: store.delivery || store.pickup,
    demo: true,
    theme: i % 3,
    publish: true,
    until: 0,
  };
});
export const goods: Product[] = STORES.flatMap((store) => {
  const cat = categoryOf(store);
  return store.products.map((p, rank) => ({
    id: p.id,
    shop: store.id,
    name: p.name,
    group: p.sec,
    brand: "",
    variant: p.unit || "",
    sku: "",
    about: p.details || p.desc,
    price: p.price,
    old: p.old,
    stock: p.available ? 10 : 0,
    img: dealImages[p.id] || productPhoto(p,store.id) || sourceImage(cat),
    source: "تصویر نمونه • اطلاعات نمایشی جم‌لایف",
    updated: 0,
    rank,
  }));
});
export function unitCost(p: Product) {
  const match = digits(p.variant)
    .replace("٫", ".")
    .trim()
    .match(
      /^(\d+(?:\.\d+)?)\s*(کیلوگرم|کیلو|گرم|لیتر|میلی[‌ ]?لیتر|kg|g|l|ml)$/i,
    );
  if (!match || !Number(match[1])) return "";
  const unit = match[2].toLowerCase(),
    litre = /لیتر|l/.test(unit),
    large = /کیلو|^لیتر$|^kg$|^l$/.test(unit);
  return (
    money(Math.round((p.price * (large ? 1 : 1000)) / Number(match[1]))) +
    (litre ? " / لیتر" : " / کیلوگرم")
  );
}

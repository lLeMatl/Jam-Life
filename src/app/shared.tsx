"use client";
import { createContext, useContext } from "react";
import {
  type Shop,
  type Product,
  type Review,
  type Order,
  type Plan,
  rule,
} from "@/lib/market";
import { callMarket } from "@/lib/market-api";
export type Entry = {
  id: string;
  message: string;
  actor: string;
  time: number;
  coins: number;
  shop: string;
  user: string;
};
export type Data = {
  user: string;
  role: string;
  addresses: string[];
  shops: Shop[];
  items: Product[];
  mine?: string;
  rules: typeof rule;
  plans: Plan[];
  ai: boolean;
  reviews: Review[];
  balance: number;
  unlocks: string[];
  events: Entry[];
  ledger: Entry[];
  audit: Entry[];
  members: { id: string; role: string }[];
  orders: Order[];
  tasks: { id: string; shop: string; fee: number }[];
};
export const empty: Data = {
  user: "",
  role: "",
  addresses: [],
  shops: [],
  items: [],
  rules: rule,
  plans: [],
  ai: false,
  reviews: [],
  balance: 0,
  unlocks: [],
  events: [],
  ledger: [],
  audit: [],
  members: [],
  orders: [],
  tasks: [],
};
export const call = callMarket;
export type Point = [number, number];
export function distance(p: Point | null, s: Shop) {
  if (!p || s.lat == null || s.lng == null) return Infinity;
  return Math.hypot(
    (s.lat - p[0]) * 111,
    (s.lng - p[1]) * 111 * Math.cos((p[0] * Math.PI) / 180),
  );
}
export const Context = createContext<{
  d: Data;
  go: (v: string) => void;
  modal: (v: string) => void;
  run: (a: string, b?: object, msg?: string) => Promise<boolean>;
  notice: (v: string) => void;
  busy: boolean;
  product: (p: Product) => void;
  store: (s: Shop) => void;
  position: Point | null;
}>(null!);
export const useMarket = () => useContext(Context);
export function Blank({ children }: { children: React.ReactNode }) {
  return <div className="blank">{children}</div>;
}
export const maps = (s: Shop) =>
  "https://www.google.com/maps/search/?api=1&query=" +
  encodeURIComponent(
    s.lat != null ? s.lat + "," + s.lng : "ایران جم " + s.address,
  );
export function Panel({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="panel">
      <h2>{title}</h2>
      {children}
    </section>
  );
}

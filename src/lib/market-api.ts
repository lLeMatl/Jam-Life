import type { Data } from "@/app/shared";
import { goods, rule, type Product } from "./market";
import { API_BASE } from "./api";

const demoRead = () => ({
  user: "",
  role: "",
  addresses: [],
  shops: [],
  items: goods,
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
});

/** True only for the static export build, where Next route handlers and the
 * database do not exist. Decided at build time instead of by sniffing the URL,
 * so a self-hosted deployment under a sub-path keeps its full API. */
export const STATIC_DEMO = process.env.NEXT_PUBLIC_STATIC_EXPORT === "true";

/** Request the reference commerce API, with a deliberate read-only fallback
 * for the static export where Next route handlers are not available. */
export function callMarket(action: "read", body?: object): Promise<Data>;
export function callMarket(action: "assistant", body?: object): Promise<{ proposals: Partial<Product>[] }>;
export function callMarket(action: "game", body?: object): Promise<{ board: number[]; found: number[] }>;
export function callMarket(action: string, body?: object): Promise<unknown>;
export async function callMarket(action: string, body: object = {}): Promise<unknown> {
  if (STATIC_DEMO) {
    if (action === "read") return demoRead();
    throw Error("نسخهٔ نمایشی Pages فقط برای مرور کاتالوگ است؛ عملیات حساب و سفارش در نسخهٔ کامل فعال می‌شود.");
  }
  try {
    const res = await fetch(`${API_BASE}/market`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ action, ...body }),
      signal: AbortSignal.timeout(32000),
    });
    let data: unknown;
    try {
      data = await res.json();
    } catch {
      data = { error: `پاسخ نامعتبر از سرور (${res.status})` };
    }
    const message =
      data && typeof data === "object" && "error" in data &&
      typeof data.error === "string"
        ? data.error
        : `خطای سرور (${res.status})`;
    if (!res.ok) throw Error(message);
    return data as Data;
  } catch (error) {
    if (action === "read") return demoRead();
    throw error;
  }
}

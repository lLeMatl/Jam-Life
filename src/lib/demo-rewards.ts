import { useEffect, useState } from "react";
import type { Order } from "./state";
export function useDemoCoins(orders: Order[]) {
  const [earned, set] = useState(0);
  useEffect(() => {
    function refresh() {
      try {
        const best = Number(localStorage.getItem("jam.chop.v1.chopBest")) || 0;
        const trophies =
          Number(
            JSON.parse(localStorage.getItem("isfahan.cityplay.v10") || "{}")
              ?.trophies,
          ) || 0;
        const cups = Math.max(
          trophies,
          Number(localStorage.getItem("jam.peak")) || 0,
        );
        localStorage.setItem("jam.peak", String(cups));
        set(Math.min(80000, Math.max(0, Math.floor(best * 100 + cups * 10))));
      } catch {
        set(0);
      }
    }
    refresh();
    window.addEventListener("focus", refresh);
    window.addEventListener("jam-record", refresh);
    return () => {
      window.removeEventListener("focus", refresh);
      window.removeEventListener("jam-record", refresh);
    };
  }, []);
  return Math.max(
    0,
    earned -
      orders.filter(active).reduce((total, o) => total + (o.coins || 0), 0),
  );
}
function active(o: Order) {
  return !["refunded", "canceled", "rejected"].includes(o.status);
}
export function unlocked(sid: string, orders: Order[]) {
  const last = orders.find((o) => o.sid === sid && active(o));
  return (
    !!last &&
    last.status === "done" &&
    !last.totals.discount &&
    last.totals.items >= 200000
  );
}

/** Closest per-shop progress toward the next purchase unlock.
 *  Display-only companion to the server grant rule (an order grants the
 *  unlock when completed at status 6 with no discount and items amount
 *  >= minimum; see route.server.ts `eligible`). Per shop we take the
 *  newest completed undiscounted order; its items amount is
 *  total - fee + discount. Already-unlocked shops are skipped and the
 *  authoritative unlock state stays the `unlocks` list. */
export type ProgressOrder = {
  shop: string;
  status: number;
  discount: number;
  total: number;
  fee: number;
};
export function unlockProgress(
  orders: ProgressOrder[],
  unlocks: string[],
  minimum: number,
): { sid: string; spent: number } | null {
  if (!minimum || minimum <= 0) return null;
  const seen = new Set<string>();
  let best: { sid: string; spent: number } | null = null;
  for (const o of orders) {
    if (seen.has(o.shop) || unlocks.includes(o.shop)) continue;
    if (o.status !== 6 || o.discount > 0) continue;
    seen.add(o.shop);
    const spent = o.total - o.fee + o.discount;
    if (spent > 0 && spent < minimum && (!best || spent > best.spent)) {
      best = { sid: o.shop, spent };
    }
  }
  return best;
}

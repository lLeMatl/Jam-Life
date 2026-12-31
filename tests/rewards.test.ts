import test from "node:test";
import assert from "node:assert/strict";
import { unlocked, unlockProgress } from "../src/lib/demo-rewards.ts";
const paid = {
  sid: "local",
  status: "done",
  totals: { items: 200000, discount: 0 },
};
test("paid threshold and same shop required", () => {
  assert.equal(unlocked("local", [paid]), true);
  assert.equal(unlocked("other", [paid]), false);
  assert.equal(
    unlocked("local", [{ ...paid, totals: { items: 199999, discount: 0 } }]),
    false,
  );
  assert.equal(unlocked("local", [{ ...paid, status: "sent" }]), false);
});
test("new purchase consumes discount but cancellation restores it", () => {
  const used = { ...paid, totals: { items: 250000, discount: 5000 } };
  assert.equal(unlocked("local", [used, paid]), false);
  assert.equal(
    unlocked("local", [{ ...used, status: "canceled" }, paid]),
    true,
  );
});

const ord = (shop: string, total: number, extra: Record<string, unknown> = {}) => ({
  shop,
  status: 6,
  discount: 0,
  fee: 0,
  total,
  ...extra,
});
test("unlockProgress picks the closest shop below the threshold", () => {
  assert.deepEqual(
    unlockProgress([ord("a", 50000), ord("b", 150000)], [], 200000),
    { sid: "b", spent: 150000 },
  );
  // Items amount excludes the delivery fee (total - fee + discount).
  assert.deepEqual(
    unlockProgress([ord("a", 160000, { fee: 10000 })], [], 200000),
    { sid: "a", spent: 150000 },
  );
});
test("unlockProgress skips already-unlocked shops", () => {
  assert.equal(unlockProgress([ord("a", 190000)], ["a"], 200000), null);
});
test("unlockProgress only counts completed undiscounted orders", () => {
  // In-flight newest order does not mask an older completed one.
  assert.deepEqual(
    unlockProgress([ord("a", 190000, { status: 3 }), ord("a", 120000)], [], 200000),
    { sid: "a", spent: 120000 },
  );
  // Discounted completion does not count; older undiscounted one does.
  assert.deepEqual(
    unlockProgress(
      [ord("a", 190000, { discount: 5000 }), ord("a", 120000)],
      [],
      200000,
    ),
    { sid: "a", spent: 120000 },
  );
  assert.equal(unlockProgress([ord("a", 190000, { status: 3 })], [], 200000), null);
});
test("unlockProgress guards degenerate inputs", () => {
  assert.equal(unlockProgress([], [], 200000), null);
  assert.equal(unlockProgress([ord("a", 100)], [], 0), null);
  assert.equal(unlockProgress([ord("a", 250000)], [], 200000), null);
});

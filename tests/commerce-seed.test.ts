import test from "node:test";
import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { join } from "node:path";
import { STORES } from "../src/lib/data.ts";
import { goods, samples } from "../src/lib/market.ts";
import { callMarket } from "../src/lib/market-api.ts";

test("ZIP storefront seeds every Jam-Life demo store and product", () => {
  assert.equal(samples.length, STORES.length);
  assert.equal(goods.length, STORES.reduce((count, store) => count + store.products.length, 0));
  assert.deepEqual(samples.map((shop) => shop.id), STORES.map((store) => store.id));
  assert.ok(samples.every((shop) => shop.demo && shop.publish));
  assert.ok(goods.every((item) => samples.some((shop) => shop.id === item.shop)));
  assert.ok(goods.every((item) => item.img.startsWith("/")));
});

test("all seeded product imagery and the generated home hero exist locally", () => {
  const images = [...goods.map((item) => item.img), "/media/jam-life-hero.webp"];
  for (const image of images) {
    assert.ok(existsSync(join(process.cwd(), "public", image.slice(1))), `missing ${image}`);
  }
});

test("demo seed preserves Jam-Life product identity, prices, stock and catalog copy", () => {
  const source = STORES.flatMap((store) => store.products);
  for (const item of source) {
    const seeded = goods.find((candidate) => candidate.id === item.id);
    assert.ok(seeded, `missing ${item.id}`);
    assert.equal(seeded.price, item.price);
    assert.equal(seeded.old, item.old);
    assert.equal(seeded.stock > 0, item.available);
    assert.equal(seeded.name, item.name);
  }
});

test("static storefront read falls back to the bundled Jam-Life catalog", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("Not Found", { status: 404 });
  try {
    const data = await callMarket("read");
    assert.equal(data.user, "");
    assert.equal(data.items.length, goods.length);
    assert.deepEqual(data.items.map((p: { id: string }) => p.id), goods.map((p) => p.id));
  } finally {
    globalThis.fetch = original;
  }
});

test("catalog mutations do not silently pretend to work in static demo mode", async () => {
  const original = globalThis.fetch;
  globalThis.fetch = async () => new Response("Not Found", { status: 404 });
  try {
    await assert.rejects(callMarket("checkout"), /404|Not Found|اتصال/);
  } finally {
    globalThis.fetch = original;
  }
});

import test from "node:test";
import assert from "node:assert/strict";
import { BASE_PATH, createBasePath, makeWithBase, withBase } from "../src/lib/base-path.ts";

test("base path normalisation accepts the shapes an operator actually sets", () => {
  assert.equal(createBasePath(undefined), "");
  assert.equal(createBasePath(""), "");
  assert.equal(createBasePath("/"), "");
  assert.equal(createBasePath("/Jam-Life"), "/Jam-Life");
  assert.equal(createBasePath("/Jam-Life/"), "/Jam-Life");
  assert.equal(createBasePath("Jam-Life"), "/Jam-Life");
  assert.equal(createBasePath("//Jam-Life//"), "/Jam-Life");
  assert.equal(createBasePath("  /sub/app/  "), "/sub/app");
});

test("root deployment leaves every reference untouched", () => {
  const root = makeWithBase("");
  assert.equal(root("/play"), "/play");
  assert.equal(root("/media/coffee.webp"), "/media/coffee.webp");
});

test("sub-path deployment prefixes assets, links and nested paths", () => {
  const pages = makeWithBase("/Jam-Life");
  assert.equal(pages("/play"), "/Jam-Life/play");
  assert.equal(pages("/media/coffee.webp"), "/Jam-Life/media/coffee.webp");
  assert.equal(pages("/m/nakhl/"), "/Jam-Life/m/nakhl/");
  assert.equal(pages("/"), "/Jam-Life/");
});

test("withBase never double-prefixes, so it is safe to nest", () => {
  const pages = makeWithBase("/Jam-Life");
  const once = pages("/sw.js");
  assert.equal(pages(once), once);
  assert.equal(pages("/Jam-Life"), "/Jam-Life");
  assert.equal(pages("/Jam-LifeX"), "/Jam-Life/Jam-LifeX");
});

test("external and non-path references are passed through untouched", () => {
  const pages = makeWithBase("/Jam-Life");
  for (const value of [
    "https://tile.openstreetmap.org/1/1/1.png",
    "http://localhost:8000/api/x",
    "//cdn.example.com/x.js",
    "data:image/png;base64,AAAA",
    "mailto:hello@example.com",
    "tel:+989000000000",
    "#app",
    "relative/path.webp",
    "",
  ]) {
    assert.equal(pages(value), value);
  }
});

test("the module default follows the build-time environment", () => {
  // آزمون‌ها بدون NEXT_PUBLIC_BASE_PATH اجرا می‌شوند → استقرار روی ریشه.
  assert.equal(BASE_PATH, createBasePath(process.env.NEXT_PUBLIC_BASE_PATH));
  assert.equal(withBase("/offline"), `${BASE_PATH}/offline`);
});

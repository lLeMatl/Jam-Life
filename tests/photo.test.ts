import test from "node:test";
import assert from "node:assert/strict";
import { MAX_IMAGE_BYTES, decodePhoto } from "../src/lib/photo.ts";

/* ۱×۱ پیکسل PNG واقعی */
const PNG =
  "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==";

test("a stored product photo is decoded with its own media type", () => {
  const photo = decodePhoto(PNG);
  assert.ok(photo);
  assert.equal(photo.mime, "image/png");
  assert.ok(photo.body.length > 8);
  // امضای فایل PNG در بایت‌های اول
  assert.deepEqual([...photo.body.subarray(1, 4)], [0x50, 0x4e, 0x47]);
});

test("only accepted image types are served", () => {
  for (const mime of ["image/jpeg", "image/png", "image/webp"]) {
    assert.ok(decodePhoto(`data:${mime};base64,AAAA`), mime);
  }
  for (const value of [
    "data:image/svg+xml;base64,PHN2Zz48L3N2Zz4=",
    "data:text/html;base64,PHNjcmlwdD4=",
    "data:application/pdf;base64,AAAA",
    "data:image/gif;base64,R0lGODlhAQABAAAAACw=",
    "javascript:alert(1)",
    "https://evil.example.com/photo.png",
    "/api/photo/abc",
    "<svg onload=alert(1)>",
  ]) {
    assert.equal(decodePhoto(value), null, value);
  }
});

test("non-string and malformed payloads never throw", () => {
  for (const value of [null, undefined, 42, {}, [], "", "data:image/png;base64,", "data:image/png;base64,!!!!"]) {
    assert.equal(decodePhoto(value), null, String(value));
  }
});

test("photos larger than the limit are rejected before decoding", () => {
  const huge = "data:image/png;base64," + "A".repeat(Math.ceil((MAX_IMAGE_BYTES * 4) / 3) + 64);
  assert.equal(decodePhoto(huge), null);
  // همان محتوا با سقف کوچک‌تر هم رد می‌شود
  assert.equal(decodePhoto(PNG, 4), null);
});

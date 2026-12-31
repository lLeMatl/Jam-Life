"use client";

import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import { withBase } from "@/lib/base-path";

const keys = ["chopBest", "chopSound", "gameScores"] as const;
type Key = (typeof keys)[number];
const valid = (key: Key, value: unknown): value is string => {
  if (typeof value !== "string") return false;
  if (key === "chopSound") return value === "on" || value === "off";
  if (key === "chopBest") return /^\d{1,15}$/.test(value);
  if (value.length > 32768) return false;
  try {
    return Array.isArray(JSON.parse(value));
  } catch {
    return false;
  }
};

export default function GameFrame() {
  const frame = useRef<HTMLIFrameElement>(null);
  const stage = useRef<HTMLDivElement>(null);
  const [full, setFull] = useState(false);
  /* Sends the stored records to the game. Called on the game's
     storage-ready handshake AND on retries after mount: the sandboxed
     iframe is part of the server-rendered HTML, so on fast loads it can
     post `storage-ready` before React hydrates and attaches the listener
     below — the message is then lost and the game's start/sound buttons
     stay disabled forever (found by the Chromium audit, repeatedly).
     Re-sending the same values is idempotent for the game. */
  const sendInitRef = useRef<() => void>(() => undefined);
  const sendInit = () => {
    const values: Partial<Record<Key, string>> = {};
    try {
      for (const key of keys) {
        const value = localStorage.getItem(`jam.chop.v1.${key}`);
        if (valid(key, value)) values[key] = value;
      }
    } catch {
      /* Browser storage may be blocked; the game stays playable. */
    }
    // The sandbox has an opaque origin. Only non-sensitive local game records are sent.
    frame.current?.contentWindow?.postMessage(
      { type: "jam-chop-storage-init", values },
      "*",
    );
  };
  useEffect(() => {
    sendInitRef.current = sendInit;
    const sendInitNow = () => sendInitRef.current();
    const receive = (event: MessageEvent) => {
      if (
        event.source !== frame.current?.contentWindow ||
        event.origin !== "null"
      )
        return;
      const data: unknown = event.data;
      if (!data || typeof data !== "object") return;
      const message = data as {
        type?: unknown;
        key?: unknown;
        value?: unknown;
      };
      if (message.type === "jam-chop-storage-ready") {
        sendInitRef.current();
      } else if (
        message.type === "jam-chop-storage-set" &&
        typeof message.key === "string" &&
        keys.includes(message.key as Key)
      ) {
        const key = message.key as Key;
        if (!valid(key, message.value)) return;
        try {
          localStorage.setItem(`jam.chop.v1.${key}`, message.value);
          window.dispatchEvent(new Event("jam-record"));
        } catch {
          /* In-memory fallback. */
        }
      }
    };
    /* Chromium audit (scripts/play/audit.mjs) found the real keyboard trap:
       arrow/A/D keys pressed before any click went to the parent page and
       scrolled it, because the sandboxed game only listens for keys inside
       its own document. Focusing the frame element on any pointerdown hands
       the keyboard to the game immediately. */
    const focusFrame = () => frame.current?.focus();
    const stageEl = stage.current;
    stageEl?.addEventListener("pointerdown", focusFrame);
    const onFullChange = () =>
      setFull(document.fullscreenElement === stageEl);
    document.addEventListener("fullscreenchange", onFullChange);
    /* F toggles fullscreen from the page too (keys pressed before the frame
       has focus land here; A/D/arrows still belong to the game itself). */
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      const target = event.target;
      if (
        target instanceof HTMLElement &&
        (target.tagName === "INPUT" ||
          target.tagName === "TEXTAREA" ||
          target.tagName === "SELECT" ||
          target.isContentEditable)
      )
        return;
      if (event.key !== "f" && event.key !== "F") return;
      if (document.fullscreenElement === stageEl) {
        void document.exitFullscreen().catch(() => undefined);
      } else {
        void stageEl?.requestFullscreen().catch(() => undefined);
      }
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("message", receive);
    const retries = [400, 1200, 2500].map((ms) =>
      window.setTimeout(sendInitNow, ms),
    );
    return () => {
      retries.forEach((t) => window.clearTimeout(t));
      stageEl?.removeEventListener("pointerdown", focusFrame);
      document.removeEventListener("fullscreenchange", onFullChange);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("message", receive);
    };
  }, []);
  const toggleFull = () => {
    const el = stage.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      void el.requestFullscreen().catch(() => undefined);
    }
  };
  return (
    <div className="chop-stage" ref={stage}>
      <div className="chop-tools">
        <button
          type="button"
          className="chop-full"
          onClick={toggleFull}
          aria-pressed={full}
        >
          {full ? <Minimize size={18} /> : <Maximize size={18} />}
          {full ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
        </button>
      </div>
      <iframe
        ref={frame}
        className="chop-frame"
        src={withBase("/games/chub-shekan.html")}
        title="بازی چوب‌شکن"
        sandbox="allow-scripts"
        allowFullScreen
      />
    </div>
  );
}

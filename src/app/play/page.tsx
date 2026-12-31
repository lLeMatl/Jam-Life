"use client";

import cityPlayManifest from "../../../public/cityplay/version.json";
import MarketBridge from "./MarketBridge";
import dynamic from "next/dynamic";
import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import './bridge.css';
import './header-polish.css';
import { withBase } from "@/lib/base-path";

const cityPlayVersion = cityPlayManifest.buildId;

/* بوت بازی از manifest نسخه‌دار می‌آید؛ اسکریپت/استایل اصلی bundle را
   preload می‌کنیم تا لود اول جم‌پلی سریع‌تر شود (نام فایل‌ها از همان
   manifest خوانده می‌شوند و با آپدیت bundle خودکار به‌روزند). */
const preloadAssets = cityPlayManifest.shell
  .filter(
    (entry) =>
      entry.url.startsWith("app-") &&
      (entry.url.endsWith(".js") || entry.url.endsWith(".css")),
  )
  .map((entry) => ({
    href: withBase(`/cityplay/${entry.url}`),
    as: entry.url.endsWith(".css") ? ("style" as const) : ("script" as const),
  }));

function LoadingGame() {
  return <p role="status" className="center">در حال بارگذاری بازی…</p>;
}

const ServerPlay = dynamic(() => import('./ServerPlay'), { loading: LoadingGame });

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement &&
  (target.tagName === "INPUT" ||
    target.tagName === "TEXTAREA" ||
    target.tagName === "SELECT" ||
    target.isContentEditable);

export default function PlayPage() {
  const [classic, setClassic] = useState(false);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  const shell = useRef<HTMLElement>(null);
  const frame = useRef<HTMLIFrameElement>(null);

  const markReadySoon = useCallback(() => {
    // The HTML shell loads before its JS bundle boots; keep the loader up
    // briefly so players do not tap a half-rendered arena.
    window.setTimeout(() => setReady(true), 700);
  }, []);

  useEffect(() => {
    const onFullChange = () =>
      setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", onFullChange);
    /* The iframe is server-rendered, so on fast loads it can finish before
       React hydrates and the onLoad prop attaches — the event is then lost
       and the loader would never clear (caught by the Chromium audit: the
       overlay intercepted page clicks). If the frame is already complete
       at mount, mark ready directly. The loader is also pointer-events:none
       as a second line of defence. */
    const doc = frame.current?.contentDocument;
    if (doc?.readyState === "complete") markReadySoon();
    return () => document.removeEventListener("fullscreenchange", onFullChange);
  }, [markReadySoon]);

  const toggleFull = useCallback(() => {
    const el = shell.current;
    if (!el) return;
    if (document.fullscreenElement === el) {
      void document.exitFullscreen().catch(() => undefined);
    } else {
      // The shell is already a fixed full-viewport layout; fullscreen mainly
      // hides browser chrome on mobile Chromium and gives the arena the
      // whole panel. Failures (e.g. iPhone Safari) leave the layout intact.
      void el.requestFullscreen().catch(() => undefined);
    }
  }, []);

  useEffect(() => {
    if (classic) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.repeat || event.metaKey || event.ctrlKey || event.altKey) return;
      if (isTypingTarget(event.target)) return;
      if (event.key === "f" || event.key === "F") toggleFull();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [classic, toggleFull]);

  if (classic) return <ServerPlay onGuest={() => setClassic(false)} />;
  return (
    <section className="local-play" ref={shell} aria-busy={!ready}>
      {preloadAssets.map((asset) => (
        <link key={asset.href} rel="preload" href={asset.href} as={asset.as} />
      ))}
      {/* عنوان صفحه بیرون از iframe است؛ بازی در سند جداگانه h1 خودش را دارد. */}
      <h1 className="sr-only">جم‌پلی — بازی و پایگاه جم لایف</h1>
      <MarketBridge onClassic={()=>setClassic(true)} />
      {!ready && (
        <p className="jp-loader" role="status">در حال لود کردن بازی و پایگاه…</p>
      )}
      {/*
        sandbox tokens were verified in real Chromium (scripts/play/audit.mjs):
        the prebuilt cityplay bundle needs allow-scripts + allow-same-origin
        (localStorage `jam.state.v1`, module chunks) and allow-forms.
        allow-top-navigation / allow-popups / allow-downloads stay OFF, so the
        frame cannot navigate the market page, open windows or download files.
        allow-same-origin + allow-scripts is the documented trade-off for a
        first-party same-origin bundle: full isolation would require serving
        the game from a separate origin, which static hosting cannot do.
      */}
      <iframe
        ref={frame}
        title="جم‌پلی"
        src={withBase(`/cityplay/index.html?v=${cityPlayVersion}`)}
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        onLoad={markReadySoon}
      />
      <button
        type="button"
        className="jp-fs"
        onClick={toggleFull}
        aria-pressed={full}
        aria-label={full ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
        title="تمام‌صفحه (F)"
      >
        {full ? <Minimize size={20} /> : <Maximize size={20} />}
      </button>
    </section>
  );
}

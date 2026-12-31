"use client";

import cityPlayManifest from "../../../public/cityplay/version.json";
import MarketBridge from "./MarketBridge";
import dynamic from "next/dynamic";
import { useEffect, useRef, useState } from "react";
import { Maximize, Minimize } from "lucide-react";
import './bridge.css';
import './header-polish.css';
import { withBase } from "@/lib/base-path";

const cityPlayVersion = cityPlayManifest.buildId;

function LoadingGame() {
  return <p role="status" className="center">در حال بارگذاری بازی…</p>;
}

const ServerPlay = dynamic(() => import('./ServerPlay'), { loading: LoadingGame });

export default function PlayPage() {
  const [classic, setClassic] = useState(false);
  const [ready, setReady] = useState(false);
  const [full, setFull] = useState(false);
  const shell = useRef<HTMLElement>(null);

  useEffect(() => {
    const onFullChange = () =>
      setFull(document.fullscreenElement === shell.current);
    document.addEventListener("fullscreenchange", onFullChange);
    return () => document.removeEventListener("fullscreenchange", onFullChange);
  }, []);

  if (classic) return <ServerPlay onGuest={() => setClassic(false)} />;
  const toggleFull = () => {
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
  };
  return (
    <section className="local-play" ref={shell} aria-busy={!ready}>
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
        title="جم‌پلی"
        src={withBase(`/cityplay/index.html?v=${cityPlayVersion}`)}
        sandbox="allow-scripts allow-same-origin allow-forms"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        onLoad={() => {
          // The HTML shell loads before its JS bundle boots; keep the loader
          // up briefly so players do not tap a half-rendered arena.
          window.setTimeout(() => setReady(true), 700);
        }}
      />
      <button
        type="button"
        className="jp-fs"
        onClick={toggleFull}
        aria-pressed={full}
        aria-label={full ? "خروج از تمام‌صفحه" : "تمام‌صفحه"}
      >
        {full ? <Minimize size={20} /> : <Maximize size={20} />}
      </button>
    </section>
  );
}

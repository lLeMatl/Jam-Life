"use client";

import cityPlayManifest from "../../../public/cityplay/version.json";
import MarketBridge from "./MarketBridge";
import dynamic from "next/dynamic";
import { useState } from 'react';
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
  if (classic) return <ServerPlay onGuest={() => setClassic(false)} />;
  return (
    <section className="local-play">
      {/* عنوان صفحه بیرون از iframe است؛ بازی در سند جداگانه h1 خودش را دارد. */}
      <h1 className="sr-only">جم‌پلی — بازی و پایگاه جم لایف</h1>
      <MarketBridge onClassic={()=>setClassic(true)} />
      <iframe title="جم‌پلی" src={withBase(`/cityplay/index.html?v=${cityPlayVersion}`)} allowFullScreen />
    </section>
  );
}

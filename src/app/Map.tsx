"use client";
import { useRef, useEffect } from "react";
import type { Shop } from "@/lib/market";
import { useMarket, type Point } from "./shared";
export default function MapView({
  shops,
  center,
  pick,
}: {
  shops: Shop[];
  center: Point | null;
  pick?: (p: Point) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const { store } = useMarket();
  const values = JSON.stringify([
    shops.map((s) => [s.id, s.lat, s.lng]),
    center,
  ]);
  useEffect(() => {
    let disposed = false,
      clear = () => {};
    import("leaflet").then((L) => {
      if (disposed || !ref.current) return;
      const map = L.map(ref.current).setView(center || [27.817, 52.326], 14);
      clear = () => {
        map.remove();
      };
      L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      if (center)
        L.circleMarker(center, { radius: 8, fillOpacity: 1 }).addTo(map);
      const coords: Point[] = [];
      for (const s of shops) {
        if (s.lat == null || s.lng == null) continue;
        const p: Point = [s.lat, s.lng];
        coords.push(p);
        const label = document.createElement("strong");
        label.innerText = s.name;
        L.circleMarker(p, { color: "#00865d", fillOpacity: 1 })
          .addTo(map)
          .bindTooltip(label, { permanent: true })
          .on("click", () => store(s));
      }
      if (coords.length && !center)
        map.fitBounds(coords, { maxZoom: 15, padding: [40, 40] });
      if (pick) map.on("click", (e) => pick([e.latlng.lat, e.latlng.lng]));
    });
    return () => {
      disposed = true;
      clear();
    };
  }, [values]);
  return <div className="map" ref={ref} dir="ltr" />;
}

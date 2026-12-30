"use client";
import { useRef, useEffect } from "react";
import type { Point } from "@/lib/location";

export type MapPlace = {
  slug: string;
  name: string;
  coords: Point;
  featured?: boolean;
};

/**
 * Interactive OpenStreetMap canvas (ported from the commerce-ecosystem
 * reference): circle markers with permanent labels, click-to-select and
 * optional click-to-pick. Tiles load from openstreetmap.org; when offline
 * the marker layer still renders, so the list beside the map stays usable.
 */
export default function LeafletMap({
  places,
  selected,
  onSelect,
  center,
  height = 360,
}: {
  places: MapPlace[];
  selected?: string;
  onSelect?: (slug: string) => void;
  center?: Point | null;
  height?: number;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const signature = JSON.stringify([
    places.map((p) => [p.slug, p.coords[0], p.coords[1]]),
    selected,
    center,
  ]);
  useEffect(() => {
    let disposed = false;
    let clear = () => {};
    import("leaflet").then((L) => {
      if (disposed || !ref.current) return;
      const map = L.map(ref.current, {
        zoomControl: true,
        attributionControl: true,
        scrollWheelZoom: false,
      }).setView(center || [27.817, 52.326], 14);
      clear = () => {
        if (degradeTimer) clearTimeout(degradeTimer);
        map.remove();
      };

      /* اگر کاشی‌های OpenStreetMap در دسترس نباشند (آفلاین، فیلتر شبکه
         یا سهمیهٔ سرور کاشی)، نقشه نباید به یک مستطیل سفید تبدیل شود:
         نشانگرها و فهرست کنارش باید همچنان خوانا و قابل استفاده بمانند.
         بنابراین بعد از چند خطای پیاپی یک پس‌زمینهٔ شبکه‌ای و یک پیام
         کوتاه نشان می‌دهیم و کاشی‌ها را دست‌نخورده می‌گذاریم تا اگر
         شبکه برگشت، خودشان جای پیام را بگیرند. */
      let tileErrors = 0;
      let tileLoaded = false;
      let degradeTimer: ReturnType<typeof setTimeout> | undefined;
      const stage = ref.current;
      /* پیام بیرون از بوم نقشه و بالای آن می‌نشیند تا روی برچسب نشانگرها نیفتد. */
      const shell = stage.parentElement;
      const degrade = () => {
        if (tileLoaded || !stage || !shell) return;
        stage.classList.add("jam-leaflet--offline");
        if (shell.querySelector(".jam-map-note")) return;
        const note = document.createElement("p");
        note.className = "jam-map-note";
        note.dir = "rtl";
        note.setAttribute("role", "status");
        note.textContent =
          "کاشی‌های آنلاین نقشه بارگذاری نشد؛ نشانگرها و فهرست فروشگاه‌ها کار می‌کنند.";
        shell.insertBefore(note, stage);
      };

      const tiles = L.tileLayer("https://tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap contributors",
        maxZoom: 19,
      }).addTo(map);
      tiles.on("tileload", () => {
        tileLoaded = true;
        if (degradeTimer) {
          clearTimeout(degradeTimer);
          degradeTimer = undefined;
        }
        stage?.classList.remove("jam-leaflet--offline");
        shell?.querySelector(".jam-map-note")?.remove();
      });
      tiles.on("tileerror", () => {
        tileErrors += 1;
        if (tileErrors < 4 || degradeTimer || tileLoaded) return;
        degradeTimer = setTimeout(degrade, 1500);
      });
      if (center)
        L.circleMarker(center, { radius: 8, fillOpacity: 1 }).addTo(map);
      const coords: [number, number][] = [];
      for (const p of places) {
        if (!Number.isFinite(p.coords[0]) || !Number.isFinite(p.coords[1]))
          continue;
        coords.push([p.coords[0], p.coords[1]]);
        const active = p.slug === selected;
        const label = document.createElement("strong");
        label.innerText = (p.featured ? "★ " : "") + p.name;
        L.circleMarker([p.coords[0], p.coords[1]], {
          radius: active ? 10 : 7,
          color: active ? "#006B49" : "#007A56",
          weight: active ? 3 : 2,
          fillOpacity: 1,
        })
          .addTo(map)
          .bindTooltip(label, {
            permanent: true,
            direction: "top",
            offset: [0, -8],
          })
          .on("click", () => onSelect?.(p.slug));
      }
      if (coords.length && !center)
        map.fitBounds(coords, { maxZoom: 15, padding: [40, 40] });
      else if (selected) {
        const p = places.find((x) => x.slug === selected);
        if (p)
          map.setView([p.coords[0], p.coords[1]], Math.max(map.getZoom(), 15));
      }
    });
    return () => {
      disposed = true;
      clear();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [signature]);
  return (
    <div className="jam-map-shell">
      <div
        ref={ref}
        dir="ltr"
        className="jam-leaflet"
        style={{
          width: "100%",
          height,
          position: "relative",
          borderRadius: 18,
          marginBlock: 15,
          zIndex: 0,
        }}
        aria-label="نقشه تعاملی فروشگاه‌های جم"
      />
    </div>
  );
}

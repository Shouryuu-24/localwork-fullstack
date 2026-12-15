"use client";

import React, { useEffect, useRef, useState } from "react";

export interface MapCafeItem {
  id: string;
  name: string;
  city: string;
  area?: string;
  wifi?: number;
  wifiSpeed?: number;
  openTime?: string;
  closeTime?: string;
  lat?: number | null;
  lng?: number | null;
}

const CITY_COORDS: Record<string, [number, number]> = {
  Jakarta: [-6.2088, 106.8456],
  Bandung: [-6.9175, 107.6191],
  Yogyakarta: [-7.7956, 110.3695],
  Surabaya: [-7.2575, 112.7521],
  Bali: [-8.65, 115.2167],
  Malang: [-7.9666, 112.6326],
  Semarang: [-6.9667, 110.4167],
  Solo: [-7.5755, 110.8243],
  Medan: [3.5952, 98.6722],
  Makassar: [-5.1477, 119.4327],
  Bogor: [-6.5971, 106.806],
  Depok: [-6.4025, 106.7942],
  Tangerang: [-6.1783, 106.6319],
};

function getCafeCoords(cafe: MapCafeItem, idx: number): [number, number] {
  if (typeof cafe.lat === "number" && typeof cafe.lng === "number" && !Number.isNaN(cafe.lat) && !Number.isNaN(cafe.lng)) {
    return [cafe.lat, cafe.lng];
  }
  const base = CITY_COORDS[cafe.city] || [-6.2088, 106.8456];
  const offsetLat = ((idx % 5) - 2) * 0.0085;
  const offsetLng = (((idx * 3) % 5) - 2) * 0.0085;
  return [base[0] + offsetLat, base[1] + offsetLng];
}

export default function CafeMap({
  cafes,
  onSelectCafe,
}: {
  cafes: MapCafeItem[];
  onSelectCafe: (cafe: MapCafeItem) => void;
}) {
  const mapRef = useRef<HTMLDivElement | null>(null);
  const instanceRef = useRef<unknown>(null);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (typeof window === "undefined") return;

    if (!document.getElementById("leaflet-css")) {
      const link = document.createElement("link");
      link.id = "leaflet-css";
      link.rel = "stylesheet";
      link.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
      document.head.appendChild(link);
    }

    const w = window as unknown as { L?: unknown };
    if (w.L) {
      setReady(true);
      return;
    }

    const existingScript = document.getElementById("leaflet-js") as HTMLScriptElement | null;
    if (existingScript) {
      existingScript.addEventListener("load", () => setReady(true));
      return;
    }

    const script = document.createElement("script");
    script.id = "leaflet-js";
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.async = true;
    script.onload = () => setReady(true);
    document.body.appendChild(script);
  }, []);

  useEffect(() => {
    if (!ready || !mapRef.current) return;
    // eslint-disable-next-line @typescript-eslint/no-explicit-any
    const L = (window as any).L;
    if (!L) return;

    if (instanceRef.current) {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (instanceRef.current as any).remove();
      instanceRef.current = null;
    }

    const firstCoords = cafes.length > 0 ? getCafeCoords(cafes[0], 0) : [-6.2088, 106.8456];
    const map = L.map(mapRef.current).setView(firstCoords, cafes.length > 1 ? 6 : 13);
    instanceRef.current = map;

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      className: 'dark-osm-tiles',
      attribution: "&copy; OpenStreetMap &copy; CARTO",
      maxZoom: 19,
    }).addTo(map);

    const bounds: [number, number][] = [];

    cafes.forEach((cafe, idx) => {
      const coords = getCafeCoords(cafe, idx);
      bounds.push(coords);

      const marker = L.circleMarker(coords, {
        radius: 9,
        fillColor: "#f59e0b",
        color: "#0a0a0a",
        weight: 2,
        opacity: 1,
        fillOpacity: 0.95,
      }).addTo(map);

      const popupEl = document.createElement("div");
      popupEl.style.fontFamily = "system-ui, sans-serif";
      popupEl.style.minWidth = "170px";
      popupEl.innerHTML = `
        <div style="font-weight:700;font-size:13px;color:#111;margin-bottom:2px;">${cafe.name.replace(/</g, "&lt;")}</div>
        <div style="font-size:11px;color:#555;margin-bottom:6px;">${cafe.city}${cafe.area ? " • " + cafe.area.replace(/</g, "&lt;") : ""}${(cafe.wifiSpeed ?? cafe.wifi) ? " • WiFi " + (cafe.wifiSpeed ?? cafe.wifi) + " Mbps" : ""}</div>
      `;
      const btn = document.createElement("button");
      btn.textContent = "Lihat Detail →";
      btn.style.cssText = "background:#0a0a0a;color:#fff;border:none;padding:5px 10px;border-radius:6px;font-size:11px;font-weight:600;cursor:pointer;width:100%;";
      btn.onclick = () => onSelectCafe(cafe);
      popupEl.appendChild(btn);

      marker.bindPopup(popupEl);
    });

    if (bounds.length > 1) {
      map.fitBounds(bounds, { padding: [40, 40], maxZoom: 13 });
    }

    return () => {
      if (instanceRef.current) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        (instanceRef.current as any).remove();
        instanceRef.current = null;
      }
    };
  }, [ready, cafes, onSelectCafe]);

  return (
    <div className="w-full rounded-2xl border border-zinc-800 bg-zinc-950 overflow-hidden shadow-xl">
      <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between text-xs text-zinc-400">
        <span>Peta Sebaran Kafe ({cafes.length} lokasi tampil)</span>
        <span className="text-amber-400 font-medium">Klik titik kuning untuk detail WiFi &amp; colokan</span>
      </div>
      <div ref={mapRef} className="w-full h-[460px] z-0" />
    </div>
  );
}
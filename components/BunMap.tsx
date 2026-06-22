"use client";

import { useEffect, useMemo, useRef } from "react";
import L, { type LatLngBoundsExpression, type LayerGroup, type Map as LeafletMap } from "leaflet";
import type { BunEntry, RecommendedSpot } from "@/lib/types";
import { ratingLabels, type RatingKey } from "@/lib/types";

type BunMapProps = {
  recommendedSpots: RecommendedSpot[];
  entries: BunEntry[];
  onRateSpot: (spot: RecommendedSpot) => void;
};

const hongKongCenter: [number, number] = [22.3027, 114.1772];

function escapeHtml(value: string) {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function strongestCategory(entry: BunEntry) {
  return (Object.entries(entry.ratings) as [RatingKey, number][])
    .sort((a, b) => b[1] - a[1])[0][0];
}

function getRecommendationNote(spot: RecommendedSpot) {
  return spot.note || spot.annasNote || "Anna says this stop belongs on Kohei's bun map.";
}

function visitedPopup(entry: BunEntry) {
  const strongest = strongestCategory(entry);
  const photo = entry.photoDataUrl
    ? `<img src="${entry.photoDataUrl}" alt="${escapeHtml(entry.placeName)}" style="width:100%;height:105px;object-fit:cover;border-radius:14px;margin:6px 0;" />`
    : `<div style="display:grid;place-items:center;height:86px;border-radius:14px;background:#fff4c7;margin:6px 0;"><img src="/kohei1.png" alt="Kohei's quest mascot" style="height:70px;width:70px;object-fit:contain;" /></div>`;

  return `
    <div class="bun-popup">
      <h3>${escapeHtml(entry.placeName)}</h3>
      ${photo}
      <p><strong>Overall:</strong> ${entry.overallScore.toFixed(1)} / 5</p>
      <p><strong>Strongest:</strong> ${escapeHtml(ratingLabels[strongest])}</p>
      <p><strong>Visited:</strong> ${escapeHtml(entry.dateVisited)}</p>
      <p>${escapeHtml(entry.notes || "No field notes yet.")}</p>
      <p><strong>Award:</strong> ${escapeHtml(entry.award || "Quest contender")}</p>
    </div>
  `;
}

function recommendedPopup(spot: RecommendedSpot) {
  const whyPicked = spot.whyIPickedIt
    ? `<p><strong>Why this pick:</strong> ${escapeHtml(spot.whyIPickedIt)}</p>`
    : "";

  return `
    <div class="bun-popup">
      <h3>${escapeHtml(spot.name)}</h3>
      <p><strong>${escapeHtml(spot.district)}</strong></p>
      <p>${escapeHtml(spot.tag)}</p>
      <p><strong>Anna says:</strong> ${escapeHtml(getRecommendationNote(spot))}</p>
      ${whyPicked}
      <button type="button" data-rate-spot="${escapeHtml(spot.id)}">Rate this bun</button>
    </div>
  `;
}

export default function BunMap({ recommendedSpots, entries, onRateSpot }: BunMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<LeafletMap | null>(null);
  const layerRef = useRef<LayerGroup | null>(null);

  const spotById = useMemo(
    () => new Map(recommendedSpots.map((spot) => [spot.id, spot])),
    [recommendedSpots]
  );

  useEffect(() => {
    if (!containerRef.current || mapRef.current) {
      return;
    }

    const map = L.map(containerRef.current, {
      center: hongKongCenter,
      zoom: 12,
      scrollWheelZoom: false
    });

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
    }).addTo(map);

    layerRef.current = L.layerGroup().addTo(map);
    mapRef.current = map;

    return () => {
      map.remove();
      mapRef.current = null;
      layerRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    const layer = layerRef.current;

    if (!map || !layer) {
      return;
    }

    layer.clearLayers();

    const recommendedIcon = L.divIcon({
      className: "",
      html: '<div class="quest-pin"><img src="/kohei1.png" alt="" /></div>',
      iconSize: [38, 38],
      iconAnchor: [19, 38],
      popupAnchor: [0, -38]
    });

    const visitedIcon = L.divIcon({
      className: "",
      html: '<div class="visited-pin"><span>🏆</span></div>',
      iconSize: [38, 38],
      iconAnchor: [19, 38],
      popupAnchor: [0, -38]
    });

    const points: [number, number][] = [];

    recommendedSpots.forEach((spot) => {
      points.push([spot.latitude, spot.longitude]);
      L.marker([spot.latitude, spot.longitude], { icon: recommendedIcon })
        .bindPopup(recommendedPopup(spot))
        .addTo(layer);
    });

    entries.forEach((entry) => {
      if (typeof entry.latitude !== "number" || typeof entry.longitude !== "number") {
        return;
      }

      points.push([entry.latitude, entry.longitude]);
      L.marker([entry.latitude, entry.longitude], { icon: visitedIcon })
        .bindPopup(visitedPopup(entry))
        .addTo(layer);
    });

    if (points.length > 1) {
      map.fitBounds(points as LatLngBoundsExpression, { padding: [28, 28], maxZoom: 14 });
    } else {
      map.setView(hongKongCenter, 12);
    }
  }, [entries, recommendedSpots]);

  useEffect(() => {
    const map = mapRef.current;

    if (!map) {
      return;
    }

    const handlePopupOpen = () => {
      const buttons = document.querySelectorAll<HTMLButtonElement>("[data-rate-spot]");
      buttons.forEach((button) => {
        button.addEventListener("click", () => {
          const spot = spotById.get(button.dataset.rateSpot || "");
          if (spot) {
            onRateSpot(spot);
          }
        });
      });
    };

    map.on("popupopen", handlePopupOpen);

    return () => {
      map.off("popupopen", handlePopupOpen);
    };
  }, [onRateSpot, spotById]);

  return <div ref={containerRef} className="h-[420px] min-h-[62vh] w-full" aria-label="Hong Kong bun quest map" />;
}

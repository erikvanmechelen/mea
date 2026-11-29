import { useEffect, useRef } from "react";
import maplibregl from "maplibre-gl";
import "maplibre-gl/dist/maplibre-gl.css";
import { MN_OVERVIEW } from "../lib/camera.js";
import { leadPins, tierColor } from "../lib/leads.js";
import { publicUrl } from "../lib/publicUrl.js";

const STYLE = "https://tiles.openfreemap.org/styles/dark";
const GEO_URL = publicUrl("/geo/mn-counties.json");

export default function HealthMap({
  countiesByFips,
  bandById,
  selectedFips,
  onSelectCounty,
  hopeful,
  leadsData,
}) {
  const containerRef = useRef(null);
  const mapRef = useRef(null);
  const readyRef = useRef(false);
  const markersRef = useRef([]);
  const onSelectRef = useRef(onSelectCounty);
  const countiesRef = useRef(countiesByFips);
  const bandsRef = useRef(bandById);
  const leadsRef = useRef(leadsData);

  useEffect(() => {
    onSelectRef.current = onSelectCounty;
  }, [onSelectCounty]);
  useEffect(() => {
    countiesRef.current = countiesByFips;
  }, [countiesByFips]);
  useEffect(() => {
    bandsRef.current = bandById;
  }, [bandById]);
  useEffect(() => {
    leadsRef.current = leadsData;
  }, [leadsData]);

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: STYLE,
      center: MN_OVERVIEW.center,
      zoom: 5.6,
      pitch: 0,
      bearing: 0,
      attributionControl: true,
      maxPitch: 0,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), "bottom-left");
    mapRef.current = map;

    map.on("load", async () => {
      const geo = await fetch(GEO_URL).then((r) => r.json());
      const counties = countiesRef.current;
      const bands = bandsRef.current;
      const leads = leadsRef.current;

      for (const f of geo.features) {
        const fips = String(f.properties.fips || f.id);
        const county = counties[fips];
        f.id = Number(fips);
        f.properties.fips = fips;
        f.properties.health_band = county?.band ?? "critical";
        f.properties.health_score = county?.score != null ? county.score : -1;
        f.properties.wins = county?.wins ?? 0;
        f.properties.lead_count = leads?.countByCounty?.[county?.name] ?? 0;
        f.properties.county_name = county?.name ?? f.properties.name;
      }

      map.addSource("mn-counties", {
        type: "geojson",
        data: geo,
        promoteId: "fips",
      });

      const match = ["match", ["get", "health_band"]];
      for (const [id, meta] of Object.entries(bands)) {
        match.push(id, meta.color);
      }
      match.push("rgba(70,80,90,0.4)");

      map.addLayer({
        id: "county-fill",
        type: "fill",
        source: "mn-counties",
        paint: {
          "fill-color": match,
          "fill-opacity": [
            "case",
            ["boolean", ["feature-state", "hover"], false],
            0.92,
            0.68,
          ],
        },
      });

      map.addLayer({
        id: "county-outline",
        type: "line",
        source: "mn-counties",
        paint: {
          "line-color": "rgba(220, 235, 240, 0.35)",
          "line-width": 0.8,
        },
      });

      map.addLayer({
        id: "county-selected",
        type: "line",
        source: "mn-counties",
        paint: {
          "line-color": "#e8f7ff",
          "line-width": 2.4,
        },
        filter: ["==", ["get", "fips"], ""],
      });

      let hovered = null;
      map.on("mousemove", "county-fill", (e) => {
        map.getCanvas().style.cursor = "pointer";
        if (!e.features?.length) return;
        const id = e.features[0].id;
        if (hovered != null && hovered !== id) {
          map.setFeatureState({ source: "mn-counties", id: hovered }, { hover: false });
        }
        hovered = id;
        map.setFeatureState({ source: "mn-counties", id }, { hover: true });
      });
      map.on("mouseleave", "county-fill", () => {
        map.getCanvas().style.cursor = "";
        if (hovered != null) {
          map.setFeatureState({ source: "mn-counties", id: hovered }, { hover: false });
          hovered = null;
        }
      });
      map.on("click", "county-fill", (e) => {
        const f = e.features?.[0];
        if (!f) return;
        const fips = String(f.properties.fips);
        onSelectRef.current?.(fips, countiesRef.current[fips] ?? null);
      });

      // SIM lead pins (complementary layer)
      placeLeadMarkers(map, leads, null);

      readyRef.current = true;
      const sel = mapRef.current?._pendingFips;
      if (sel) {
        map.setFilter("county-selected", ["==", ["get", "fips"], sel]);
      }
    });

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
      readyRef.current = false;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map) return;
    map._pendingFips = selectedFips;
    if (!readyRef.current || !map.getLayer("county-selected")) return;
    map.setFilter("county-selected", ["==", ["get", "fips"], selectedFips ?? ""]);

    const countyName = selectedFips
      ? countiesRef.current[selectedFips]?.name
      : null;
    placeLeadMarkers(map, leadsRef.current, countyName);
  }, [selectedFips]);

  function placeLeadMarkers(map, leads, countyName) {
    markersRef.current.forEach((m) => m.remove());
    markersRef.current = [];
    if (!leads) return;

    const pins = leadPins(leads, {
      countyName: countyName || null,
      includeParty: false,
    });

    for (const g of pins) {
      const color = tierColor(leads, g.bestTier);
      const size = g.leads.length > 1 ? 22 : 14;
      const el = document.createElement("button");
      el.type = "button";
      el.className = "health-lead-pin";
      el.title = `${g.names.join(" / ")} — ${g.leads.length} lead${g.leads.length > 1 ? "s" : ""}`;
      el.setAttribute("aria-label", el.title);
      el.style.cssText = [
        `width:${size}px`,
        `height:${size}px`,
        "border-radius:50%",
        "border:2px solid #fff",
        `background:${color}`,
        "box-shadow:0 1px 4px rgba(0,0,0,0.45)",
        "cursor:pointer",
        "padding:0",
        "color:#fff",
        "font:700 10px/1 system-ui,sans-serif",
        "display:flex",
        "align-items:center",
        "justify-content:center",
      ].join(";");
      if (g.leads.length > 1) el.textContent = String(g.leads.length);

      el.addEventListener("click", (ev) => {
        ev.stopPropagation();
        // Select the county for this pin so the panel shows leads
        const county = Object.values(countiesRef.current).find(
          (c) => c.name === g.county,
        );
        if (county) onSelectRef.current?.(county.fips, county);
      });

      const marker = new maplibregl.Marker({ element: el })
        .setLngLat([g.lng, g.lat])
        .addTo(map);
      markersRef.current.push(marker);
    }
  }

  return (
    <div
      className={`map-stage health-map${hopeful ? " health-map--hopeful" : ""}`}
      ref={containerRef}
    />
  );
}

import { useCallback, useMemo, useState } from "react";
import { loadContent, mediaForNode } from "./lib/content.js";
import { loadHealth, isHopefulBand } from "./lib/health.js";
import { loadLeads } from "./lib/leads.js";
import MapStage from "./components/MapStage.jsx";
import HudChrome from "./components/HudChrome.jsx";
import LeaderLine from "./components/LeaderLine.jsx";
import NodeSidebar from "./components/NodeSidebar.jsx";
import UploadRequestForm from "./components/UploadRequestForm.jsx";
import SlideshowView from "./components/SlideshowView.jsx";
import ViewModeToggle from "./components/ViewModeToggle.jsx";
import HealthMap from "./components/HealthMap.jsx";
import HealthPanel from "./components/HealthPanel.jsx";

const content = loadContent();
const health = loadHealth();
const leadsData = loadLeads();

function readInitialMode() {
  try {
    const q = new URLSearchParams(window.location.search).get("view");
    if (q === "slideshow" || q === "slides") return "slideshow";
    if (q === "health" || q === "choropleth") return "health";
    if (q === "map") return "map";
  } catch {
    /* ignore */
  }
  return "map";
}

export default function App() {
  const { story, chapterNodes, places, placesById, mediaById } = content;
  const [mode, setMode] = useState(readInitialMode);
  const [chapterIndex, setChapterIndex] = useState(0);
  const [teaser, setTeaser] = useState(null);
  const [introToken, setIntroToken] = useState(0);
  const [introDone, setIntroDone] = useState(false);
  const [healthFips, setHealthFips] = useState(null);
  const [healthMuni, setHealthMuni] = useState(null);

  const activeNode = chapterNodes[chapterIndex] ?? null;
  const activePlace = activeNode ? placesById[activeNode.placeId] : null;
  const mediaItems = useMemo(
    () => mediaForNode(activeNode, mediaById),
    [activeNode, mediaById],
  );

  const selectedCounty = healthFips ? health.countiesByFips[healthFips] : null;
  const healthHopeful = isHopefulBand(selectedCounty?.band) || isHopefulBand(healthMuni?.band);

  const goPrev = useCallback(() => {
    setChapterIndex((i) => Math.max(0, i - 1));
    setTeaser(null);
  }, []);

  const goNext = useCallback(() => {
    setChapterIndex((i) => Math.min(chapterNodes.length - 1, i + 1));
    setTeaser(null);
  }, [chapterNodes.length]);

  const goJump = useCallback((i) => {
    setChapterIndex(i);
    setTeaser(null);
  }, []);

  const onIntroComplete = useCallback(() => setIntroDone(true), []);

  const onReplayIntro = useCallback(() => {
    setTeaser(null);
    setIntroDone(false);
    setChapterIndex(0);
    queueMicrotask(() => setIntroToken((t) => t + 1));
  }, []);

  const onModeChange = useCallback((next) => {
    setMode(next);
    try {
      const url = new URL(window.location.href);
      url.searchParams.set("view", next);
      window.history.replaceState({}, "", url);
    } catch {
      /* ignore */
    }
  }, []);

  const onSelectCounty = useCallback((fips) => {
    setHealthFips(fips);
    setHealthMuni(null);
  }, []);

  const onClearCounty = useCallback(() => {
    setHealthFips(null);
    setHealthMuni(null);
  }, []);

  function onSelectPlace(place) {
    if (place.pinStatus === "story") {
      const idx = chapterNodes.findIndex((n) => n.placeId === place.id);
      if (idx >= 0) setChapterIndex(idx);
      setTeaser(null);
      return;
    }
    setTeaser(place);
  }

  const shellClass = [
    "app-shell",
    `app-shell--${mode}`,
    mode === "health" && healthHopeful ? "app-shell--hopeful" : "",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={shellClass}>
      <ViewModeToggle mode={mode} onChange={onModeChange} />

      {mode === "slideshow" ? (
        <SlideshowView
          story={story}
          node={activeNode}
          place={activePlace}
          chapterIndex={chapterIndex}
          chapterTotal={chapterNodes.length}
          onPrev={goPrev}
          onNext={goNext}
          onJump={goJump}
        />
      ) : mode === "health" ? (
        <>
          <HealthMap
            countiesByFips={health.countiesByFips}
            bandById={health.bandById}
            selectedFips={healthFips}
            onSelectCounty={onSelectCounty}
            hopeful={healthHopeful}
            leadsData={leadsData}
          />
          <div className="hud hud--health">
            <HealthPanel
              health={health}
              leadsData={leadsData}
              county={selectedCounty}
              selectedMuni={healthMuni}
              onSelectMuni={setHealthMuni}
              onClear={onClearCounty}
            />
          </div>
        </>
      ) : (
        <>
          <MapStage
            places={places}
            placesById={placesById}
            activeNode={activeNode}
            onSelectPlace={onSelectPlace}
            introToken={introToken}
            onIntroComplete={onIntroComplete}
          />

          <div className="hud">
            <LeaderLine />
            <HudChrome
              story={story}
              chapterIndex={chapterIndex}
              chapterTotal={chapterNodes.length}
              onPrev={goPrev}
              onNext={goNext}
              introDone={introDone}
              onReplayIntro={onReplayIntro}
            />

            <NodeSidebar
              key={activeNode?.id ?? "empty"}
              node={activeNode}
              place={activePlace}
              mediaItems={mediaItems}
              chapterIndex={chapterIndex}
              chapterTotal={chapterNodes.length}
              onPrev={goPrev}
              onNext={goNext}
            />

            {teaser ? (
              <div className="teaser-chip" role="status">
                <strong>{teaser.name}</strong> — {teaser.summary}{" "}
                <button
                  type="button"
                  className="ghost-btn"
                  style={{ marginLeft: "0.5rem" }}
                  onClick={() => setTeaser(null)}
                >
                  Dismiss
                </button>
              </div>
            ) : null}

            <UploadRequestForm defaultPlace={activePlace} />
          </div>
        </>
      )}
    </div>
  );
}

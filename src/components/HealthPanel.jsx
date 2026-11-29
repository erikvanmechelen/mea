import { useState } from "react";
import {
  countyNextLevers,
  isHopefulBand,
  nextLevers,
  statusLabel,
  storiesNearby,
} from "../lib/health.js";
import { leadsForCounty, tierColor, tierLabel } from "../lib/leads.js";

export default function HealthPanel({
  health,
  leadsData,
  county,
  selectedMuni,
  onSelectMuni,
  onClear,
}) {
  const [size, setSize] = useState("normal"); // normal | expanded
  const sizeClass = size === "expanded" ? " health-panel--expanded" : "";

  if (!county) {
    return (
      <aside
        className={`health-panel health-panel--empty${sizeClass}`}
        aria-label="Election health"
      >
        <PanelSizeToolbar size={size} onChange={setSize} />
        <p className="health-kicker">Election health</p>
        <h2>Minnesota counties</h2>
        <p className="health-lead">
          Click a county to see local health, how you can help, completed stories, and sourced leads.
        </p>
        <CompletedStories stories={health.stories} />
        <LeadsOverview leadsData={leadsData} />
        <p className="health-footnote">
          Scores use draft weights. Leads from{" "}
          <a href={leadsData.sourceUrl} target="_blank" rel="noreferrer">
            {leadsData.sourceTitle}
          </a>
          .
        </p>
      </aside>
    );
  }

  const hopeful = isHopefulBand(county.band);
  const munis = county.municipalities ?? [];
  const stories = storiesNearby(
    health.stories,
    county.name,
    munis.map((m) => m.name),
  );
  const help = countyNextLevers(county, health.leversById);
  const countyLeads = leadsForCounty(leadsData, county.name, {
    includeStatewide: true,
    includeParty: false,
  });
  const localLeads = countyLeads.filter((l) => (l.counties ?? []).includes(county.name));
  const statewideLeads = countyLeads.filter((l) => l.statewide && !(l.counties ?? []).includes(county.name));

  return (
    <aside
      className={`health-panel${hopeful ? " health-panel--hopeful" : ""}${sizeClass}`}
      aria-label={`${county.name} County election health`}
    >
      <div className="health-panel-top">
        <div className="health-panel-top-row">
          <button type="button" className="ghost-btn" onClick={onClear}>
            ← All counties
          </button>
          <PanelSizeToolbar size={size} onChange={setSize} />
        </div>
        <p className="health-kicker">County</p>
        <h2>{county.name}</h2>
        <HealthScore score={county.score} band={county.band} hopeful={hopeful} />
        {hopeful ? (
          <p className="health-hope">
            This county is moving toward a calmer day — local options in place, less need to fight.
          </p>
        ) : (
          <p className="health-lead">
            {county.wins
              ? `${county.wins} place${county.wins === 1 ? "" : "s"} already acted. Others can still choose.`
              : "No seeded local wins yet — the options below are open under current law."}
          </p>
        )}
        {localLeads.length ? (
          <p className="health-lead-chip">
            {localLeads.length} sourced lead{localLeads.length === 1 ? "" : "s"} in this county
          </p>
        ) : null}
      </div>

      <section className="health-section">
        <h3>How you can help</h3>
        <p className="health-section-lead">
          Next applicable levers for this county. Start with one resolution at{" "}
          <a href={health.meta.localUrl} target="_blank" rel="noreferrer">
            projectminnesota.com/local
          </a>
          .
        </p>
        <ul className="health-help-list">
          {help.map((L) => (
            <li key={L.id}>
              <span className="health-help-label">{L.label}</span>
              {L.places != null ? (
                <span className="health-help-meta">{L.places} places open</span>
              ) : (
                <span className="health-help-meta">{statusLabel(L.status)}</span>
              )}
            </li>
          ))}
        </ul>
      </section>

      <section className="health-section">
        <h3>Stories nearby</h3>
        {stories.length ? (
          <ul className="health-story-list">
            {stories.map((s) => (
              <li key={s.id}>
                <a href={s.href} target="_blank" rel="noreferrer">
                  {s.title}
                </a>
                <span className={`health-story-status health-story-status--${s.status}`}>
                  {s.status === "completed" ? "Completed" : "Ongoing"}
                </span>
                <p>{s.summary}</p>
                {s.whyItMatters ? (
                  <p className="health-story-why">{s.whyItMatters}</p>
                ) : null}
              </li>
            ))}
          </ul>
        ) : (
          <p className="health-section-lead">
            No completed stories seeded for this county yet. Browse statewide inspiration on the map overview.
          </p>
        )}
      </section>

      <LeadsSection
        leadsData={leadsData}
        localLeads={localLeads}
        statewideLeads={statewideLeads}
        countyName={county.name}
      />

      <section className="health-section">
        <h3>Municipalities</h3>
        <p className="health-section-lead">
          {munis.length} places · click for levers
        </p>
        <ul className="health-muni-list">
          {munis.map((m) => (
            <li key={`${m.county}-${m.name}`}>
              <button
                type="button"
                className={
                  selectedMuni?.name === m.name ? "health-muni is-active" : "health-muni"
                }
                onClick={() => onSelectMuni(m)}
              >
                <span className="health-muni-name">
                  {m.name}
                  <em>{m.type}</em>
                </span>
                <span className={`health-band-chip health-band-chip--${m.band ?? "critical"}`}>
                  {m.score != null ? m.score : "—"}
                </span>
              </button>
            </li>
          ))}
        </ul>
      </section>

      {selectedMuni ? (
        <MuniDetail
          muni={selectedMuni}
          health={health}
          onClose={() => onSelectMuni(null)}
        />
      ) : null}
    </aside>
  );
}

function PanelSizeToolbar({ size, onChange }) {
  const expanded = size === "expanded";
  return (
    <div className="health-panel-tools" role="group" aria-label="Panel size">
      {expanded ? (
        <button
          type="button"
          className="ghost-btn health-panel-size-btn"
          aria-pressed="true"
          title="Return to normal sidebar width"
          onClick={() => onChange("normal")}
        >
          Collapse
        </button>
      ) : (
        <button
          type="button"
          className="ghost-btn health-panel-size-btn"
          aria-pressed="false"
          title="Expand panel toward full screen"
          onClick={() => onChange("expanded")}
        >
          Expand
        </button>
      )}
    </div>
  );
}

function HealthScore({ score, band, hopeful }) {
  return (
    <div className={`health-score${hopeful ? " health-score--hopeful" : ""}`}>
      <span className="health-score-num">{score != null ? score : "—"}</span>
      <span className={`health-band-chip health-band-chip--${band ?? "critical"}`}>
        {band ?? "unknown"}
      </span>
    </div>
  );
}

function MuniDetail({ muni, health, onClose }) {
  const help = nextLevers(muni, health.leversById);
  const hopeful = isHopefulBand(muni.band);
  return (
    <div className={`health-muni-detail${hopeful ? " health-muni-detail--hopeful" : ""}`}>
      <div className="health-muni-detail-head">
        <h3>{muni.name}</h3>
        <button type="button" className="ghost-btn" onClick={onClose}>
          Close
        </button>
      </div>
      <HealthScore score={muni.score} band={muni.band} hopeful={hopeful} />
      <ul className="health-lever-lights">
        {Object.entries(muni.levers).map(([id, L]) => {
          const meta = health.leversById[id];
          return (
            <li key={id} className={`lever-light lever-light--${L.status}`}>
              <span className="lever-dot" aria-hidden />
              <span>
                {meta?.label ?? id}
                <em>{statusLabel(L.status)}</em>
              </span>
            </li>
          );
        })}
      </ul>
      {help.length ? (
        <>
          <h4>How you can help here</h4>
          <ul className="health-help-list">
            {help.map((L) => (
              <li key={L.id}>
                <a href={L.localUrl} target="_blank" rel="noreferrer">
                  {L.label}
                </a>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <p className="health-hope">Key local options are already in motion here.</p>
      )}
    </div>
  );
}

function CompletedStories({ stories }) {
  const done = stories.filter((s) => s.status === "completed");
  return (
    <section className="health-section">
      <h3>Completed stories</h3>
      <p className="health-section-lead">
        Real places that already chose — inspiration before you open a county.
      </p>
      <ul className="health-story-list">
        {done.map((s) => (
          <li key={s.id}>
            <a href={s.href} target="_blank" rel="noreferrer">
              {s.title}
            </a>
            <span className="health-story-status health-story-status--completed">Completed</span>
            <p>{s.subtitle}</p>
            {s.whyItMatters ? (
              <p className="health-story-why">{s.whyItMatters}</p>
            ) : null}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LeadsOverview({ leadsData }) {
  return (
    <section className="health-section">
      <h3>Sourced leads</h3>
      <p className="health-section-lead">
        Colored pins on the map are from the October 2026 Selections lead map ({leadsData.leadCount}{" "}
        leads). Click a pin or county to read them.{" "}
        <a href={leadsData.sourceUrl} target="_blank" rel="noreferrer">
          Full source map
        </a>
      </p>
      <ul className="health-tier-legend">
        {leadsData.tiers.map((t) => (
          <li key={t.id}>
            <span className="sim-dot" style={{ background: t.color }} aria-hidden />
            {t.label}
          </li>
        ))}
      </ul>
    </section>
  );
}

function LeadsSection({ leadsData, localLeads, statewideLeads, countyName }) {
  return (
    <section className="health-section health-section--leads">
      <h3>Leads in {countyName}</h3>
      <p className="health-section-lead">
        Sourced claims from{" "}
        <a href={leadsData.sourceUrl} target="_blank" rel="noreferrer">
          SIM Lead Map · {leadsData.edition}
        </a>
        . Entries are evidence-tiered — not accusations.
      </p>
      {localLeads.length ? (
        <ul className="health-lead-list">
          {localLeads.map((l) => (
            <LeadCard key={l.id} lead={l} leadsData={leadsData} />
          ))}
        </ul>
      ) : (
        <p className="health-section-lead">No county-specific leads pinned here yet.</p>
      )}
      {statewideLeads.length ? (
        <details className="health-statewide-leads">
          <summary>Statewide / SOS leads also relevant ({statewideLeads.length})</summary>
          <ul className="health-lead-list">
            {statewideLeads.slice(0, 6).map((l) => (
              <LeadCard key={l.id} lead={l} leadsData={leadsData} compact />
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}

function LeadCard({ lead, leadsData, compact = false }) {
  const color = tierColor(leadsData, lead.tier);
  const label = tierLabel(leadsData, lead.tier);
  const href = lead.sources?.[0];
  return (
    <li className={`health-lead-card${compact ? " health-lead-card--compact" : ""}`}>
      <div className="health-lead-card-head">
        <span className="sim-dot" style={{ background: color }} title={label} aria-hidden />
        <span className="health-lead-id">{lead.id}</span>
        <span className="health-lead-tier">{label}</span>
        <span className="health-lead-years">{lead.years}</span>
      </div>
      <p className="health-lead-title">
        {href ? (
          <a href={href} target="_blank" rel="noreferrer">
            {lead.title}
          </a>
        ) : (
          lead.title
        )}
      </p>
      {!compact && lead.claim ? <p className="health-lead-claim">{lead.claim}</p> : null}
      {!compact && lead.note ? <p className="health-lead-note">{lead.note}</p> : null}
    </li>
  );
}

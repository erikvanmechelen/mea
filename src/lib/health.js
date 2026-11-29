import raw from "../../content/election-health.json";

const STATUS_FROM_CODE = raw.statusCodes ?? {
  n: "not_started",
  i: "in_conversation",
  p: "passed",
  d: "implemented",
  k: "blocked",
  x: "na",
};

const TYPE_FROM_INITIAL = {
  c: "city",
  t: "township",
  u: "unorganized territory",
};

export const LEVER_ORDER = [
  "paper_roster",
  "per_expand",
  "in_person_mail_only",
  "absentee_local",
  "tabulator_statute",
  "hand_count_if_law",
  "elected_auditor",
];

export function loadHealth() {
  const leversById = Object.fromEntries(raw.levers.map((l) => [l.id, l]));
  const bandById = Object.fromEntries(raw.bands.map((b) => [b.id, b]));

  const municipalities = raw.municipalities.map(expandMuni);
  const byCounty = new Map();
  for (const m of municipalities) {
    if (!byCounty.has(m.county)) byCounty.set(m.county, []);
    byCounty.get(m.county).push(m);
  }
  for (const list of byCounty.values()) {
    list.sort((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.name.localeCompare(b.name));
  }

  const counties = raw.counties.map((c) => ({
    ...c,
    municipalities: byCounty.get(c.name) ?? [],
  }));
  const countiesByFips = Object.fromEntries(counties.map((c) => [c.fips, c]));
  const countiesByName = Object.fromEntries(counties.map((c) => [c.name, c]));

  return {
    meta: {
      version: raw.version,
      asOf: raw.asOf,
      weightsNote: raw.weightsNote,
      localUrl: raw.localUrl,
    },
    levers: raw.levers,
    leversById,
    bands: raw.bands,
    bandById,
    stories: raw.stories,
    counties,
    countiesByFips,
    countiesByName,
    municipalities,
  };
}

function expandMuni(row) {
  const levers = {};
  for (const lid of LEVER_ORDER) {
    if (lid === "elected_auditor") continue;
    const rawL = row.L?.[lid];
    if (rawL == null) {
      levers[lid] = { status: "not_started" };
      continue;
    }
    if (typeof rawL === "string") {
      levers[lid] = { status: STATUS_FROM_CODE[rawL] ?? rawL };
      continue;
    }
    levers[lid] = {
      status: STATUS_FROM_CODE[rawL.s] ?? rawL.s,
      evidence: rawL.e,
      asOf: rawL.a,
    };
  }
  return {
    county: row.c,
    name: row.n,
    type: TYPE_FROM_INITIAL[row.t] ?? row.t,
    fips: row.f,
    score: row.s ?? null,
    band: row.b ?? null,
    mailOnly: Boolean(row.m),
    voters: row.v ?? 0,
    levers,
  };
}

export function colorForBand(band, bandById) {
  if (!band) return "rgba(80, 90, 100, 0.35)";
  return bandById[band]?.color ?? "rgba(80, 90, 100, 0.35)";
}

export function isHopefulBand(band) {
  return band === "healthy" || band === "calm";
}

/** Next levers a citizen can still push (applicable and not done). */
export function nextLevers(muni, leversById) {
  const out = [];
  for (const lid of LEVER_ORDER) {
    if (lid === "elected_auditor") continue;
    const st = muni.levers[lid]?.status ?? "not_started";
    if (st === "na" || st === "implemented" || st === "passed") continue;
    const meta = leversById[lid];
    if (meta) out.push({ id: lid, status: st, ...meta });
  }
  return out;
}

export function countyNextLevers(county, leversById) {
  const out = [];
  const aud = county.auditor ?? "not_started";
  if (aud !== "implemented" && aud !== "passed") {
    const meta = leversById.elected_auditor;
    if (meta) out.push({ id: "elected_auditor", status: aud, ...meta });
  }
  // Aggregate municipal next levers that appear most often as not_started
  const counts = new Map();
  for (const m of county.municipalities ?? []) {
    for (const L of nextLevers(m, leversById)) {
      counts.set(L.id, (counts.get(L.id) ?? 0) + 1);
    }
  }
  for (const lid of LEVER_ORDER) {
    if (lid === "elected_auditor") continue;
    if (!counts.has(lid)) continue;
    const meta = leversById[lid];
    if (meta) out.push({ id: lid, status: "not_started", places: counts.get(lid), ...meta });
  }
  return out;
}

export function storiesNearby(stories, countyName, munis = []) {
  const muniSet = new Set(munis);
  return stories.filter((s) => {
    if (s.county === countyName) return true;
    return (s.municipalities ?? []).some((m) => muniSet.has(m));
  });
}

export function statusLabel(status) {
  switch (status) {
    case "implemented":
      return "Done";
    case "passed":
      return "Passed";
    case "in_conversation":
      return "In conversation";
    case "blocked":
      return "Blocked";
    case "na":
      return "N/A";
    default:
      return "Not started";
  }
}

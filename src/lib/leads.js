import raw from "../../content/sim-leads.json";

const TIER_RANK = raw.tierRank ?? {
  proven: 0,
  "documented anomaly": 1,
  "credible lead": 2,
  allegation: 3,
};

export function loadLeads() {
  const leadsById = Object.fromEntries(raw.leads.map((l) => [l.id, l]));
  const tiersById = Object.fromEntries(raw.tiers.map((t) => [t.id, t]));

  const countByCounty = {};
  for (const [county, ids] of Object.entries(raw.byCounty)) {
    if (county === "_statewide") continue;
    countByCounty[county] = ids.length;
  }

  return {
    sourceUrl: raw.sourceUrl,
    sourceTitle: raw.sourceTitle,
    edition: raw.edition,
    built: raw.built,
    leadCount: raw.leadCount,
    tiers: raw.tiers,
    tiersById,
    leads: raw.leads,
    leadsById,
    places: raw.places,
    byCounty: raw.byCounty,
    countByCounty,
    statewideIds: raw.byCounty._statewide ?? [],
  };
}

export function leadsForCounty(leadsData, countyName, { includeStatewide = true, includeParty = false } = {}) {
  const ids = new Set(leadsData.byCounty[countyName] ?? []);
  if (includeStatewide) {
    for (const id of leadsData.statewideIds) ids.add(id);
  }
  const out = [];
  for (const id of ids) {
    const l = leadsData.leadsById[id];
    if (!l) continue;
    if (!includeParty && l.party) continue;
    out.push(l);
  }
  out.sort((a, b) => {
    const ra = TIER_RANK[a.tier] ?? 9;
    const rb = TIER_RANK[b.tier] ?? 9;
    if (ra !== rb) return ra - rb;
    return a.id.localeCompare(b.id);
  });
  return out;
}

export function tierColor(leadsData, tier) {
  return leadsData.tiersById[tier]?.color ?? "#6b7280";
}

export function tierLabel(leadsData, tier) {
  return leadsData.tiersById[tier]?.label ?? tier;
}

/** Pin groups for map markers (lat/lng clusters with lead ids). */
export function leadPins(leadsData, { countyName = null, includeParty = false } = {}) {
  const groups = new Map();
  for (const lead of leadsData.leads) {
    if (!includeParty && lead.party) continue;
    if (countyName) {
      const inCounty = (lead.counties ?? []).includes(countyName);
      if (!inCounty && !lead.statewide) continue;
      // For county filter, only place pins that belong to this county
      if (!inCounty) continue;
    }
    for (const placeName of lead.places ?? []) {
      const P = leadsData.places[placeName];
      if (!P) continue;
      if (countyName && P.county !== countyName) continue;
      const key = `${P.lat},${P.lng}`;
      let g = groups.get(key);
      if (!g) {
        g = { lat: P.lat, lng: P.lng, names: [], leads: [], county: P.county, prec: P.prec };
        groups.set(key, g);
      }
      if (!g.names.includes(placeName)) g.names.push(placeName);
      if (!g.leads.find((x) => x.id === lead.id)) g.leads.push(lead);
    }
  }
  for (const g of groups.values()) {
    g.leads.sort((a, b) => (TIER_RANK[a.tier] ?? 9) - (TIER_RANK[b.tier] ?? 9));
    g.bestTier = g.leads[0]?.tier ?? "allegation";
  }
  return [...groups.values()];
}

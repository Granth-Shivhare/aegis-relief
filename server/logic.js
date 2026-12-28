// Pure rules: no database, no network. Easy to unit-test and to explain to judges.
export const CATEGORIES = {
  water:    { label: 'Drinking water',     unit: 'litres',          unitCost: 3 },
  food:     { label: 'Food ration',        unit: 'family kits',     unitCost: 900 },
  medicine: { label: 'Medicines',          unit: 'medical kits',    unitCost: 1500 },
  shelter:  { label: 'Temporary shelter',  unit: 'tarpaulin sets',  unitCost: 1200 },
  clothing: { label: 'Clothing',           unit: 'clothing sets',   unitCost: 400 },
  hygiene:  { label: 'Hygiene',            unit: 'hygiene kits',    unitCost: 350 },
  rescue:   { label: 'Rescue / SOS',       unit: 'teams',           unitCost: 0 },
};
export const VULNERABLE = ['children', 'elderly', 'pregnant', 'disabled', 'injured'];
export const GEOFENCE_METRES = 500;

export function distanceMetres(a, b) {
  const rad = (d) => (d * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat);
  const dLng = rad(b.lng - a.lng);
  const h = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * 6371000 * Math.asin(Math.sqrt(h));
}

/** Units still needing money or goods. */
export function openUnits(n) {
  if (!n.unitCost) return Math.max(0, n.quantity - n.pledged - n.ordered);
  return Math.max(0, n.quantity - n.pledged - Math.floor(n.raised / n.unitCost));
}
export const target = (n) => Math.max(0, (n.quantity - n.pledged) * n.unitCost);
export const fundingGap = (n) => Math.max(0, target(n) - n.raised);

/** Explainable 0-100 score. Every point can be shown to a judge or a donor. */
export function priority(n, now = Date.now()) {
  const parts = {
    severity: n.severity * 10,
    people: Math.round(Math.min(25, Math.log10(n.people + 1) * 10)),
    vulnerable: Math.min(15, n.vulnerable.length * 5),
    waiting: Math.round(Math.min(10, (now - n.createdAt) / 3.6e6 / 2.4)),
    unmet: Math.round(10 * Math.max(0, 1 - n.delivered / n.quantity)),
  };
  return { score: Object.values(parts).reduce((a, b) => a + b, 0), parts };
}
export const urgency = (score) => (score >= 70 ? 'critical' : score >= 55 ? 'high' : score >= 40 ? 'medium' : 'low');

export function needStatus(n) {
  if (n.rejected) return 'rejected';
  if (!n.verified) return 'reported';
  if (n.delivered >= n.quantity) return 'delivered';
  if (n.ordered + n.pledgeShipped > 0) return 'in_transit';
  if (openUnits(n) === 0) return 'funded';
  return 'verified';
}

export function findDuplicate(needs, draft, now = Date.now()) {
  return needs.find((n) =>
    n.category === draft.category && !n.rejected && n.delivered < n.quantity &&
    now - n.createdAt < 48 * 3.6e6 && distanceMetres(n, draft) < 1000);
}

/** Split money across needs: chosen need first, then most urgent. Leftover stays in the pool. */
export function allocate(amount, needs, preferredId, campaignId) {
  const eligible = needs
    .filter((n) => n.verified && !n.rejected && fundingGap(n) > 0)
    .sort((a, b) =>
      (b.id === preferredId) - (a.id === preferredId) ||
      (!!campaignId && b.campaignId === campaignId) - (!!campaignId && a.campaignId === campaignId) ||
      priority(b).score - priority(a).score);
  const split = [];
  let left = amount;
  for (const n of eligible) {
    if (left <= 0) break;
    const take = Math.min(left, fundingGap(n));
    split.push({ needId: n.id, amount: take });
    left -= take;
  }
  return { split, pooled: left };
}

/** Nearest-neighbour stop order. Good enough for a volunteer's handful of drops. */
export function routeOrder(start, stops) {
  const left = [...stops];
  const out = [];
  let here = start;
  while (left.length) {
    let best = 0;
    for (let i = 1; i < left.length; i++) if (distanceMetres(here, left[i]) < distanceMetres(here, left[best])) best = i;
    here = left.splice(best, 1)[0];
    out.push(here);
  }
  return out;
}

/** "NEED WATER 200 40 26.14,91.73 near school"  or  "SOS 26.14,91.73 roof" */
export function parseSms(body = '') {
  const text = body.trim().replace(/\s+/g, ' ');
  let m = text.match(/^SOS (-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)\s*(.*)$/i);
  if (m) return { category: 'rescue', quantity: 1, people: 1, severity: 4, lat: +m[1], lng: +m[2], description: m[3] };
  m = text.match(/^NEED (\w+) (\d+) (\d+) (-?\d+(?:\.\d+)?), ?(-?\d+(?:\.\d+)?)\s*(.*)$/i);
  if (!m || !CATEGORIES[m[1].toLowerCase()]) return null;
  return { category: m[1].toLowerCase(), quantity: +m[2], people: +m[3], severity: 3, lat: +m[4], lng: +m[5], description: m[6] };
}

// Counts describe one handover. Agreement still requires the normal proof checks.
export function reconcile(total, driver, camp) {
  if (![total, driver, camp].every(Number.isSafeInteger) || total < 1 ||
      Math.min(driver, camp) < 0 || Math.max(driver, camp) > total)
    throw new RangeError('Counts must be whole units within the shipment.');
  return {
    agreed: Math.min(driver, camp),
    disputed: Math.abs(driver - camp),
    due: total - Math.max(driver, camp),
  };
}

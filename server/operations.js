// One regional stock register per exercise. Food stocks are separate from cash requests.
export function inventory(region) {
  return region.camps.map(camp => {
    const open = region.moves.filter(m => ['reserved', 'moving'].includes(m.status));
    const sum = side => open.filter(m => m[side] === camp.id).reduce((n, m) => n + m.qty, 0);
    const outgoing = sum('from'), incoming = sum('to');
    const available = camp.stock - outgoing;
    return { ...camp, outgoing, incoming, available,
      hours: Math.floor(24 * available / camp.daily),
      surplus: Math.max(0, available - camp.target),
      short: Math.max(0, camp.target - camp.stock - incoming) };
  });
}

// Serve the shortest stock cover first. Never draw below another camp's reserve.
export function plan(region, blocked = []) {
  const camps = inventory(region);
  const sources = camps.filter(c => c.surplus && !blocked.includes(c.id));
  const requests = camps.filter(c => c.short).sort((a, b) => a.hours - b.hours);
  const moves = [];
  for (const to of requests) {
    if (blocked.includes(to.id)) continue;
    let left = to.short;
    for (const from of sources) {
      const qty = Math.min(left, from.surplus);
      if (qty > 0) moves.push({ from: from.id, to: to.id, qty });
      from.surplus -= qty;
      left -= qty;
    }
  }
  return moves;
}

export function reviewRisk(proof) {
  const factors = (proof?.problems || []).map(reason => {
    const weight = reason.startsWith('GPS') ? 25 : reason.startsWith('Photo') ? 25 :
      reason.startsWith('Recipient') ? 20 : reason.startsWith('Volunteer') ? 20 : 10;
    return { reason, weight };
  });
  return { score: Math.min(100, factors.reduce((n, f) => n + f.weight, 0)), factors };
}

export function suggestReport(text) {
  const input = text.toLowerCase().replace(/[०-९]/g, c => String(c.charCodeAt(0) - 2406));
  const matches = Object.entries({
    water: /\bwater\b|पानी|जल संकट/, food: /\b(food|ration|meals?)\b|भोजन|खाना|राशन/,
    medicine: /\b(medicines?|medical)\b|दवा|दवाई|चिकित्सा/, shelter: /\b(shelter|tents?)\b|तंबू|आश्रय/,
    hygiene: /\b(soap|hygiene)\b|साबुन/, clothing: /\b(clothes|clothing)\b|कपड़/,
  }).filter(([, re]) => re.test(input)).map(([key]) => key);
  const number = input.match(/(\d+|पचास|बीस|सौ|fifty|twenty)\s*(?:people|persons|villagers|लोग|व्यक्ति)/)?.[1];
  const people = ({ पचास: 50, बीस: 20, सौ: 100, fifty: 50, twenty: 20 })[number] ?? Number(number);
  return { ...(matches.length === 1 ? { category: matches[0] } : {}),
    ...(people > 0 && people <= 1000000 ? { people } : {}) };
}

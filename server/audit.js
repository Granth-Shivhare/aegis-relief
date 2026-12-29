// Screening signals are reasons for a human check, never proof of misconduct.
export function screen(history, volunteer, site, now, sampled, concern) {
  const prior = history.filter(h => h.volunteer === volunteer);
  return [
    concern && 'Camp requested an independent check',
    prior.filter(h=>h.site===site).length>=2 && 'Third or later visit to this camp by the same volunteer',
    prior.filter(h=>h.at>=now-3600000).length>=5 && 'Sixth or later proof submission in one hour',
    sampled && 'Random spot check',
  ].filter(Boolean);
}

export function reviewLimit(counts, problems) {
  if (!problems?.length || problems.some(p=>!['Volunteer and camp counts differ','Partial delivery'].includes(p))) return 0;
  return counts?.agreed ?? 0;
}

export function decision(units, counts, problems) {
  return Number.isSafeInteger(units) && units>0 && units<=reviewLimit(counts,problems);
}

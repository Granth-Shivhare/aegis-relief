// Live alerts from official public sources. If a source is unreachable we say so; we never invent alerts.
const SOURCES = [
  {
    name: 'NDMA SACHET',
    url: 'https://sachet.ndma.gov.in/cap_public_website/rss/rss_india.xml',
    parse: async (res) => {
      const xml = await res.text();
      const tag = (block, t) => (block.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`))?.[1] ?? '')
        .replace(/<!\[CDATA\[|\]\]>/g, '').replace(/&amp;/g, '&').replace(/<[^>]+>/g, '').trim();
      return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].slice(0, 8).map(([, b]) => ({
        title: tag(b, 'title'), link: tag(b, 'link'), time: Date.parse(tag(b, 'pubDate')) || null,
      }));
    },
  },
  {
    name: 'USGS earthquakes',
    url: 'https://earthquake.usgs.gov/fdsnws/event/1/query?format=geojson&minlatitude=6&maxlatitude=37&minlongitude=68&maxlongitude=98&minmagnitude=4&orderby=time&limit=5',
    parse: async (res) => (await res.json()).features.map((f) => ({
      title: `Magnitude ${f.properties.mag} earthquake, ${f.properties.place}`, link: f.properties.url, time: f.properties.time,
    })),
  },
];

let cache = null;
export async function liveAlerts() {
  if (cache && Date.now() - cache.at < 5 * 60_000) return cache;
  const items = [];
  const unavailable = [];
  await Promise.all(SOURCES.map(async (s) => {
    try {
      const res = await fetch(s.url, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error(res.status);
      items.push(...(await s.parse(res)).map((i) => ({ ...i, source: s.name })));
    } catch { unavailable.push(s.name); }
  }));
  items.sort((a, b) => (b.time ?? 0) - (a.time ?? 0));
  return (cache = { at: Date.now(), items: items.slice(0, 10), unavailable });
}

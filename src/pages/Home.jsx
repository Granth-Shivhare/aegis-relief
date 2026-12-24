import { Link } from 'react-router-dom';
import { useLive } from '../api.js';
import { ago, Empty, Meter, rupees } from '../components/ui.jsx';
import Chain from '../components/Chain.jsx';
import { useT } from '../i18n.js';

const STEPS = [
  ['Report', 'Anyone reports a need, by web, SMS or SOS.'], ['Verify', 'A verified NGO checks it and sets the cost.'],
  ['Fund', 'Money or goods go to the most urgent gap first.'], ['Deliver', 'A supplier packs it and a volunteer takes it there.'],
  ['Prove', 'QR, GPS, photo and recipient code confirm arrival.'],
];

export default function Home() {
  const t = useT();
  const stats = useLive('/stats').data;
  const campaigns = useLive('/campaigns').data;
  const ledger = useLive('/ledger').data;
  const alerts = useLive('/alerts').data;
  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="grid items-start gap-10 py-10 sm:py-14 lg:grid-cols-[1.15fr_.85fr]">
        <div>
          <h1>{t('Right help, right place, right time.')}</h1>
          <p className="mt-5 max-w-xl text-lg text-muted">{t('Report what is needed, fund it, deliver it, and see proof that it arrived.')}</p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link to="/report" className="btn btn-primary">{t('Report a need')}</Link>
            <Link to="/donate" className="btn btn-quiet">{t('Donate')}</Link>
          </div>
          {stats && (
            <dl className="mt-10 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
              {[['Donated', rupees(stats.raised)], ['Needs reported', stats.needs], ['People in verified needs', stats.people.toLocaleString('en-IN')], ['Verified deliveries', stats.deliveries]].map(([k, v]) => (
                <div key={k} className="flex flex-col-reverse justify-end"><dt className="text-sm text-muted">{k}</dt><dd className="font-display text-2xl font-bold">{v}</dd></div>
              ))}
            </dl>
          )}
        </div>
        <div aria-label="Latest ledger entries">
          <div className="mb-3 flex items-baseline justify-between"><h3>Happening now</h3><Link className="font-bold text-brand underline" to="/transparency">Check the record</Link></div>
          {ledger ? <Chain entries={ledger.entries.slice(0, 4)} brokenAt={ledger.check.brokenAt} /> : <Empty>Connecting to the ledger…</Empty>}
        </div>
      </section>

      <section className="py-8">
        <h2 className="mb-5">Active campaigns</h2>
        <div className="grid gap-4 md:grid-cols-3">
          {campaigns?.map((c) => (
            <article key={c.id} className="card flex flex-col gap-3">
              <div><h3>{c.name}</h3><p className="text-sm text-muted">{c.place}. {c.needs} verified needs, {c.people.toLocaleString('en-IN')} people.</p></div>
              <div className="mt-auto"><Meter value={c.raised} max={c.target} label={`${c.name} funding`} /><p className="mt-1 text-sm"><strong>{rupees(c.raised)}</strong> of {rupees(c.target)}</p></div>
              <Link to={`/donate?campaign=${c.id}`} className="btn btn-quiet">Fund this campaign</Link>
            </article>
          ))}
          {campaigns?.length === 0 && <Empty>No campaigns yet. Needs are funded as NGOs verify them.</Empty>}
        </div>
      </section>

      <section className="py-8">
        <h2 className="mb-5">From report to proof</h2>
        <ol className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
          {STEPS.map(([title, text], i) => <li key={title} className="bg-surface p-4"><h3><span className="text-brand">{i + 1}.</span> {title}</h3><p className="mt-1 text-sm text-muted">{text}</p></li>)}
        </ol>
      </section>

      <section className="py-8">
        <h2 className="mb-2">Official alerts</h2>
        <p className="mb-4 text-muted">From NDMA SACHET and USGS. Refreshed every five minutes.</p>
        {alerts?.unavailable.length > 0 && <p className="mb-3 text-sm text-high">Could not reach {alerts.unavailable.join(' and ')} just now.</p>}
        <ul className="grid gap-2">
          {alerts?.items.map((a, i) => (
            <li key={i} className="card !p-3">
              <a href={/^https?:/.test(a.link) ? a.link : undefined} target="_blank" rel="noreferrer" className="font-bold hover:text-brand">{a.title}</a>
              <span className="block text-sm text-muted">{a.source}{a.time ? `, ${ago(a.time)}` : ''}</span>
            </li>
          ))}
        </ul>
        {alerts && !alerts.items.length && <Empty>No alerts to show.</Empty>}
      </section>
    </div>
  );
}

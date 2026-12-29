import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { ArrowRight, CheckCircle2, HeartHandshake, MapPin, ShieldCheck, Truck, Users } from 'lucide-react';
import { useLive } from '../api.js';
import { ago, CountUp, Empty, Meter, Reveal, rupees, useApp } from '../components/ui.jsx';
import Chain from '../components/Chain.jsx';
import { useT } from '../i18n.js';

const STEPS = [
  ['Report', 'Anyone reports a need, by web, SMS or SOS.'],
  ['Verify', 'A verified NGO checks it and sets the cost.'],
  ['Fund', 'Donors choose a need or fund urgent gaps.'],
  ['Deliver', 'A supplier packs it and a volunteer takes it there.'],
  ['Prove', 'Compare both counts and review delivery evidence.'],
];

const FLOW_NODES = [
  { label: 'Donor', icon: HeartHandshake },
  { label: 'NGO', icon: Users },
  { label: 'Supplier', icon: Truck },
  { label: 'Delivery', icon: MapPin },
  { label: 'Verified', icon: ShieldCheck },
  { label: 'Impact', icon: CheckCircle2 },
];

export default function Home() {
  const t = useT();
  const {config} = useApp();
  const stats = useLive('/stats').data;
  const campaigns = useLive('/campaigns').data;
  const ledger = useLive('/ledger').data;
  const alerts = useLive('/alerts').data;

  return (
    <div className="mx-auto max-w-6xl px-4">
      <section className="hero-grid relative -mx-4 mb-2 rounded-b-3xl px-4 py-10 sm:py-14">
        <div className="mx-auto grid max-w-6xl items-start gap-10 lg:grid-cols-[1.15fr_.85fr]">
          <div>
            <motion.span
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35 }}
              className="chip mb-4 border border-line bg-surface text-brand"
            >
              <span className="pulse-dot pulse-high" aria-hidden />
              {t(config?.demo ? 'Training mode · fictional campaigns' : 'Verified Disaster-Relief Command Network')}
            </motion.span>
            <motion.h1
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.42, delay: 0.05, ease: [0.22, 1, 0.36, 1] }}
            >
              {t('Did the supplies reach the camp?')}
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.38, delay: 0.14 }}
              className="mt-5 max-w-xl text-lg text-muted"
            >
              {t('Compare the volunteer’s count with the camp’s. Flag missing supplies and track what still needs to arrive.')}
            </motion.p>
            <motion.div
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.35, delay: 0.22 }}
              className="mt-7 flex flex-wrap gap-3"
            >
              {config?.demo && <Link to="/judge" className="btn btn-primary">Try the 1-minute judge demo</Link>}
              <Link to="/report" className="btn btn-primary group">
                {t('Report a need')}
                <ArrowRight size={17} className="transition-transform group-hover:translate-x-0.5" aria-hidden />
              </Link>
              <Link className="btn btn-quiet" to="/twin">Try the digital twin</Link>
              {config?.demo && <Link className="btn btn-quiet" to="/operations">{t('Run a flood simulation')}</Link>}
              <Link to="/walkthrough" className="btn btn-quiet">{t('Try a delivery dispute')}</Link>
              <Link to="/donate" className="btn btn-quiet">{t('Donate')}</Link>
              {config?.demo && <a href="/tour.mp4" target="_blank" rel="noreferrer" className="btn btn-quiet">{t('Watch 60s tour')}</a>}
            </motion.div>

            {/* Lightweight animated aid-flow network */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5, delay: 0.3 }}
              className="mt-8 overflow-hidden rounded-2xl border border-line bg-surface/85 p-3 backdrop-blur-sm"
              aria-label="Aid flow from donor to verified impact"
            >
              <div className="relative flex items-center justify-between gap-1 overflow-x-auto pb-1">
                <svg className="pointer-events-none absolute inset-x-4 top-5 h-1 w-[calc(100%-2rem)]" preserveAspectRatio="none" aria-hidden>
                  <line x1="0" y1="2" x2="100%" y2="2" stroke="var(--brand)" strokeWidth="2" strokeOpacity="0.45" className="flow-line" />
                </svg>
                {FLOW_NODES.map(({ label, icon: Icon }, i) => (
                  <motion.div
                    key={label}
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={{ delay: 0.32 + i * 0.06, duration: 0.28 }}
                    className="relative z-10 flex min-w-[60px] flex-col items-center gap-1"
                  >
                    <span className="grid size-10 place-items-center rounded-xl border border-line bg-surface text-brand shadow-xs">
                      <Icon size={17} aria-hidden />
                    </span>
                    <span className="text-[11px] font-bold uppercase tracking-wide text-muted">{t(label)}</span>
                  </motion.div>
                ))}
              </div>
            </motion.div>

            {stats && (
              <dl className="mt-8 grid max-w-xl grid-cols-2 gap-x-8 gap-y-5 border-t border-line pt-6 sm:grid-cols-4">
                {[
                  ['Donated', <CountUp key="r" value={stats.raised} format={rupees} />],
                  ['Needs reported', <CountUp key="n" value={stats.needs} />],
                  ['People in verified needs', <CountUp key="p" value={stats.people} />],
                  ['Verified deliveries', <CountUp key="d" value={stats.deliveries} />],
                ].map(([k, v]) => (
                  <div key={k} className="flex flex-col-reverse justify-end">
                    <dt className="text-sm text-muted">{t(k)}</dt>
                    <dd className="font-display text-2xl font-bold">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>

          <div aria-label="Latest ledger entries">
            <div className="mb-3 flex items-baseline justify-between">
              <h3 className="flex items-center gap-2">
                <span className="pulse-dot pulse-high text-low" aria-hidden />
                {t('Happening now')}
              </h3>
              <Link className="font-bold text-brand underline" to="/transparency">{t('Check the record')}</Link>
            </div>
            {ledger ? <Chain entries={ledger.entries.slice(0, 4)} brokenAt={ledger.check.brokenAt} /> : <Empty>{t('Connecting to the ledger…')}</Empty>}
          </div>
        </div>
      </section>

      <section className="py-8">
        <Reveal>
          <h2 className="mb-5">{t('Active campaigns')}</h2>
        </Reveal>
        <div className="grid gap-4 md:grid-cols-3">
          {campaigns?.slice(0,6).map((c, i) => (
            <Reveal key={c.id} delay={i * 0.06}>
              <article className="card card-hover group flex h-full flex-col gap-3">
                <div>
                  <h3>{c.name}</h3>
                  <p className="text-sm text-muted">{c.place}. {c.needs} verified needs, {c.people.toLocaleString('en-IN')} people.</p>
                </div>
                <div className="mt-auto">
                  <Meter value={c.raised} max={c.target} label={`${c.name} funding`} />
                  <p className="mt-1 text-sm"><strong>{rupees(c.raised)}</strong> of {rupees(c.target)}</p>
                </div>
                <Link to={`/donate?campaign=${c.id}`} className="btn btn-quiet">
                  {t('Fund this campaign')}
                  <ArrowRight size={15} className="transition-transform group-hover:translate-x-1" aria-hidden />
                </Link>
              </article>
            </Reveal>
          ))}
          {campaigns?.length > 6 && <Link className="btn btn-quiet md:col-span-3" to="/needs">Explore all {campaigns.length} sample campaigns</Link>}
          {campaigns?.length === 0 && <Empty>{t('No campaigns yet. Needs are funded as NGOs verify them.')}</Empty>}
        </div>
      </section>

      <section className="py-8">
        <Reveal>
          <h2 className="mb-5">{t('From report to proof')}</h2>
          <ol className="grid gap-px overflow-hidden rounded-2xl border border-line bg-line sm:grid-cols-5">
            {STEPS.map(([title, text], i) => (
              <motion.li
                key={title}
                initial={{ opacity: 0, y: 12 }}
                whileInView={{ opacity: 1, y: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ delay: i * 0.06, duration: 0.3 }}
                className="bg-surface p-4 transition-colors hover:bg-tint/40"
              >
                <h3><span className="text-brand">{i + 1}.</span> {t(title)}</h3>
                <p className="mt-1 text-sm text-muted">{t(text)}</p>
              </motion.li>
            ))}
          </ol>
        </Reveal>
      </section>

      <section className="py-8">
        <Reveal>
          <h2 className="mb-2">{t('Official alerts')}</h2>
          <p className="mb-4 text-muted">{t('From NDMA SACHET and USGS. Refreshed every five minutes.')}</p>
        </Reveal>
        {alerts?.unavailable.length > 0 && <p className="mb-3 text-sm text-high">Could not reach {alerts.unavailable.join(' and ')} just now.</p>}
        <ul className="grid gap-2">
          {alerts?.items.map((a, i) => (
            <motion.li
              key={i}
              initial={{ opacity: 0, y: 8 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.1 }}
              transition={{ delay: Math.min(i * 0.04, 0.25) }}
              className="card card-hover !p-3"
            >
              <a href={/^https?:/.test(a.link) ? a.link : undefined} target="_blank" rel="noreferrer" className="font-bold hover:text-brand">{a.title}</a>
              <span className="block text-sm text-muted">{a.source}{a.time ? `, ${ago(a.time)}` : ''}</span>
            </motion.li>
          ))}
        </ul>
        {alerts && !alerts.items.length && <Empty>{t('No alerts to show.')}</Empty>}
      </section>
    </div>
  );
}

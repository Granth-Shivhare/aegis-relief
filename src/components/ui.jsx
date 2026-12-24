import { createContext, useContext } from 'react';

export const App = createContext({ config: null, user: null, notify: () => {} });
export const useApp = () => useContext(App);

export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const ago = (ts) => {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export const Page = ({ title, intro, actions, children }) => (
  <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <h1 className="!text-[clamp(1.9rem,4vw,2.6rem)]">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}
      </div>
      {actions}
    </div>
    {children}
  </div>
);
export const Empty = ({ children }) => <div className="card border-dashed text-center text-muted">{children}</div>;
export const Problem = ({ error }) => (error ? <p role="alert" className="mb-4 rounded-xl border border-critical p-3 text-critical">{error}</p> : null);
export const Loading = () => <p role="status" className="p-8 text-center text-muted">Loading…</p>;

export const Meter = ({ value, max, label }) => {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 100;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2 overflow-hidden rounded-full bg-tint">
      <div className="h-full rounded-full bg-brand transition-[width] duration-500" style={{ width: pct + '%' }} />
    </div>
  );
};

export const Urgency = ({ need }) => <span className={`chip urgency u-${need.urgency}`}>{need.urgency}, {need.score}/100</span>;
export const Status = ({ value }) => <span className="chip capitalize">{value.replaceAll('_', ' ')}</span>;

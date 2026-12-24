import { createContext, useContext, useEffect, useRef, useState } from 'react';
import { motion, useInView } from 'framer-motion';

export const App = createContext({ config: null, user: null, notify: () => {} });
export const useApp = () => useContext(App);

export const rupees = (n) => '₹' + Math.round(n).toLocaleString('en-IN');
export const ago = (ts) => {
  const m = Math.max(0, Math.round((Date.now() - ts) / 60000));
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : m < 1440 ? `${Math.round(m / 60)} h ago` : `${Math.round(m / 1440)} d ago`;
};

export const Reveal = ({ children, delay = 0, className = '' }) => (
  <motion.div
    className={className}
    initial={{ opacity: 0, y: 18 }}
    whileInView={{ opacity: 1, y: 0 }}
    viewport={{ once: true, amount: 0.15 }}
    transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
  >
    {children}
  </motion.div>
);

export const CountUp = ({ value, format = (v) => Math.round(v).toLocaleString('en-IN') }) => {
  const ref = useRef(null);
  const inView = useInView(ref, { once: true });
  const [display, setDisplay] = useState(0);
  useEffect(() => {
    if (!inView) return;
    const target = Number(value) || 0;
    const start = performance.now();
    const duration = 750;
    let raf;
    const tick = (now) => {
      const p = Math.min(1, (now - start) / duration);
      const eased = 1 - Math.pow(1 - p, 3);
      setDisplay(target * eased);
      if (p < 1) raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [value, inView]);
  return <span ref={ref}>{format(display)}</span>;
};

export const Page = ({ title, intro, actions, children }) => (
  <div className="mx-auto w-full max-w-6xl px-4 py-8 sm:py-10">
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.28, ease: [0.22, 1, 0.36, 1] }}
      className="mb-6 flex flex-wrap items-end justify-between gap-4"
    >
      <div>
        <h1 className="!text-[clamp(1.9rem,4vw,2.6rem)]">{title}</h1>
        {intro && <p className="mt-2 max-w-2xl text-muted">{intro}</p>}
      </div>
      {actions}
    </motion.div>
    {children}
  </div>
);

export const Empty = ({ children }) => <div className="card border-dashed py-8 text-center text-muted">{children}</div>;
export const Problem = ({ error }) => (error ? <p role="alert" className="mb-4 rounded-xl border border-critical bg-surface p-3 text-critical">{error}</p> : null);
export const Loading = () => (
  <div role="status" aria-label="Loading" className="mx-auto grid max-w-6xl gap-4 px-4 py-10 sm:grid-cols-3">
    <div className="skeleton h-32 sm:col-span-3" />
    <div className="skeleton h-40" />
    <div className="skeleton h-40" />
    <div className="skeleton h-40" />
  </div>
);

export const Meter = ({ value, max, label }) => {
  const pct = max ? Math.min(100, Math.round((value / max) * 100)) : 100;
  return (
    <div role="progressbar" aria-label={label} aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100} className="h-2.5 overflow-hidden rounded-full bg-tint">
      <motion.div
        className="h-full rounded-full bg-gradient-to-r from-brand to-brand-strong"
        initial={{ width: 0 }}
        whileInView={{ width: pct + '%' }}
        viewport={{ once: true }}
        transition={{ duration: 0.8, ease: [0.22, 1, 0.36, 1] }}
      />
    </div>
  );
};

export const Urgency = ({ need }) => {
  const dotCls = need.urgency === 'critical' ? 'pulse-dot pulse-critical' : need.urgency === 'high' ? 'pulse-dot pulse-high' : 'pulse-dot';
  return (
    <span className={`chip urgency u-${need.urgency}`}>
      <span className={dotCls} aria-hidden />
      {need.urgency} · {need.score}/100
    </span>
  );
};

export const Status = ({ value }) => <span className="chip capitalize">{value.replaceAll('_', ' ')}</span>;

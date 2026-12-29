import { lazy, Suspense, useCallback, useEffect, useState } from 'react';
import { Link, NavLink, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, motion, useScroll, useSpring } from 'framer-motion';
import { Link2, Menu, Moon, Siren, Sun, X } from 'lucide-react';
import { syncCounts } from './handover.js';
import { api, flushQueue, queued, session, socket } from './api.js';
import { App, Loading } from './components/ui.jsx';
import { Lang, useT } from './i18n.js';
import Home from './pages/Home.jsx';
const Pilot = lazy(() => import('./pages/Pilot.jsx'));
const Judge = lazy(() => import('./pages/Judge.jsx'));
const Twin = lazy(() => import('./pages/Twin.jsx'));
const Needs = lazy(() => import('./pages/Needs.jsx'));
const Report = lazy(() => import('./pages/Report.jsx'));
const Donate = lazy(() => import('./pages/Donate.jsx'));
const Track = lazy(() => import('./pages/Track.jsx'));
const Planner = lazy(() => import('./pages/Planner.jsx'));
const Login = lazy(() => import('./pages/Login.jsx'));
const Ledger = lazy(() => import('./pages/Ledger.jsx'));
const Practice = lazy(() => import('./pages/Practice.jsx'));
const Operations = lazy(() => import('./pages/Operations.jsx'));
const Walkthrough = lazy(() => import('./pages/Walkthrough.jsx'));
const Dashboard = lazy(() => import('./pages/Dashboard.jsx'));

const LINKS = [['/twin','Digital twin'], ['/needs', 'Needs map'], ['/report', 'Report a need'], ['/donate', 'Donate'], ['/track', 'Track'], ['/transparency', 'Transparency'], ['/planner', 'Planner']];

function Header({ demo, user, lang, setLang }) {
  const t = useT();
  const [open, setOpen] = useState(false);
  const [theme, setTheme] = useState(document.documentElement.dataset.theme);
  const location = useLocation();
  const { pathname } = location;
  useEffect(() => { setOpen(false); }, [pathname]);
  const toggle = () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    localStorage.setItem('rc-theme', next);
    setTheme(next);
  };
  const links = [...LINKS, ...(demo ? [["/operations","Exercises"]] : []), user ? ['/dashboard', 'Dashboard'] : ['/login', 'Sign in']];
  const item = ({ isActive }) => `relative rounded-lg px-2 py-2 font-bold transition-colors ${isActive ? 'text-brand' : 'text-muted hover:text-ink'}`;
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, { stiffness: 220, damping: 32, restDelta: 0.001 });
  return (
    <header className="sticky top-0 z-30 border-b border-line bg-surface/90 backdrop-blur-md">
      <motion.div style={{ scaleX }} className="h-[2.5px] origin-left bg-brand" aria-hidden />
      <div className="mx-auto flex max-w-6xl items-center gap-2 px-4 py-2.5">
        <Link to="/" className="mr-auto flex items-center gap-2 font-display text-xl font-bold transition-transform hover:scale-[1.02]">
          <span className="grid size-9 place-items-center rounded-lg bg-brand text-on-brand shadow-sm"><Link2 size={20} aria-hidden /></span>ReliefChain
        </Link>
        <nav className="hidden items-center gap-0.5 text-sm xl:flex" aria-label="Main">
          {links.map(([to, label]) => (
            <NavLink key={to} to={to} className={item}>
              {({ isActive }) => (
                <>
                  {isActive && (
                    <motion.span
                      layoutId="nav-active-pill"
                      className="absolute inset-0 -z-10 rounded-lg bg-tint"
                      transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                    />
                  )}
                  {t(label)}
                </>
              )}
            </NavLink>
          ))}
        </nav>
        <button className="btn btn-quiet !min-h-10 !px-3" onClick={() => setLang(lang === 'en' ? 'hi' : 'en')} aria-label="Change language">{lang === 'en' ? 'हि' : 'EN'}</button>
        <motion.button whileTap={{ rotate: 180, scale: 0.9 }} transition={{ duration: 0.25 }} className="btn btn-quiet !min-h-10 !px-3" onClick={toggle} aria-label="Switch light or dark theme">{theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}</motion.button>
        <button className="btn btn-quiet !min-h-10 !px-3 xl:!hidden" onClick={() => setOpen(!open)} aria-expanded={open} aria-label="Menu">{open ? <X size={18} /> : <Menu size={18} />}</button>
      </div>
      <AnimatePresence initial={false}>
        {open && (
          <motion.nav aria-label="Main" initial={{ height: 0 }} animate={{ height: 'auto' }} exit={{ height: 0 }} className="overflow-hidden border-t border-line xl:hidden">
            <div className="grid gap-1 p-3">{links.map(([to, label]) => <NavLink key={to} to={to} className={item}>{t(label)}</NavLink>)}</div>
          </motion.nav>
        )}
      </AnimatePresence>
    </header>
  );
}

function Toasts({ list }) {
  return (
    <div className="pointer-events-none fixed inset-x-0 bottom-4 z-50 grid justify-items-center gap-2 px-4" role="status" aria-live="polite">
      <AnimatePresence>
        {list.map((n) => (
          <motion.div key={n.id} initial={{ opacity: 0, y: 16 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} className="max-w-md rounded-xl bg-ink px-4 py-2.5 text-sm font-bold text-bg shadow-lg">{n.text}</motion.div>
        ))}
      </AnimatePresence>
    </div>
  );
}

function NotFound() {
  const t = useT();
  return (
    <div className="mx-auto max-w-xl px-4 py-20 text-center">
      <div className="card space-y-4">
        <p className="font-display text-5xl font-bold text-brand">404</p>
        <h1 className="!text-2xl">{t('Page not found')}</h1>
        <p className="text-muted">{t('Looks like this route could not be found. Check the address or return home.')}</p>
        <Link to="/" className="btn btn-primary">{t('Return home')}</Link>
      </div>
    </div>
  );
}

export default function Root() {
  const [config, setConfig] = useState(null);
  const [user, setUser] = useState(session.get()?.user ?? null);
  const [toasts, setToasts] = useState([]);
  const [lang, setLang] = useState(localStorage.getItem('rc-lang') || 'en');
  const [online, setOnline] = useState(navigator.onLine);
  const location = useLocation();
  const { pathname } = location;

  const notify = useCallback((text) => {
    const id = Math.random();
    setToasts((l) => [...l.slice(-2), { id, text }]);
    setTimeout(() => setToasts((l) => l.filter((x) => x.id !== id)), 4500);
  }, []);

  useEffect(() => { localStorage.setItem('rc-lang', lang); document.documentElement.lang = lang; }, [lang]);
  useEffect(() => { window.scrollTo(0, 0); }, [pathname]);
  useEffect(() => {
    const sync = () => { setUser(session.get()?.user ?? null); syncCounts(notify); };
    const net = () => { setOnline(navigator.onLine); flushQueue(notify); syncCounts(notify); };
    const change = (e) => notify(e.message);
    window.addEventListener('rc-session', sync);
    window.addEventListener('online', net);
    window.addEventListener('offline', net);
    socket.on('change', change);
    flushQueue(notify); syncCounts(notify);
    const retry = setInterval(() => syncCounts(notify), 30000);
    return () => { clearInterval(retry); window.removeEventListener('rc-session', sync); window.removeEventListener('online', net); window.removeEventListener('offline', net); socket.off('change', change); };
  }, [notify]);
  useEffect(() => { if (!config) api('/config').then(setConfig).catch(() => {}); }, [config, online]);

  return (
    <Lang.Provider value={lang}>
      <App.Provider value={{ config, user, notify }}>
        <Header demo={config?.demo} user={user} lang={lang} setLang={setLang} />
        <a href="#main-content" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-50 focus:rounded-lg focus:bg-brand focus:px-4 focus:py-2 focus:font-bold focus:text-on-brand">{lang === 'hi' ? 'मुख्य सामग्री पर जाएँ' : 'Skip to main content'}</a>
        {!online && <p className="bg-high px-4 py-2 text-center font-bold text-surface">{lang === 'hi' ? 'आप ऑफ़लाइन हैं। रिपोर्ट इस डिवाइस पर सहेजी गई हैं और नेटवर्क आने पर भेज दी जाएँगी' : 'You are offline. Reports are saved on this device and sent when the network returns'}{queued().length ? ` (${queued().length})` : ''}.</p>}
        <main id="main-content" className="min-h-[70vh]">
          <Suspense fallback={<Loading />}>
            <AnimatePresence mode="wait">
              <motion.div
                key={pathname}
                initial={{ opacity: 0, y: 10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -6 }}
                transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
              >
                <Routes location={location}>
                  <Route path="/" element={<Home />} />
                  <Route path="/judge" element={<Judge />} />
                  <Route path="/pilot" element={<Pilot />} />
                  <Route path="/twin" element={<Twin />} />
                  <Route path="/practice" element={<Practice />} />
                  <Route path="/operations/:id?" element={<Operations />} />
                  <Route path="/walkthrough" element={<Walkthrough />} />
                  <Route path="/needs" element={<Needs />} />
                  <Route path="/report" element={<Report />} />
                  <Route path="/donate" element={<Donate />} />
                  <Route path="/track/:code?" element={<Track />} />
                  <Route path="/transparency" element={<Ledger />} />
                  <Route path="/planner" element={<Planner />} />
                  <Route path="/login" element={<Login />} />
                  <Route path="/dashboard" element={<Dashboard />} />
                  <Route path="*" element={<NotFound />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
        <Footer demo={config?.demo} />
        {pathname !== '/report' && <SosButton />}
        <Toasts list={toasts} />
      </App.Provider>
    </Lang.Provider>
  );
}

function SosButton() {
  const t = useT();
  return <Link to="/report?sos=1" className="btn btn-danger no-print fixed right-4 bottom-4 z-40 !rounded-full shadow-lg"><Siren size={18} aria-hidden />{t('SOS')}</Link>;
}
function Footer({ demo }) {
  const t = useT();
  return (
    <footer className="mt-8 border-t border-line px-4 pt-6 pb-24 text-center text-sm text-muted">
      <p className="font-bold text-ink">{t('In immediate danger? Call 112.')}</p>
      <p>{t('ReliefChain, built by team Gryffindor.')}{demo ? ` ${t('Demo mode: campaigns and payments are samples.')}` : ''}</p>
    </footer>
  );
}

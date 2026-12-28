import { suggestReport } from '../../server/operations.js';
import { CATEGORIES, VULNERABLE } from '../../server/logic.js';
import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { LocateFixed, Mic } from 'lucide-react';
import { api, enqueue } from '../api.js';
import MapView from '../components/MapView.jsx';
import { Page, Problem, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

const SEVERITY = ['Can wait a few days', 'Needed soon', 'Needed today', 'Life at risk'];
const blank = { category: 'water', quantity: 1, people: 1, severity: 3, vulnerable: [], place: '', description: '', name: '', phone: '' };

export default function Report() {
  const t = useT();
  const { config, notify } = useApp();
  const [params] = useSearchParams();
  const sos = params.get('sos') === '1';
  const [form, setForm] = useState(blank);
  const suggestion = suggestReport(form.description);
  const [spot, setSpot] = useState(null);
  const [photo, setPhoto] = useState(null);
  const [state, setState] = useState({});
  const set = (k) => (e) => setForm((f) => ({ ...f, [k]: e.target.value }));

  const locate = () => {
    if (!navigator.geolocation) return setState({ error: 'This browser cannot read GPS. Tap the map instead.' });
    navigator.geolocation.getCurrentPosition(
      (p) => setSpot({ lat: +p.coords.latitude.toFixed(5), lng: +p.coords.longitude.toFixed(5) }),
      () => setState({ error: 'Could not read your location. Allow location access or tap the map.' }),
      { enableHighAccuracy: true, timeout: 10000 });
  };
  useEffect(() => {
    setState({});
    if (sos) { setForm((f) => ({ ...f, category: 'rescue', severity: 4 })); locate(); }
  }, [sos]);

  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const speak = () => {
    const r = new Recognition();
    r.lang = document.documentElement.lang === 'hi' ? 'hi-IN' : 'en-IN';
    r.onresult = (e) => setForm((f) => ({ ...f, description: `${f.description} ${e.results[0][0].transcript}`.trim() }));
    r.onerror = () => notify('Voice input did not work. Please type instead.');
    r.start();
    notify('Listening…');
  };

  async function submit(e, force = false) {
    e?.preventDefault();
    if (!spot) return setState({ error: 'Add a location: use your GPS or tap the map.' });
    const body = { ...form, ...spot, source: sos ? 'sos' : 'web', force };
    setState({ busy: true });
    try {
      const data = new FormData();
      Object.entries(body).forEach(([k, v]) => data.set(k, v));
      if (photo) data.set('photo', photo);
      const r = await api('/needs', { form: data });
      const codes = JSON.parse(localStorage.getItem('rc-codes') || '[]');
      localStorage.setItem('rc-codes', JSON.stringify([r.code, ...codes].slice(0, 10)));
      setState({ code: r.code });
    } catch (err) {
      if (err.offline) { enqueue(body); setState({ saved: true }); }
      else setState({ error: err.message, duplicate: err.data?.duplicate });
    }
  }

  if (state.code || state.saved) return (
    <Page title={state.code ? 'Report received' : 'Saved on this device'}>
      <div className="card max-w-xl space-y-4">
        {state.code ? (<>
          <p>Keep this tracking code. It is also where you will find the delivery code to tell the volunteer.</p>
          <p className="font-display text-3xl font-bold break-all text-brand">{state.code}</p>
          <Link className="btn btn-primary" to={`/track/${state.code}`}>Track this report</Link>
        </>) : <p>You are offline. Keep the app open or reopen it later and the report will be sent. The photo is not saved offline. If life is at risk, call 112.</p>}
        <button className="btn btn-quiet" onClick={() => { setForm(blank); setSpot(null); setState({}); }}>Report something else</button>
      </div>
    </Page>
  );

  return (
    <Page title={sos ? t('SOS') : t('Report a need')} intro={t(sos ? 'In immediate danger? Call 112.' : 'No account needed. It takes about a minute.')}>
      <form onSubmit={submit} className="grid gap-6 lg:grid-cols-2">
        <div className="card grid content-start gap-4">
          <label className="field">{t('What is needed?')}
            <select className="input" value={form.category} onChange={set('category')}>
              {Object.entries(config?.categories ?? CATEGORIES).map(([k, c]) => <option key={k} value={k}>{t(c.label)}</option>)}
            </select>
          </label>
          <div className="grid grid-cols-2 gap-3">
            <label className="field">{t('How much?')} <span className="font-normal text-muted">{t((config?.categories ?? CATEGORIES)[form.category]?.unit)}</span>
              <input className="input" type="number" min="1" required value={form.quantity} onChange={set('quantity')} />
            </label>
            <label className="field">{t('People affected')}<span className="font-normal text-muted">&nbsp;</span>
              <input className="input" type="number" min="1" required value={form.people} onChange={set('people')} />
            </label>
          </div>
          <fieldset><legend className="mb-1 font-bold">{t('How urgent?')}</legend>
            <div className="grid grid-cols-2 gap-2">
              {SEVERITY.map((label, i) => (
                <button type="button" key={label} aria-pressed={+form.severity === i + 1} onClick={() => setForm({ ...form, severity: i + 1 })} className={`btn ${+form.severity === i + 1 ? 'btn-primary' : 'btn-quiet'}`}>{t(label)}</button>
              ))}
            </div>
          </fieldset>
          <fieldset><legend className="mb-1 font-bold">{t('Who is there?')}</legend>
            <div className="flex flex-wrap gap-x-4 gap-y-2">
              {(config?.vulnerable ?? VULNERABLE).map((v) => (
                <label key={v} className="flex min-h-8 items-center gap-1.5 capitalize">
                  <input type="checkbox" className="size-4 accent-brand" checked={form.vulnerable.includes(v)} onChange={() => setForm({ ...form, vulnerable: form.vulnerable.includes(v) ? form.vulnerable.filter((x) => x !== v) : [...form.vulnerable, v] })} />{t(v)}
                </label>
              ))}
            </div>
          </fieldset>
          {!sos && Object.keys(suggestion).length>0 && <button type="button" className="btn btn-quiet" onClick={()=>setForm({...form,...suggestion})}>
            {t('Apply suggestion')} · {[suggestion.category && t(CATEGORIES[suggestion.category].label),suggestion.people && suggestion.people+' '+t('people')].filter(Boolean).join(' · ')}
          </button>}
          <label className="field">{t('Details')}<textarea className="input" rows="3" maxLength="500" value={form.description} onChange={set('description')} /></label>
          {Recognition && <button type="button" className="btn btn-quiet justify-self-start" onClick={speak}><Mic size={17} />{t('Speak')}</button>}
        </div>
        <div className="card grid content-start gap-4">
          <div className="flex flex-wrap items-center justify-between gap-2"><h3>{t('Where?')}</h3><button type="button" className="btn btn-quiet" onClick={locate}><LocateFixed size={17} />{t('Use my location')}</button></div>
          <MapView height="15rem" picked={spot} onPick={setSpot} />
          <p className="text-sm text-muted" aria-live="polite">{spot ? `Selected ${spot.lat}, ${spot.lng}` : 'Or tap the map to drop a pin.'}</p>
          <label className="field">{t('Landmark or address')}<input className="input" maxLength="120" value={form.place} onChange={set('place')} /></label>
          <div className="grid gap-3 sm:grid-cols-2">
            <label className="field">{t('Your name')}<input className="input" autoComplete="name" value={form.name} onChange={set('name')} /></label>
            <label className="field">{t('Phone number')}<input className="input" type="tel" autoComplete="tel" value={form.phone} onChange={set('phone')} /></label>
          </div>
          <label className="field">{t('Photo (optional)')}<input className="input" type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => setPhoto(e.target.files[0])} /></label>
          <Problem error={state.error} />
          {state.duplicate && (
            <div className="rounded-xl bg-tint p-3">
              <p><strong>Already open:</strong> {state.duplicate.quantity} {state.duplicate.unit}, {state.duplicate.place}</p>
              <div className="mt-2 flex flex-wrap gap-2">
                <button type="button" className="btn btn-primary" onClick={() => api(`/needs/${state.duplicate.id}/confirm`, { method: 'POST' }).then(() => { notify('Added your confirmation to the existing report.'); setState({}); setForm(blank); })}>It is the same one</button>
                <button type="button" className="btn btn-quiet" onClick={() => submit(null, true)}>Mine is different</button>
              </div>
            </div>
          )}
          <button className={`btn ${sos ? 'btn-danger' : 'btn-primary'}`} disabled={state.busy}>{state.busy ? 'Sending…' : t('Send report')}</button>
        </div>
      </form>
    </Page>
  );
}

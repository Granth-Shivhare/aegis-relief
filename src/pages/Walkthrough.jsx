import { useState } from 'react';
import { Link } from 'react-router-dom';
import { reconcile } from '../../server/logic.js';
import { Balance } from '../components/Handover.jsx';
import { Page } from '../components/ui.jsx';
import { useT } from '../i18n.js';

export default function Walkthrough() {
  const t = useT();
  const [driver, setDriver] = useState(8);
  const [camp, setCamp] = useState(7);
  const [review, setReview] = useState(false);
  const result = reconcile(10, driver, camp);
  const { agreed, disputed, due } = result;
  const input = (label, n, set) => <label className="field">
    <span className="flex items-center justify-between">{t(label)}<strong className="text-2xl text-brand">{n}</strong></span>
    <input type="range" min="0" max="10" value={n} className="w-full accent-brand" onChange={e => { set(+e.target.value); setReview(false); }} />
  </label>;
  return <Page title={t('Did all ten food kits arrive?')} intro={t('Interactive example. Change the counts without changing any real records.')}>
    <div className="grid gap-6 md:grid-cols-2">
      <section className="card space-y-6">
        <h2>{t('Camp A')} · ₹5,000</h2>
        <p>{t('A supplier sent 10 food kits at ₹500 each. The volunteer and camp lead counted separately.')}</p>
        {input('Volunteer count', driver, setDriver)}
        {input('Camp count', camp, setCamp)}
        <button className="btn btn-quiet" onClick={() => { setDriver(8); setCamp(7); setReview(false); }}>{t('Reset example')}</button>
      </section>
      <section aria-live="polite" className="card space-y-4">
        <h2>{t(agreed === 10 ? 'Counts match' : 'NGO review required')}</h2>
        <Balance value={result} />
        <p>{t('Assume the QR code, location, photo and recipient code all pass.')}</p>
        {disputed > 0 && <p>{t('Check disputed kits with the camp before sending replacements.')}</p>}
        {due > 0 && <p>{t('Both sides report a shortfall of at least')} {due}.</p>}
        {agreed < 10 && !review && <button className="btn btn-primary" onClick={() => setReview(true)}>{t('Simulate accepting only the agreed count')}</button>}
        {(review || agreed === 10) && <p className="font-bold text-brand">{t('Confirmed')} {agreed}/10. {t('Outstanding')} {10 - agreed}. {t('Total spent')} ₹5,000.</p>}
      </section>
    </div>
    <Link className="btn btn-quiet mt-6" to="/track">{t('Track a real code')}</Link>
  </Page>;
}

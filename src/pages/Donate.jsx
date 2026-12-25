import { useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { api, useLive } from '../api.js';
import { Empty, Page, Problem, rupees, Urgency, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

const loadRazorpay = () => new Promise((ok, no) => {
  if (window.Razorpay) return ok();
  const s = Object.assign(document.createElement('script'), { src: 'https://checkout.razorpay.com/v1/checkout.js', onload: ok, onerror: () => no(new Error('Could not load the payment window.')) });
  document.body.append(s);
});

export default function Donate() {
  const t = useT();
  const { config, user } = useApp();
  const [params] = useSearchParams();
  const needs = useLive('/needs').data;
  const campaigns = useLive('/campaigns').data;
  const [kind, setKind] = useState('money');
  const [needId, setNeedId] = useState(params.get('need') || '');
  const [campaignId] = useState(params.get('campaign') || '');
  const [amount, setAmount] = useState(1000);
  const [qty, setQty] = useState(1);
  const [name, setName] = useState('');
  const [contact, setContact] = useState('');
  const [anonymous, setAnonymous] = useState(false);
  const [state, setState] = useState({});
  useEffect(() => { if (user) setName(user.name); }, [user]);

  const open = (needs ?? []).filter((n) => n.status === 'verified' && (kind === 'money' ? n.gap > 0 : n.openUnits > 0 && n.category !== 'rescue'));
  const need = open.find((n) => n.id === needId);
  const campaign = campaigns?.find((c) => c.id === campaignId);

  async function give(e) {
    e.preventDefault();
    setState({ busy: true });
    try {
      if (kind === 'goods') {
        await api('/pledges', { body: { needId, qty, name, contact } });
        return setState({ pledged: true });
      }
      const r = await api('/donations', { body: { amount: +amount, needId: need?.id, campaignId, name, anonymous } });
      if (r.code) return setState({ code: r.code });
      await loadRazorpay();
      new window.Razorpay({
        key: r.razorpay.key, order_id: r.razorpay.orderId, amount: r.razorpay.amount, name: 'ReliefChain', theme: { color: '#5a32d6' },
        handler: (res) => api('/donations/verify', { body: res }).then((v) => setState({ code: v.code })).catch((x) => setState({ error: x.message })),
        modal: { ondismiss: () => setState({}) },
      }).open();
    } catch (err) { setState({ error: err.message }); }
  }

  if (state.code) return (
    <Page title={t('Thank you')}>
      <div className="card max-w-xl space-y-4">
        <p>{config?.payments === 'demo' ? t('Demo payment recorded. No money moved.') : t('Your payment was verified.')}</p>
        <p className="font-display text-3xl font-bold break-all text-brand">{state.code}</p>
        <Link to={`/track/${state.code}`} className="btn btn-primary">{t('See where it goes')}</Link>
      </div>
    </Page>
  );
  if (state.pledged) return <Page title={t('Pledge recorded')}><div className="card max-w-xl space-y-3"><p>{t('An NGO will contact you about pickup. Please do not send goods until they do.')}</p><button className="btn btn-quiet" onClick={() => setState({})}>{t('Pledge more')}</button></div></Page>;

  return (
    <Page title={t('Donate')} intro={t('Money goes to the need you pick, then to the most urgent gap. Goods are accepted only up to what is still needed, so nothing piles up unused.')}>
      <form onSubmit={give} className="grid max-w-3xl gap-4">
        <div className="grid grid-cols-2 gap-2">
          {[['money', t('Money')], ['goods', t('Goods')]].map(([k, l]) => <button type="button" key={k} aria-pressed={kind === k} onClick={() => { setKind(k); setState({}); }} className={`btn ${kind === k ? 'btn-primary' : 'btn-quiet'}`}>{l}</button>)}
        </div>
        {campaign && <p className="chip !whitespace-normal">Prioritising: {campaign.name}</p>}
        <div className="card grid gap-4">
          <label className="field">{kind === 'money' ? t('Put it towards') : t('Which need can you supply?')}
            <select className="input" value={need ? needId : ''} required={kind === 'goods'} onChange={(e) => setNeedId(e.target.value)}>
              <option value="">{kind === 'money' ? t('The most urgent need (automatic)') : t('Choose a need')}</option>
              {open.map((n) => <option key={n.id} value={n.id}>{n.label}, {n.place}: {kind === 'money' ? `${rupees(n.gap)} short` : `${n.openUnits} ${n.unit} short`}</option>)}
            </select>
          </label>
          {need && <p><Urgency need={need} /> <span className="text-muted">{need.description}</span></p>}
          {kind === 'money' ? (<>
            <div className="flex flex-wrap gap-2">{[250, 1000, 2500, 10000].map((a) => <button type="button" key={a} onClick={() => setAmount(a)} aria-pressed={+amount === a} className={`btn ${+amount === a ? 'btn-primary' : 'btn-quiet'}`}>{rupees(a)}</button>)}</div>
            <label className="field">Amount in rupees<input className="input" type="number" min="10" max="500000" required value={amount} onChange={(e) => setAmount(e.target.value)} /></label>
            {need?.unitCost > 0 && <p className="text-muted">About {Math.floor(amount / need.unitCost)} {need.unit} at {rupees(need.unitCost)} each.</p>}
          </>) : (
            <label className="field">Quantity {need && <span className="font-normal text-muted">up to {need.openUnits} {need.unit}</span>}<input className="input" type="number" min="1" max={need?.openUnits} required value={qty} onChange={(e) => setQty(e.target.value)} /></label>
          )}
          <label className="field">{t('Your name')}<input className="input" value={name} onChange={(e) => setName(e.target.value)} /></label>
          {kind === 'money'
            ? <label className="flex items-center gap-2"><input type="checkbox" className="size-4 accent-brand" checked={anonymous} onChange={(e) => setAnonymous(e.target.checked)} />Show me as Anonymous on the public ledger</label>
            : <label className="field">Phone or email for pickup<input className="input" required value={contact} onChange={(e) => setContact(e.target.value)} /></label>}
          <Problem error={state.error} />
          <button className="btn btn-primary" disabled={state.busy || config?.payments === 'off'}>{state.busy ? 'Working…' : kind === 'money' ? `Donate ${rupees(amount || 0)}` : 'Pledge goods'}</button>
          {kind === 'money' && config?.payments === 'demo' && <p className="text-sm text-muted">Demo checkout: no real money is charged.</p>}
        </div>
        {kind === 'goods' && needs && !open.length && <Empty>Every verified need is covered. Please do not send goods right now.</Empty>}
      </form>
    </Page>
  );
}

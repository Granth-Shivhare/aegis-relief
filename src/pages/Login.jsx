import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { api, session } from '../api.js';
import { Page, Problem, useApp } from '../components/ui.jsx';
import { useT } from '../i18n.js';

export default function Login() {
  const t = useT();
  const { config } = useApp();
  const go = useNavigate();
  const [mode, setMode] = useState('login');
  const [form, setForm] = useState({ email: '', password: '', name: '', role: 'donor' });
  const [state, setState] = useState({});
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });

  async function send(body, path) {
    setState({ busy: true });
    try {
      const r = await api(path, { body });
      if (r.pending) return setState({ pending: true });
      session.set(r);
      go('/dashboard');
    } catch (e) { setState({ error: e.message }); }
  }

  return (
    <Page title={mode === 'login' ? t('Sign in') : t('Create account')}>
      <div className="grid max-w-md gap-4">
        {config?.demo && (
          <div className="card">
            <h3>{t('Try a demo role')}</h3>
            <Link className="mt-3 inline-block font-bold text-brand underline" to="/operations?team=1">Choose a regional team or camp lead</Link>
            <div className="mt-3 flex flex-wrap gap-2">
              {['admin', 'ngo', 'donor', 'supplier', 'volunteer', 'auditor'].map((r) => <button key={r} className="btn btn-quiet capitalize" onClick={() => send({ email: `${r}@demo.in`, password: config.demoPassword }, '/auth/login')}>{r === 'ngo' ? 'NGO' : r}</button>)}
            </div>
          </div>
        )}
        {state.pending ? <p className="card">{t('Account created. An admin must approve it before you can sign in.')}</p> : (
          <form className="card grid gap-3" onSubmit={(e) => { e.preventDefault(); send(form, `/auth/${mode}`); }}>
            {mode === 'register' && (<>
              <label className="field">{t('Name or organisation')}<input className="input" required value={form.name} onChange={set('name')} /></label>
              <label className="field">{t('I am a')}
                <select className="input" value={form.role} onChange={set('role')}><option value="donor">Donor</option><option value="volunteer">Volunteer</option><option value="ngo">NGO (needs approval)</option><option value="supplier">Supplier (needs approval)</option><option value="auditor">Auditor (needs approval)</option></select>
              </label>
            </>)}
            <label className="field">{t('Email')}<input className="input" type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></label>
            <label className="field">{t('Password')}<input className="input" type="password" required minLength={mode === 'register' ? 8 : 1} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} value={form.password} onChange={set('password')} /></label>
            <Problem error={state.error} />
            <button className="btn btn-primary" disabled={state.busy}>{mode === 'login' ? t('Sign in') : t('Create account')}</button>
          </form>
        )}
        <button className="cursor-pointer text-left font-bold text-brand underline" onClick={() => { setMode(mode === 'login' ? 'register' : 'login'); setState({}); }}>{mode === 'login' ? t('New here? Create an account') : t('Already have an account? Sign in')}</button>
      </div>
    </Page>
  );
}

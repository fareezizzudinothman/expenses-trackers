import { useState } from 'react';
import { api } from '../api';
import { useApp } from '../store';
import { TopControls } from '../App';

export default function Auth() {
  const { t, login, lang, mode: theme, accent } = useApp();
  const [mode, setMode] = useState('login');
  const [f, setF] = useState({ username: '', password: '', confirm: '' });
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const set = (k) => (e) => setF({ ...f, [k]: e.target.value });

  async function submit(e) {
    e.preventDefault(); setErr('');
    if (mode === 'register' && f.password !== f.confirm) return setErr('mismatch');
    setBusy(true);
    try {
      const r = await api(`/auth/${mode}`, { method: 'POST', body: { username: f.username, password: f.password, language: lang, theme_mode: theme, theme_accent: accent } });
      login(r.token, r.user);
    } catch (e2) { setErr(e2.message); } finally { setBusy(false); }
  }

  return (
    <div className="auth-wrap">
      <div className="auth-top"><TopControls /></div>
      <form className="card auth" onSubmit={submit}>
        <h1>💰 {t('app')}</h1>
        <h2>{t(mode)}</h2>
        <label>{t('username')}<input value={f.username} onChange={set('username')} autoComplete="username" required /></label>
        <label>{t('password')}<input type="password" value={f.password} onChange={set('password')} autoComplete={mode === 'login' ? 'current-password' : 'new-password'} required /></label>
        {mode === 'register' && <label>{t('confirm')}<input type="password" value={f.confirm} onChange={set('confirm')} autoComplete="new-password" required /></label>}
        {err && <div className="error">{t(err)}</div>}
        <button className="btn primary" disabled={busy}>{t(mode)}</button>
        <p className="muted center-text">
          {mode === 'login' ? t('noAccount') : t('haveAccount')}{' '}
          <a href="#" onClick={(e) => { e.preventDefault(); setErr(''); setMode(mode === 'login' ? 'register' : 'login'); }}>
            {mode === 'login' ? t('register') : t('login')}
          </a>
        </p>
      </form>
    </div>
  );
}

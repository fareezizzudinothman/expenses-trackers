import { useEffect, useRef, useState } from 'react';
import { api, download } from '../api';
import { useApp } from '../store';
import { Swatches } from '../App';
import { CURRENCIES } from '../currencies';

export default function Settings() {
  const { t, user, setUser, logout } = useApp();
  const [msg, setMsg] = useState('');
  const [pw, setPw] = useState({ current: '', next: '' });
  const [backups, setBackups] = useState([]);
  const [busy, setBusy] = useState(false);
  const file = useRef();
  const flash = (m) => { setMsg(m); setTimeout(() => setMsg(''), 4000); };
  const loadBackups = () => user.is_admin && api('/backup').then(setBackups);
  useEffect(() => { loadBackups(); }, []);

  async function setCurrency(c) { setUser(await api('/auth/me', { method: 'PUT', body: { base_currency: c } })); flash(t('saved')); }
  async function changePw(e) {
    e.preventDefault();
    try { await api('/auth/password', { method: 'PUT', body: pw }); setPw({ current: '', next: '' }); flash(t('saved')); }
    catch (x) { flash(t(x.message)); }
  }
  async function backup() {
    setBusy(true);
    try { await api('/backup', { method: 'POST' }); loadBackups(); flash(t('saved')); } catch (x) { flash(t(x.message)); } finally { setBusy(false); }
  }
  async function importCsv(e) {
    const f = e.target.files[0]; if (!f) return;
    try {
      const r = await api('/data/import', { method: 'POST', body: await f.text(), raw: true });
      flash(`${t('imported')} ${r.imported} ${t('rows')}` + (r.failed.length ? ` (✗ ${r.failed.join(', ')})` : ''));
    } catch (x) { flash(t(x.message)); }
    e.target.value = '';
  }
  const mb = (n) => (n / 1024).toFixed(1) + ' KB';

  return (
    <>
      <div className="page-head"><h1>{t('settings')}</h1>{msg && <span className="chip">{msg}</span>}</div>
      <div className="grid g2e">
        <div className="card mobile-only"><h3>{t('account')}: {user.username}</h3>
          <p className="muted">{t('accent')}</p><Swatches />
          <button className="btn" style={{ marginTop: 16 }} onClick={logout}>🚪 {t('logout')}</button></div>
        <div className="card"><h3>{t('baseCurrency')}</h3>
          <select value={user.base_currency.trim()} onChange={(e) => setCurrency(e.target.value)}>
            {CURRENCIES.map((c) => <option key={c}>{c}</option>)}</select></div>
        <div className="card"><h3>{t('changePassword')}</h3>
          <form onSubmit={changePw}>
            <label>{t('current')}<input type="password" value={pw.current} onChange={(e) => setPw({ ...pw, current: e.target.value })} required /></label>
            <label>{t('newPassword')}<input type="password" value={pw.next} onChange={(e) => setPw({ ...pw, next: e.target.value })} required /></label>
            <button className="btn primary">{t('save')}</button></form></div>
        <div className="card"><h3>{t('data')} (CSV)</h3>
          <p className="muted">{t('importHint')}</p>
          <div className="row">
            <button className="btn" onClick={() => download('/data/export', 'transactions.csv')}>⬇️ {t('exportCsv')}</button>
            <button className="btn" onClick={() => file.current.click()}>⬆️ {t('importCsv')}</button>
            <input ref={file} type="file" accept=".csv,text/csv" hidden onChange={importCsv} /></div></div>
        <div className="card"><h3>{t('backup')}</h3>
          {!user.is_admin ? <p className="muted">{t('adminOnly')}</p> : (<>
            <p className="muted">{t('backupHint')}</p>
            <button className="btn primary" disabled={busy} onClick={backup}>💾 {t('createBackup')}</button>
            {backups.length === 0 ? <p className="muted">{t('noBackups')}</p> : backups.map((b) => (
              <div className="list-item" key={b.name}><span style={{ flex: 1, wordBreak: 'break-all' }}>{b.name}<div className="muted" style={{ fontSize: '.75rem' }}>{mb(b.size)}</div></span>
                <button className="btn sm" onClick={() => download('/backup/' + b.name, b.name)}>{t('download')}</button>
                <button className="btn sm danger" onClick={async () => { if (confirm(t('confirmDelete'))) { await api('/backup/' + b.name, { method: 'DELETE' }); loadBackups(); } }}>🗑️</button></div>))}
          </>)}</div>
      </div>
    </>
  );
}

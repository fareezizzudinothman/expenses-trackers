import { useEffect, useState } from 'react';
import { useLocation } from 'react-router-dom';
import { api } from '../api';
import { useApp } from '../store';
import Modal from '../Modal';
import { CURRENCIES, PAYMENTS, monthNow, today } from '../currencies';

export default function Transactions() {
  const { t, user, fmt, lang } = useApp();
  const [rows, setRows] = useState([]);
  const [cats, setCats] = useState([]);
  const [f, setF] = useState({ month: monthNow(), type: '', category_id: '', q: '' });
  const { state } = useLocation();
  const [edit, setEdit] = useState(() => (state?.add ? blank() : null));
  const [err, setErr] = useState('');

  const load = () => {
    const p = new URLSearchParams(Object.entries(f).filter(([, v]) => v));
    api('/transactions?' + p).then(setRows);
  };
  useEffect(() => { api('/categories').then(setCats); }, []);
  useEffect(load, [f]);

  function blank() { return { type: 'expense', category_id: '', amount: '', currency: user.base_currency.trim(), rate: '', tx_date: today(), note: '', payment_method: 'cash' }; }
  async function save(e) {
    e.preventDefault(); setErr('');
    try {
      await api(edit.id ? `/transactions/${edit.id}` : '/transactions', { method: edit.id ? 'PUT' : 'POST', body: edit });
      setEdit(null); load();
    } catch (x) { setErr(x.message); }
  }
  async function del(r) {
    if (!confirm(t('confirmDelete'))) return;
    await api(`/transactions/${r.id}`, { method: 'DELETE' }); load();
  }
  async function pay(r) { await api(`/transactions/${r.id}/pay`, { method: 'PUT' }); load(); }
  const open = (r) => { setErr(''); setEdit(r ? { ...r, currency: r.currency.trim(), tx_date: r.tx_date.slice(0, 10),
    rate: Number(r.rate_to_base) === 1 ? '' : Number(r.rate_to_base) } : blank()); };
  const sum = (ty) => rows.filter((r) => r.paid && r.type === ty).reduce((s, r) => s + Number(r.amount_base), 0);
  const typeCats = edit ? cats.filter((c) => c.type === edit.type) : [];
  const monthName = (d) => new Date(d.slice(0, 7) + '-01T00:00').toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-MY', { month: 'long' });
  // "For January · Paid with February salary", so late payments show which money was used.
  const remark = (r) => {
    if (!r.recurring_id) return '';
    const parts = [];
    if (r.total_payments && r.recurring_month) parts.push(`${r.payment_no} / ${r.total_payments}`);
    if (!r.recurring_month) parts.push(r.covers > 1 ? t('settledMonths').replace('{n}', r.covers) : t('settledLast'));
    if (r.recurring_month && r.recurring_month !== (r.paid ? r.tx_date : today()).slice(0, 7)) parts.push(t('forMonth').replace('{m}', monthName(r.recurring_month)));
    if (r.paid && r.type === 'expense') parts.push(t('paidWith').replace('{m}', monthName(r.tx_date)));
    return parts.join(' · ');
  };
  const same = edit && edit.currency === user.base_currency.trim();

  return (
    <>
      <div className="page-head"><h1>{t('transactions')}</h1><div className="spacer" />
        <button className="btn primary" onClick={() => open()}>+ {t('add')}</button></div>
      <div className="card" style={{ marginBottom: 16 }}>
        <div className="row">
          <input type="month" style={{ width: 160 }} value={f.month} onChange={(e) => setF({ ...f, month: e.target.value })} />
          <select style={{ width: 140 }} value={f.type} onChange={(e) => setF({ ...f, type: e.target.value, category_id: '' })}>
            <option value="">{t('all')}</option><option value="expense">{t('expense')}</option><option value="income">{t('income')}</option></select>
          <select style={{ width: 180 }} value={f.category_id} onChange={(e) => setF({ ...f, category_id: e.target.value })}>
            <option value="">{t('category')}: {t('all')}</option>
            {cats.filter((c) => !f.type || c.type === f.type).map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select>
          <input style={{ width: 180 }} placeholder={t('search')} value={f.q} onChange={(e) => setF({ ...f, q: e.target.value })} />
          <div className="spacer" />
          <span className="pos">+{fmt(sum('income'))}</span><span className="neg">−{fmt(sum('expense'))}</span>
        </div>
      </div>
      <div className="card tx-card">
        {rows.length === 0 ? <p className="muted">{t('none')}</p> : (
          <table>
            <thead><tr><th>{t('date')}</th><th>{t('category')}</th><th className="hide-m">{t('note')}</th><th className="hide-m">{t('payment')}</th><th className="num">{t('amount')}</th><th /></tr></thead>
            <tbody>{rows.map((r) => (
              <tr key={r.id}>
                <td className="date">{r.tx_date.slice(0, 10)}</td>
                <td><span className="chip" style={{ background: r.category_color + '28' }}>{r.category_icon} {r.category_name}</span>
                  {r.recurring_id && <div className="muted small"><span className="show-m">{r.note} </span>{remark(r)}</div>}
                  {!r.paid && <div className="unpaid">{t(r.type === 'income' ? 'notReceived' : 'notPaid')}</div>}</td>
                <td className="hide-m">{r.note}</td><td className="hide-m">{t(r.payment_method)}</td>
                <td className={'num ' + (r.type === 'income' ? 'pos' : 'neg')}>
                  {r.type === 'income' ? '+' : '−'}{fmt(r.amount, r.currency.trim())}
                  {r.currency.trim() !== user.base_currency.trim() && <div className="muted" style={{ fontSize: '.75rem' }}>≈ {fmt(r.amount_base)}</div>}
                </td>
                <td className="num acts">
                  {!r.paid && <><button className="btn sm primary" onClick={() => pay(r)}>{t(r.type === 'income' ? 'markReceived' : 'markPaid')}</button>{' '}</>}
                  <button className="btn sm" onClick={() => open(r)}>✏️</button>{' '}
                  <button className="btn sm danger" onClick={() => del(r)}>🗑️</button></td>
              </tr>))}</tbody>
          </table>)}
      </div>
      {edit && (
        <Modal onClose={() => setEdit(null)} title={t(edit.id ? 'edit' : 'add')}>
          <form onSubmit={save}>
            <div className="seg" style={{ marginBottom: 12 }}>
              {['expense', 'income'].map((ty) => (
                <button type="button" key={ty} className={edit.type === ty ? 'on' : ''} style={{ flex: 1 }}
                  onClick={() => setEdit({ ...edit, type: ty, category_id: '' })}>{t(ty)}</button>))}
            </div>
            <div className="row">
              <label style={{ flex: 2 }}>{t('amount')}<input type="number" step="0.01" min="0.01" value={edit.amount} onChange={(e) => setEdit({ ...edit, amount: e.target.value })} required /></label>
              <label style={{ flex: 1 }}>{t('currency')}<select value={edit.currency} onChange={(e) => setEdit({ ...edit, currency: e.target.value, rate: '' })}>
                {[...new Set([edit.currency, ...CURRENCIES])].map((c) => <option key={c}>{c}</option>)}</select></label>
            </div>
            {!same && <label>{t('rate')} ({edit.currency} → {user.base_currency.trim()})
              <input type="number" step="any" placeholder={t('rateHint')} value={edit.rate} onChange={(e) => setEdit({ ...edit, rate: e.target.value })} /></label>}
            <label>{t('category')}<select value={edit.category_id} onChange={(e) => setEdit({ ...edit, category_id: e.target.value })} required>
              <option value="" />{typeCats.map((c) => <option key={c.id} value={c.id}>{c.icon} {c.name}</option>)}</select></label>
            <div className="row">
              <label style={{ flex: 1 }}>{t('date')}<input type="date" value={edit.tx_date} onChange={(e) => setEdit({ ...edit, tx_date: e.target.value, rate: '' })} required /></label>
              <label style={{ flex: 1 }}>{t('payment')}<select value={edit.payment_method} onChange={(e) => setEdit({ ...edit, payment_method: e.target.value })}>
                {PAYMENTS.map((p) => <option key={p} value={p}>{t(p)}</option>)}</select></label>
            </div>
            <label>{t('note')}<input value={edit.note} onChange={(e) => setEdit({ ...edit, note: e.target.value })} /></label>
            {edit.id && (edit.recurring_id || !edit.paid) && <label className="check"><input type="checkbox" checked={edit.paid} onChange={(e) => setEdit({ ...edit, paid: e.target.checked, ...(e.target.checked && { tx_date: today() }) })} />
              {t(edit.type === 'income' ? 'received' : 'paid')}</label>}
            {err && <div className="error">{t(err)}</div>}
            <div className="row"><button className="btn primary">{t('save')}</button>
              <button type="button" className="btn" onClick={() => setEdit(null)}>{t('cancel')}</button></div>
          </form>
        </Modal>)}
    </>
  );
}

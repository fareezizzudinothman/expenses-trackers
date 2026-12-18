import { useEffect, useState } from 'react';
import { api } from './api';
import { useApp } from './store';

// Under the History filters: this month's fixed expenses, paid and not yet paid.
// Grouped by the month they are for, so a January bill paid in February shows here in January as paid.
export default function FixedStatus({ month, tick, onPay }) {
  const { t, fmt, lang } = useApp();
  const [rows, setRows] = useState(null);
  const [open, setOpen] = useState(() => localStorage.fixedStatusOpen !== '0');
  useEffect(() => { let live = true; api('/transactions/fixed-status?month=' + month).then((r) => live && setRows(r)).catch(() => {}); return () => { live = false; }; }, [month, tick]);
  if (!rows || !rows.length) return null;
  const paid = rows.filter((r) => r.paid), unpaid = rows.filter((r) => !r.paid);
  const sum = (list) => list.reduce((s, r) => s + Number(r.amount_base), 0);
  const share = Math.round((sum(paid) / (sum(rows) || 1)) * 100);
  const day = (d) => new Date(d.slice(0, 10) + 'T00:00').toLocaleDateString(lang === 'ms' ? 'ms-MY' : 'en-MY', { day: 'numeric', month: 'short' });
  const toggle = () => { localStorage.fixedStatusOpen = open ? '0' : '1'; setOpen(!open); };
  const item = (r) => (
    <div className="fs-item" key={r.id}>
      <span className="cat-icon">{r.category_icon}</span>
      <div className="grow"><b>{r.note}</b>
        <div className="muted small">{r.paid ? `✓ ${t('paidOn').replace('{d}', day(r.tx_date))}` : `${t('due')} ${day(r.tx_date)}`}</div></div>
      <b>{fmt(r.amount, r.currency.trim())}</b>
      {!r.paid && <button className="btn sm primary" onClick={() => onPay(r)}>{t('markPaid')}</button>}
    </div>);
  return (
    <section className="card fixed-status">
      <button type="button" className="fs-head" onClick={toggle} aria-expanded={open}>
        <h3>📅 {t('fixedThisMonth')}</h3>
        <span className="fs-sum"><span className="pos">✓ {paid.length} · {fmt(sum(paid))}</span>
          <span className={unpaid.length ? 'unpaid' : 'muted'}>⏳ {unpaid.length} · {fmt(sum(unpaid))}</span></span>
        <span className="fs-caret">{open ? '▲' : '▼'}</span>
      </button>
      <div className="meter ok" title={`${share}%`}><div style={{ width: share + '%' }} /></div>
      {open && (
        <div className="fs-cols">
          <div><h4>{t('notPaid')} ({unpaid.length})</h4>{unpaid.length ? unpaid.map(item) : <p className="muted small">✓ {t('allPaid')}</p>}</div>
          <div><h4>{t('paidList')} ({paid.length})</h4>{paid.length ? paid.map(item) : <p className="muted small">{t('none')}</p>}</div>
        </div>)}
    </section>
  );
}

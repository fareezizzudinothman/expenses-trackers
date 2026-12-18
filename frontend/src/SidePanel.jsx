import { useEffect, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { api } from './api';
import { useApp } from './store';
import Installment from './Installment';
import { monthNow, today, DATA_CHANGED, dataChanged } from './currencies';

// A tab on the right edge of every page. It opens a panel with what is due this month, instalments and
// recent transactions. Clicking or tapping anywhere outside it (or Esc) closes it.
export default function SidePanel() {
  const { t, fmt, lang } = useApp();
  const [open, setOpen] = useState(false);
  const [d, setD] = useState(null);
  const [plans, setPlans] = useState([]);
  const [tick, setTick] = useState(0);
  const { pathname } = useLocation();
  const locale = lang === 'ms' ? 'ms-MY' : 'en-MY';
  const day = (s) => new Date(s.slice(0, 10) + 'T00:00').toLocaleDateString(locale, { day: 'numeric', month: 'short' });

  useEffect(() => { const h = () => setTick((x) => x + 1); window.addEventListener(DATA_CHANGED, h); return () => window.removeEventListener(DATA_CHANGED, h); }, []);
  // Loaded on every page change too, so the count on the tab stays right.
  useEffect(() => {
    let live = true;
    Promise.all([api('/dashboard?month=' + monthNow()), api('/recurring')]).then(([a, b]) => {
      if (!live) return;
      setD(a); setPlans(b.filter((x) => x.total_payments && x.paid_count < x.total_payments));
    }).catch(() => {});
    return () => { live = false; };
  }, [tick, pathname]);
  useEffect(() => { setOpen(false); }, [pathname]);
  useEffect(() => {
    if (!open) return;
    const key = (e) => e.key === 'Escape' && setOpen(false);
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [open]);

  async function pay(id) { await api(`/transactions/${id}/pay`, { method: 'PUT' }); dataChanged(); }
  const due = d?.pending.length || 0;

  return (
    <>
      <button className={'sp-tab' + (open ? ' hidden' : '')} onClick={() => setOpen(true)} aria-label={t('quickView')} aria-expanded={open}>
        <span>📋</span>{due > 0 && <b className="sp-badge">{due}</b>}
      </button>
      {open && <div className="sp-back" onClick={() => setOpen(false)} />}
      <aside className={'side-panel' + (open ? ' open' : '')} aria-hidden={!open}>
        <div className="sp-head"><h2>{t('quickView')}</h2><button className="btn sm" aria-label={t('close')} onClick={() => setOpen(false)}>✕</button></div>
        {d && (<>
          <section className="sp-sec"><div className="card-head"><h3>{t('upcoming')}</h3><Link to="/fixed">{t('viewAll')}</Link></div>
            {d.pending.length === 0 && <p className="muted">✓ {t('allPaid')}</p>}
            {d.pending.map((r) => (
              <div className="list-item pending" key={r.id}><span className="cat-icon">{r.category_icon}</span>
                <div className="grow"><b>{r.note}</b><div className="muted small">
                  {r.tx_date < today() ? <span className="unpaid">{t('overdue')}</span> : t('due')} {day(r.tx_date)}</div></div>
                <div className="sp-right"><b className={r.type === 'income' ? 'pos' : ''}>{r.type === 'income' ? '+' : '−'}{fmt(r.amount, r.currency.trim())}</b>
                  <button className="btn sm" onClick={() => pay(r.id)}>{t(r.type === 'income' ? 'markReceived' : 'markPaid')}</button></div></div>))}
          </section>
          <section className="sp-sec"><div className="card-head"><h3>{t('installments')}</h3><Link to="/fixed">{t('viewAll')}</Link></div>
            {plans.length === 0 && <p className="muted">{t('none')}</p>}
            {plans.map((p) => <Installment key={p.id} p={p} />)}
          </section>
          <section className="sp-sec"><div className="card-head"><h3>{t('recent')}</h3><Link to="/transactions">{t('viewAll')}</Link></div>
            {d.recent.length === 0 && <p className="muted">{t('none')}</p>}
            {d.recent.map((r) => (
              <div className="list-item" key={r.id}><span className="cat-icon">{r.category_icon}</span>
                <div className="grow"><b>{r.category_name}</b><div className="muted small">{day(r.tx_date)}{r.note && ` · ${r.note}`}</div></div>
                <b className={r.type === 'income' ? 'pos' : ''}>{r.type === 'income' ? '+' : '−'}{fmt(r.amount, r.currency.trim())}</b></div>))}
          </section>
        </>)}
      </aside>
    </>
  );
}

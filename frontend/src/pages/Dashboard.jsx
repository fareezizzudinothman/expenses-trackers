import { useEffect, useState } from 'react';
import { api } from '../api';
import { useApp } from '../store';
import { monthNow } from '../currencies';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell, Legend } from 'recharts';

export default function Dashboard() {
  const { t, fmt, user } = useApp();
  const [month, setMonth] = useState(monthNow());
  const [d, setD] = useState(null);
  useEffect(() => { api('/dashboard?month=' + month).then(setD); }, [month]);
  if (!d) return null;
  const bal = d.income - d.expense;
  const tip = { contentStyle: { background: 'var(--card)', border: '1px solid var(--border)', borderRadius: 8 }, formatter: (v) => fmt(v) };

  return (
    <>
      <div className="page-head"><h1>{t('dashboard')}</h1><div className="spacer" />
        <input type="month" style={{ width: 160 }} value={month} onChange={(e) => e.target.value && setMonth(e.target.value)} /></div>
      <div className="grid g3" style={{ marginBottom: 16 }}>
        <div className="card stat"><div className="label">{t('income')}</div><div className="value pos">{fmt(d.income)}</div></div>
        <div className="card stat"><div className="label">{t('expense')}</div><div className="value neg">{fmt(d.expense)}</div></div>
        <div className="card stat"><div className="label">{t('balance')}</div><div className={'value ' + (bal >= 0 ? 'pos' : 'neg')}>{fmt(bal)}</div></div>
      </div>
      <div className="grid g2" style={{ marginBottom: 16 }}>
        <div className="card"><h3>{t('last6')}</h3>
          <div style={{ height: 260 }}><ResponsiveContainer>
            <BarChart data={d.series}><CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
              <XAxis dataKey="month" stroke="var(--muted)" fontSize={12} /><YAxis stroke="var(--muted)" fontSize={12} width={50} />
              <Tooltip {...tip} /><Legend />
              <Bar dataKey="income" name={t('income')} fill="#16a34a" radius={[4, 4, 0, 0]} />
              <Bar dataKey="expense" name={t('expense')} fill="#dc2626" radius={[4, 4, 0, 0]} />
            </BarChart></ResponsiveContainer></div></div>
        <div className="card"><h3>{t('byCategory')}</h3>
          {d.by_category.length === 0 ? <p className="muted">{t('none')}</p> : (
            <div style={{ height: 260 }}><ResponsiveContainer>
              <PieChart><Pie data={d.by_category} dataKey="total" nameKey="name" innerRadius={50} outerRadius={85}>
                {d.by_category.map((c, i) => <Cell key={i} fill={c.color} />)}</Pie><Tooltip {...tip} /></PieChart>
            </ResponsiveContainer></div>)}
        </div>
      </div>
      <div className="grid g2e">
        <div className="card"><h3>{t('byCategory')}</h3>
          {d.by_category.map((c) => (
            <div className="list-item" key={c.name}><span className="dot" style={{ background: c.color }} />
              <span>{c.icon} {c.name}</span><span className="spacer" /><b>{fmt(c.total)}</b></div>))}
          {d.by_category.length === 0 && <p className="muted">{t('none')}</p>}</div>
        <div className="card"><h3>{t('recent')}</h3>
          {d.recent.map((r) => (
            <div className="list-item" key={r.id}><span>{r.category_icon}</span>
              <div><b>{r.category_name}</b><div className="muted" style={{ fontSize: '.8rem' }}>{r.tx_date.slice(0, 10)} {r.note}</div></div>
              <span className="spacer" /><b className={r.type === 'income' ? 'pos' : 'neg'}>{r.type === 'income' ? '+' : '−'}{fmt(r.amount, r.currency.trim())}</b></div>))}
          {d.recent.length === 0 && <p className="muted">{t('none')}</p>}</div>
      </div>
    </>
  );
}

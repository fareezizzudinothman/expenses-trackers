import { Routes, Route, Navigate, NavLink, Link } from 'react-router-dom';
import { useApp } from './store';
import Auth from './pages/Auth';
import Dashboard from './pages/Dashboard';
import Transactions from './pages/Transactions';
import Categories from './pages/Categories';
import Budgets from './pages/Budgets';
import Fixed from './pages/Fixed';
import Settings from './pages/Settings';
import Profile from './pages/Profile';
import Avatar from './Avatar';
import InstallButton from './InstallButton';

const ACCENTS = ['blue', 'green', 'purple', 'orange', 'red'];
const NAV = [
  ['/', 'dashboard', '📊'], ['/transactions', 'transactions', '💸'],
  ['/fixed', 'fixed', '📅'], ['/budgets', 'budgets', '🎯'], ['/categories', 'categories', '🏷️'], ['/settings', 'settings', '⚙️'],
];

export function Swatches() {
  const { t, accent, pref } = useApp();
  return (
    <div className="swatches" title={t('accent')}>
      {ACCENTS.map((a) => (
        <button key={a} className={`sw sw-${a} ${accent === a ? 'on' : ''}`} onClick={() => pref({ theme_accent: a })} aria-label={a} />
      ))}
    </div>
  );
}

export function TopControls() {
  const { t, lang, mode, pref } = useApp();
  return (
    <div className="controls">
      <InstallButton />
      <div className="seg" title={t('language')}>
        <button className={lang === 'en' ? 'on' : ''} onClick={() => pref({ language: 'en' })}>EN</button>
        <button className={lang === 'ms' ? 'on' : ''} onClick={() => pref({ language: 'ms' })}>BM</button>
      </div>
      <button className="icon-btn" title={t('theme')} onClick={() => pref({ theme_mode: mode === 'dark' ? 'light' : 'dark' })}>
        {mode === 'dark' ? '☀️' : '🌙'}
      </button>
      <Swatches />
    </div>
  );
}

export default function App() {
  const { user, ready, t, logout } = useApp();
  if (!ready) return <div className="center">…</div>;
  if (!user) return <Auth />;
  return (
    <div className="layout">
      <aside className="sidebar">
        <div className="brand">💰 {t('app')}</div>
        {NAV.map(([to, k, i]) => (
          <NavLink key={to} to={to} end={to === '/'} className="nav"><span>{i}</span>{t(k)}</NavLink>
        ))}
        <button className="nav logout" onClick={logout}><span>🚪</span>{t('logout')}</button>
      </aside>
      <div className="main">
        <header className="topbar">
          <div className="brand mobile-only" title={t('app')}>💰<span className="brand-text"> {t('app')}</span></div>
          <div className="spacer" />
          <Link to="/profile" className="who" aria-label={t('profile')}><Avatar user={user} /><span>{user.username}</span></Link>
          <TopControls />
        </header>
        <main className="content">
          <Routes>
            <Route path="/" element={<Dashboard />} />
            <Route path="/transactions" element={<Transactions />} />
            <Route path="/categories" element={<Categories />} />
            <Route path="/fixed" element={<Fixed />} />
            <Route path="/budgets" element={<Budgets />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="/profile" element={<Profile />} />
            <Route path="*" element={<Navigate to="/" />} />
          </Routes>
        </main>
      </div>
      <nav className="bottomnav">
        {NAV.map(([to, k, i]) => (
          <NavLink key={to} to={to} end={to === '/'} className="bn"><span>{i}</span><small>{t(k)}</small></NavLink>
        ))}
      </nav>
    </div>
  );
}

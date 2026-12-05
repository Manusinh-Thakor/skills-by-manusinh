import { useEffect, useState, type ReactNode } from 'react';
import type { Page } from '../config/types';
import { RANGES, type RangeKey } from '../lib/range';
import type { ThemeChoice } from '../lib/prefs';
import { isDemo } from '../lib/supabase';
import { Icon } from '../ui/Icon';

interface Props {
  name: string;
  pages: Page[];
  showHealth: boolean;
  current: string;
  title: string;
  rangeKey: RangeKey;
  onRange: (k: RangeKey) => void;
  showRange: boolean;
  theme: ThemeChoice;
  onTheme: (t: ThemeChoice) => void;
  email: string | null;
  onSignOut: (() => void) | null;
  children: ReactNode;
}

const NEXT_THEME: Record<ThemeChoice, ThemeChoice> = { system: 'light', light: 'dark', dark: 'system' };
const THEME_ICON = { system: 'monitor', light: 'sun', dark: 'moon' } as const;
const THEME_TEXT = { system: 'Theme: device', light: 'Theme: light', dark: 'Theme: dark' } as const;

export function Shell(p: Props) {
  const [menuOpen, setMenuOpen] = useState(false);

  useEffect(() => setMenuOpen(false), [p.current]);
  useEffect(() => {
    if (!menuOpen) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setMenuOpen(false);
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [menuOpen]);

  const nav = [...p.pages.map((pg) => ({ id: pg.id, title: pg.title, icon: pg.icon })), ...(p.showHealth ? [{ id: 'health', title: 'Health', icon: 'health' as const }] : [])];

  return (
    <div className={`shell${menuOpen ? ' menu-open' : ''}`}>
      <aside className="sidebar" aria-label="Main">
        <div className="brand">
          <span className="brand-mark"><Icon name="chart" size={16} /></span>
          <span className="brand-name" title={p.name}>{p.name}</span>
        </div>
        <nav className="nav">
          {nav.map((n) => (
            <a key={n.id} href={`#/${n.id}`} aria-current={p.current === n.id ? 'page' : undefined} title={n.title}>
              <Icon name={n.icon} />
              <span className="nav-label">{n.title}</span>
            </a>
          ))}
        </nav>
        <div className="sidebar-foot">
          {p.email && <div className="who" title={p.email}>{p.email}</div>}
          <button className="btn btn-ghost" onClick={() => p.onTheme(NEXT_THEME[p.theme])} title={THEME_TEXT[p.theme]} aria-label={`${THEME_TEXT[p.theme]}. Change theme`}>
            <Icon name={THEME_ICON[p.theme]} />
            <span className="btn-label">{THEME_TEXT[p.theme]}</span>
          </button>
          {p.onSignOut && (
            <button className="btn btn-ghost" onClick={p.onSignOut} title="Sign out">
              <Icon name="logout" />
              <span className="btn-label">Sign out</span>
            </button>
          )}
        </div>
      </aside>
      {menuOpen && <div style={{ position: 'fixed', inset: 0, zIndex: 15 }} onClick={() => setMenuOpen(false)} aria-hidden="true" />}

      <div className="main">
        <header className="topbar">
          <button className="btn btn-ghost btn-icon menu-btn" onClick={() => setMenuOpen(true)} aria-label="Open menu" aria-expanded={menuOpen}>
            <Icon name="menu" />
          </button>
          <h1>{p.title}</h1>
          {isDemo && <span className="demo-badge">Demo data</span>}
          <span className="spacer" />
          {p.showRange && (
            <div className="segmented" role="group" aria-label="Date range">
              {RANGES.map((r) => (
                <button key={r.key} aria-pressed={p.rangeKey === r.key} onClick={() => p.onRange(r.key)} title={r.long}>
                  {r.label}
                </button>
              ))}
            </div>
          )}
        </header>
        <main className="content">{p.children}</main>
      </div>
    </div>
  );
}

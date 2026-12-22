import type { ReactNode } from 'react';
import { Icon } from './icon';

type NavItem = { href: string; label: string; current: boolean };

export function Shell({ name, items, foot, children }: { name: string; items: NavItem[]; foot?: ReactNode; children: ReactNode }) {
  return (
    <div className="ui-shell">
      <nav className="ui-nav" aria-label="Main">
        <span className="ui-nav-name">{name}</span>
        <div className="ui-nav-items">
          {items.map((i) => (
            <a key={i.href} href={i.href} aria-current={i.current ? 'page' : undefined}>{i.label}</a>
          ))}
        </div>
        {foot && <div className="ui-nav-foot">{foot}</div>}
      </nav>
      {children}
    </div>
  );
}

export function Page({ title, summary, action, children }: { title: string; summary?: ReactNode; action?: ReactNode; children?: ReactNode }) {
  return (
    <main className="ui-page">
      <header className="ui-page-head">
        <div>
          <h1>{title}</h1>
          {summary && <p>{summary}</p>}
        </div>
        {action}
      </header>
      {children}
    </main>
  );
}

export function Section({ title, note, action, children }: { title: string; note?: string; action?: ReactNode; children: ReactNode }) {
  return (
    <section className="ui-section">
      <div className="ui-section-head">
        <h2>{title}</h2>
        {action}
      </div>
      {note && <p className="ui-section-note">{note}</p>}
      {children}
    </section>
  );
}

/** Main content with a narrower column beside it, stacked when the window is small. */
export function Split({ children, aside }: { children: ReactNode; aside: ReactNode }) {
  return (
    <div className="ui-split">
      <div>{children}</div>
      <aside>{aside}</aside>
    </div>
  );
}

/** For empty states, errors and results. An empty or error message must say what to do next. */
export function Message({ title, tone = 'plain', children, action }: { title: string; tone?: 'plain' | 'good' | 'bad'; children: ReactNode; action?: ReactNode }) {
  return (
    <div className={`ui-message is-${tone}`} role={tone === 'plain' ? undefined : 'status'}>
      <h3>{tone !== 'plain' && <Icon tone={tone} />}{title}</h3>
      <p>{children}</p>
      {action}
    </div>
  );
}

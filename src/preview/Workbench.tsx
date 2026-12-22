import { useLayoutEffect, useState } from 'react';
import { styles, type systemStyle } from '../themes';
import { COLORS, type Effects } from '../themes/style';
import { Button, Page, SelectField } from '../ui';

const root = () => document.documentElement.style;

/** Changes colors on the page at once. Nothing is saved: the result is copied into the style's file. Give it the style id as its key. */
export function Tune({ style, onClose }: { style: ReturnType<typeof systemStyle>; onClose: () => void }) {
  const [edits, setEdits] = useState<Record<string, string>>({});
  const [resets, setResets] = useState(0);
  const [copied, setCopied] = useState('');
  const clear = () => COLORS.forEach((c) => root().removeProperty(`--color-${c}`));
  useLayoutEffect(() => clear, []);

  const css = Object.entries(edits).map(([c, value]) => `--color-${c}: ${value};`).join('\n');
  const copy = () => navigator.clipboard.writeText(css).then(() => setCopied('Copied.'), () => setCopied('Copying failed. Select the text instead.'));
  return (
    <aside className="pv-tune" aria-label="Tune colors">
      <div className="ui-section-head"><h2>{style.name} colors</h2><Button kind="text" onClick={onClose}>Close</Button></div>
      {COLORS.map((c) => (
        <label key={`${c}.${resets}`}>
          {c.replaceAll('-', ' ')}
          <input
            type="color"
            // The page's own value, read once the style is on the page.
            ref={(el) => { if (el) el.value = getComputedStyle(document.documentElement).getPropertyValue(`--color-${c}`).trim(); }}
            onInput={(e) => {
              const { value } = e.currentTarget;
              root().setProperty(`--color-${c}`, value);
              setEdits((all) => ({ ...all, [c]: value }));
              setCopied('');
            }}
          />
        </label>
      ))}
      {css && (
        <>
          <p className="ui-muted ui-small">To keep these, replace the same lines in src/themes/{style.id}/tokens.css.</p>
          <pre>{css}</pre>
          <div className="ui-form-actions">
            <Button kind="primary" onClick={copy}>Copy</Button>
            <Button onClick={() => { clear(); setEdits({}); setResets((n) => n + 1); }}>Reset</Button>
            <span role="status">{copied}</span>
          </div>
        </>
      )}
    </aside>
  );
}

/** One screen in every style at once. Each frame is a full page, because a style applies to a whole page. */
export function Compare({ screens, effects }: { screens: string[]; effects: Effects }) {
  const [screen, setScreen] = useState(screens[0] ?? '');
  return (
    <Page title="All styles" summary="The same screen in every style.">
      <SelectField label="Screen" value={screen} onChange={(e) => setScreen(e.target.value)} options={screens.map((s) => ({ value: s, label: s }))} />
      <div className="pv-frames">
        {styles.map((s) => (
          <section key={s.id}>
            <h2>{s.name}</h2>
            <iframe title={`${screen} in ${s.name}`} src={`#${screen}/${s.id}/${effects}/bare`} />
          </section>
        ))}
      </div>
    </Page>
  );
}

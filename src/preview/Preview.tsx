import { useEffect, useState } from 'react';
import { NotDrawn } from '../app/NotDrawn';
import { styles, StyleRoot, systemStyle } from '../themes';
import { EFFECTS, type Effects } from '../themes/style';
import { Button, SelectField, Shell } from '../ui';
import { HomeSample, SettingsSample } from './AppScreens';
import { Components } from './Components';
import { EXPERIENCES } from './Experiences';
import { LIBRARY } from './Library';
import { Mcat } from './Mcat';
import './preview.css';
import { TIMELINE } from './Timeline';
import { Compare, Tune } from './Workbench';

const SCREENS = {
  home: <HomeSample key="filled" sample="filled" />,
  'home-log': <HomeSample key="log" sample="log" />,
  'home-start': <HomeSample key="start" sample="start" />,
  'home-none': <HomeSample key="none" sample="none" />,
  'home-lost': <HomeSample key="lost" sample="lost" />,
  mcat: <Mcat key="today" />,
  'mcat-log': <Mcat key="log" start="log" />,
  'mcat-question': <Mcat key="question" start="question" />,
  'mcat-answered': <Mcat key="answered" start="answered" />,
  ...EXPERIENCES,
  ...TIMELINE,
  ...LIBRARY,
  components: <Components />,
  settings: <SettingsSample key="settings" />,
  'settings-problem': <SettingsSample key="problem" broken />,
  'not-drawn': <NotDrawn error="RangeError: Invalid time value (sample)" />,
};
type Screen = keyof typeof SCREENS | 'compare';

const NAV: [Screen, string][] = [['home', 'Home'], ['mcat', 'MCAT'], ['experiences', 'Experiences'], ['timeline', 'Timeline'], ['library', 'Library'], ['components', 'Components'], ['settings', 'Settings'], ['compare', 'All styles']];

// The address holds the state, so tools/shots.mjs can open any screen: #timeline/dark/calm
// A fourth part, "bare", leaves out the navigation. The comparison page uses it.
function read() {
  const [screen = '', look, effects, bare] = location.hash.slice(1).split('/');
  return {
    bare: bare === 'bare',
    screen: (screen in SCREENS || screen === 'compare' ? screen : 'mcat') as Screen,
    style: styles.find((s) => s.id === look) ?? systemStyle('light'),
    effects: EFFECTS.find((e) => e === effects) ?? 'full',
  };
}

/** The style workbench: every sample screen in every style. */
export function Preview() {
  const [{ screen, style, effects, bare }, setAddress] = useState(read);
  const [tuning, setTuning] = useState(false);
  useEffect(() => {
    const update = () => setAddress(read());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);
  const go = (to: Screen, look = style.id, level: Effects = effects) => `#${to}/${look}/${level}`;
  if (bare && screen !== 'compare') return <StyleRoot id={style.id} effects={effects}>{SCREENS[screen]}</StyleRoot>;

  return (
    <StyleRoot id={style.id} effects={effects}>
      <Shell
        name="Style workbench"
        items={NAV.map(([id, label]) => ({ href: go(id), label, current: screen.startsWith(id) }))}
        foot={
          <div className="pv-tools">
            <SelectField
              label="Style" value={style.id} onChange={(e) => { location.hash = go(screen, e.target.value); }}
              options={styles.map((s) => ({ value: s.id, label: s.name }))}
            />
            <SelectField
              label="Effects" value={effects} onChange={(e) => { location.hash = go(screen, style.id, e.target.value as Effects); }}
              options={[{ value: 'full', label: 'Full' }, { value: 'calm', label: 'Calm' }, { value: 'off', label: 'Off' }]}
            />
            <Button aria-expanded={tuning} onClick={() => setTuning(!tuning)}>Tune colors</Button>
          </div>
        }
      >
        {screen === 'compare' ? <Compare screens={Object.keys(SCREENS)} effects={effects} /> : SCREENS[screen]}
      </Shell>
      {tuning && <Tune key={style.id} style={style} onClose={() => setTuning(false)} />}
    </StyleRoot>
  );
}

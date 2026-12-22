import { useEffect, useState } from 'react';
import { applyTheme, type Mode } from '../themes';
import '../themes/test.css';
import { SelectField, Shell } from '../ui';
import { Components } from './Components';
import { Experiences } from './Experiences';
import { Mcat } from './Mcat';
import './preview.css';
import { Timeline } from './Timeline';

const SCREENS = {
  mcat: <Mcat key="today" />,
  'mcat-log': <Mcat key="log" start="log" />,
  'mcat-question': <Mcat key="question" start="question" />,
  'mcat-answered': <Mcat key="answered" start="answered" />,
  experiences: <Experiences key="list" />,
  'experiences-log': <Experiences key="log" log />,
  timeline: <Timeline />,
  components: <Components />,
};
type Screen = keyof typeof SCREENS;

const NAV: [Screen, string][] = [['mcat', 'MCAT'], ['experiences', 'Experiences'], ['timeline', 'Timeline'], ['components', 'Components']];
const LOOKS: Record<string, [string, Mode]> = { light: ['plain', 'light'], dark: ['plain', 'dark'], test: ['test', 'light'] };

// The address holds the state, so tools/shots.mjs can open any screen: #timeline/dark
function read(): [Screen, string] {
  const [screen = '', look = ''] = location.hash.slice(1).split('/');
  return [screen in SCREENS ? (screen as Screen) : 'mcat', look in LOOKS ? look : 'light'];
}

// The theme goes on before anything renders. Otherwise a focused field scrolls to where it was without styles.
function open() {
  const address = read();
  applyTheme(...(LOOKS[address[1]] ?? ['plain', 'light']));
  return address;
}

export function Preview() {
  const [[screen, look], setAddress] = useState(open);
  useEffect(() => {
    const update = () => setAddress(open());
    window.addEventListener('hashchange', update);
    return () => window.removeEventListener('hashchange', update);
  }, []);

  return (
    <Shell
      name="Premed App"
      items={NAV.map(([id, label]) => ({ href: `#${id}/${look}`, label, current: screen.startsWith(id) }))}
      foot={
        <SelectField
          label="Style" value={look} onChange={(e) => { location.hash = `${screen}/${e.target.value}`; }}
          options={[{ value: 'light', label: 'Light' }, { value: 'dark', label: 'Dark' }, { value: 'test', label: 'Test' }]}
        />
      }
    >
      {SCREENS[screen]}
    </Shell>
  );
}

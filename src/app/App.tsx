import { useCallback, useEffect, useState } from 'react';
import { dataStatus, secondFolder, showWindow, type DataStatus, type SecondFolder } from '../core/data';
import { APP_NAME } from '../core/name';
import { href, useAddress } from '../core/navigation';
import { loadSettings } from '../core/settings';
import { StyleRoot } from '../themes';
import { Shell } from '../ui';
import { Home } from './Home';
import { dated, modules } from './modules';
import { Settings, useLook } from './Settings';

const HOUR = 60 * 60 * 1000;

export function App() {
  const { style, effects } = useLook();
  const [place = '', ...path] = useAddress();
  const [status, setStatus] = useState<DataStatus | null>(null);
  const [error, setError] = useState('');
  const [second, setSecond] = useState<SecondFolder | null>(null);
  // Goes up when all data was replaced, so screens start over and read it again.
  const [version, setVersion] = useState(0);

  const load = useCallback(() => {
    dataStatus().then((s) => { setStatus(s); setError(''); }, (e) => setError(String(e)));
    secondFolder().then(setSecond, (e) => setSecond({ folder: null, problem: String(e) }));
  }, []);
  useEffect(() => {
    load();
    const timer = setInterval(load, HOUR);
    return () => clearInterval(timer);
  }, [load]);
  const restored = async () => {
    // If this fails, the status says why.
    await loadSettings().catch(() => {});
    setVersion((v) => v + 1);
    load();
  };

  // The style is on the page by now, so the window opens in the right colors.
  useEffect(() => {
    showWindow(getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()).catch(() => {});
  }, []);
  useEffect(() => { document.documentElement.scrollTop = 0; }, [place]);

  const problem = error || status?.problem;
  const open = problem ? undefined : modules.find((m) => m.id === place);
  const shared = { status, problem, second, onRestored: () => void restored() };
  const items = [
    { href: href(), label: 'Home', current: !open && place !== 'settings' },
    ...modules.map((m) => ({ href: href(m.id), label: m.name, current: m === open })),
    { href: href('settings'), label: 'Settings', current: place === 'settings' },
  ];

  return (
    <StyleRoot id={style} effects={effects}>
      <title>{APP_NAME}</title>
      <Shell name={APP_NAME} items={items}>
        {place === 'settings' ? (
          <Settings {...shared} onSecond={setSecond}>
            {modules.map((m) => m.Settings && <m.Settings key={`${m.id}.${version}`} />)}
          </Settings>
        ) : open ? (
          <open.Page key={`${open.id}.${version}`} path={path} dated={dated} />
        ) : (
          <Home key={version} {...shared} modules={modules} />
        )}
      </Shell>
    </StyleRoot>
  );
}

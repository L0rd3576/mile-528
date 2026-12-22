import { useCallback, useEffect, useState } from 'react';
import { dataStatus, secondFolder, showWindow, type DataStatus, type SecondFolder } from '../core/data';
import { dropDrafts } from '../core/drafts';
import { APP_NAME } from '../core/name';
import { href, useAddress } from '../core/navigation';
import { loadSettings } from '../core/settings';
import { StyleRoot } from '../themes';
import { Guard, Shell } from '../ui';
import { Home } from './Home';
import { dated, modules } from './modules';
import { NotDrawn, PartNotDrawn } from './NotDrawn';
import { Settings, useLook } from './Settings';

/** As often as src-tauri/src/lib.rs makes backups. */
const REFRESH = 10 * 60 * 1000;

export function App() {
  const { style, effects } = useLook();
  const address = useAddress();
  const [place = '', ...path] = address;
  const screen = address.join('/');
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
    const timer = setInterval(load, REFRESH);
    return () => clearInterval(timer);
  }, [load]);
  // A day's latest backup is replaced all the time, so the list is read again when it is shown.
  useEffect(() => { if (place === 'settings') load(); }, [place, load]);
  const restored = async () => {
    // They belong to the data that was replaced.
    dropDrafts();
    // If this fails, the status says why.
    await loadSettings().catch(() => {});
    setVersion((v) => v + 1);
    load();
  };

  // The style is on the page by now, so the window opens in the right colors.
  useEffect(() => {
    showWindow(getComputedStyle(document.documentElement).getPropertyValue('--color-bg').trim()).catch(() => {});
  }, []);
  useEffect(() => { document.documentElement.scrollTop = 0; }, [screen]);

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
      <Shell name={APP_NAME} items={items}>
        <Guard at={`${screen}.${version}`} instead={(e) => <NotDrawn error={e} />}>
          {place === 'settings' ? (
            <Settings {...shared} onSecond={setSecond}>
              {modules.map((m) => m.Settings && (
                <Guard key={`${m.id}.${version}`} instead={(e) => <PartNotDrawn name={m.name} error={e} />}><m.Settings /></Guard>
              ))}
            </Settings>
          ) : open ? (
            <open.Page key={`${open.id}.${version}`} path={path} dated={dated} />
          ) : (
            <Home key={version} {...shared} modules={modules} />
          )}
        </Guard>
      </Shell>
    </StyleRoot>
  );
}

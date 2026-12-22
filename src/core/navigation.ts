// The address holds the open screen: #/ is home, #/settings, and #/module-id/anything-the-module-wants.
import { useSyncExternalStore } from 'react';

const read = () => location.hash;
const subscribe = (changed: () => void) => {
  window.addEventListener('hashchange', changed);
  return () => window.removeEventListener('hashchange', changed);
};

export const href = (...parts: string[]) => `#/${parts.map(encodeURIComponent).join('/')}`;
export const go = (...parts: string[]) => { location.hash = href(...parts); };

/** The parts of the current address. Empty at home. */
export const useAddress = () =>
  useSyncExternalStore(subscribe, read, read).split('/').slice(1).filter(Boolean).map(decodeURIComponent);

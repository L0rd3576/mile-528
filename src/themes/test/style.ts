import type { Style } from '../style';
import { Scene } from './Scene';
import { Today } from './Today';
import './charts.css';
import './components.css';
import { icons } from './icons';
import './motion.css';
import './tokens.css';

/** Not a real style. It uses every layer and is as unlike the others as possible, so anything that ignores styles stands out. */
export default {
  name: 'Test', scheme: 'dark', draft: true,
  Scene, icons, screens: { 'mcat-today': Today },
} satisfies Style;

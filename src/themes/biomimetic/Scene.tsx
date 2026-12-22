import { useState } from 'react';
import { HEIGHT, tissue, WIDTH } from './tissue';

/** Drifting specks in the open water, as [left %, top %]. */
const SPECKS = [[21, 12], [34, 71], [43, 26], [27, 47], [52, 8], [58, 55], [38, 90], [66, 34]];

/**
 * Tissue seen through a microscope. It grows in once, then a slow breath passes through it.
 * Each cell is its own element, so the graphics card can move it without redrawing.
 */
export function Scene({ moving }: { moving: boolean }) {
  const [grown, setGrown] = useState(!moving);
  // After a quiet screen the tissue is still there. It does not start over.
  if (!moving && !grown) setGrown(true);
  return (
    <div className={`bio-water ${grown ? '' : 'is-growing'}`}>
      {SPECKS.map(([left, top], i) => <i key={left} className="bio-speck" style={{ left: `${left}%`, top: `${top}%`, animationDelay: `${i * -3.7}s` }} />)}
      <div className="bio-tissue" style={{ width: WIDTH, height: HEIGHT }}>
        {tissue.map((c) => (
          <span key={c.id} className="bio-cell" style={{ left: c.x, top: c.y, scale: c.size, animationDelay: `${c.age * 2}s` }}>
            <span className={c.lit ? 'is-lit' : undefined} style={{ animationDelay: `${c.age * 9 - 24}s` }}>
              <svg viewBox="-120 -120 240 240">
                <path className="bio-membrane" d={c.outline} />
                <path className="bio-inner" d={c.outline} transform="scale(0.91)" />
                {c.organelles.map((o) => (
                  <g key={o.turn} className="bio-organelle" transform={`translate(${o.x} ${o.y}) rotate(${o.turn})`}>
                    <rect x="-13" y="-6" width="26" height="12" rx="6" />
                    <path d="M-9-3-6 3-3-3 0 3 3-3 6 3 9-3" />
                  </g>
                ))}
                <g transform={`translate(${c.nucleus.x} ${c.nucleus.y}) rotate(${c.turn}) scale(${c.nucleus.size})`}>
                  <ellipse className="bio-nucleus" rx="21" ry="17" />
                  <circle className="bio-nucleolus" cx="6" cy="-3" r="5" />
                </g>
              </svg>
            </span>
          </span>
        ))}
      </div>
      <div className="bio-veil" />
    </div>
  );
}

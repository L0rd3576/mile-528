// What the named features of related concepts say, for activities that compare or change them.
// A value may say more after a comma ("decreases, by the same factor as Km") or hold only under a condition
// ("increases if E is preferred, decreases if ES is preferred").
import type { Lesson } from './library';

const parts = (value: string) => value.split(/,\s+/).map((part) => part.split(/\s+if\s+/)).map(([head = '', condition]) => ({ head, sure: condition === undefined }));

/** How well a stated value fits a concept's own: 2 fits, 1 fits only under a condition, 0 does not. */
export function fit(own: string, stated: string): 0 | 1 | 2 {
  if (own === stated) return 2;
  const part = parts(own).find((p) => p.head === stated);
  return part ? (part.sure ? 2 : 1) : 0;
}

/** Every value of a feature that can be stated by itself, without a condition. */
export const statable = (concepts: Lesson[], feature: string) =>
  [...new Set(concepts.flatMap((c) => {
    const own = c.features?.[feature] ?? '';
    return parts(own).every((p) => p.sure) ? [own] : parts(own).map((p) => p.head);
  }))];

/** The one concept these values describe best, if there is exactly one. */
export function described<T extends { features: Record<string, string> }>(options: T[], stated: Record<string, string>): T | null {
  const score = (o: T) => Math.min(...Object.entries(stated).map(([f, value]) => fit(o.features[f] ?? '', value)));
  const top = Math.max(0, ...options.map(score));
  const best = options.filter((o) => score(o) === top);
  return top > 0 && best.length === 1 ? best[0]! : null;
}

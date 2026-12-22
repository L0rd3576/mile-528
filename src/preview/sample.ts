// Invented data for judging the look. The preview is not part of the installed app.
export const TODAY = '2026-12-21';

const at = (iso: string) => new Date(`${iso}T00:00:00Z`);
const format = (iso: string, options: Intl.DateTimeFormatOptions) => new Intl.DateTimeFormat('en-US', { timeZone: 'UTC', ...options }).format(at(iso));
export const day = (iso: string) => format(iso, { month: 'short', day: 'numeric' });
export const longDay = (iso: string) => format(iso, { weekday: 'long', month: 'long', day: 'numeric', year: 'numeric' });
export const daysBetween = (a: string, b: string) => Math.round((at(b).getTime() - at(a).getTime()) / 86_400_000);

export const exam = { date: '2027-04-17', target: 514 };
export const tests = [
  { label: 'Sep 26', value: 498 },
  { label: 'Oct 24', value: 503 },
  { label: 'Nov 21', value: 506 },
  { label: 'Dec 13', value: 509 },
];
export const sections = [
  { name: 'Chemistry and physics', score: 127, change: 1 },
  { name: 'CARS', score: 126, change: 0 },
  { name: 'Biology and biochemistry', score: 129, change: 2 },
  { name: 'Psychology and sociology', score: 127, change: 0 },
];

export type Confidence = 'confident' | 'unsure' | 'guessing';
export const confidenceOptions: { value: Confidence; label: string }[] = [
  { value: 'guessing', label: 'Guessing' },
  { value: 'unsure', label: 'Unsure' },
  { value: 'confident', label: 'Confident' },
];
export const calibration = [
  { label: 'Confident', right: 172, total: 212 },
  { label: 'Unsure', right: 85, total: 146 },
  { label: 'Guessing', right: 20, total: 64 },
];

export const tasks = [
  { id: 'redo', title: 'Redo a question on enzyme inhibition', why: 'You were confident and wrong on Dec 14.', minutes: 10, opens: true },
  { id: 'read', title: 'Review amino acid charge and pH', why: 'Missed three times this month, more than any other topic.', minutes: 25 },
  { id: 'set', title: 'Do 20 optics questions in UWorld', why: 'Last practiced Nov 28. Log what you miss here.', minutes: 40 },
  { id: 'cars', title: 'Read one CARS passage', why: 'Daily in your plan.', minutes: 10 },
];

export type Miss = { id: string; date: string; topic: string; source: string; confidence: Confidence; lesson: string };
export const misses: Miss[] = [
  { id: 'm1', date: '2026-12-19', topic: 'Amino acid charge and pH', source: 'UWorld', confidence: 'confident', lesson: 'Mixed up pKa and pI.' },
  { id: 'm2', date: '2026-12-18', topic: 'Fluid flow and pipe radius', source: 'UWorld', confidence: 'unsure', lesson: 'Area depends on radius squared.' },
  { id: 'm3', date: '2026-12-16', topic: 'Amino acid charge and pH', source: 'AAMC', confidence: 'confident', lesson: 'Assumed every residue is neutral at pH 7.' },
  { id: 'm4', date: '2026-12-14', topic: 'Enzyme inhibition', source: 'Khan Academy', confidence: 'confident', lesson: 'Said a competitive inhibitor lowers Vmax.' },
  { id: 'm5', date: '2026-12-12', topic: 'Operant conditioning', source: 'UWorld', confidence: 'guessing', lesson: 'Negative reinforcement is not punishment.' },
  { id: 'm6', date: '2026-12-09', topic: 'CARS: author’s tone', source: 'AAMC', confidence: 'unsure', lesson: 'Picked a claim stronger than the passage makes.' },
  { id: 'm7', date: '2026-12-04', topic: 'Amino acid charge and pH', source: 'UWorld', confidence: 'unsure', lesson: 'Forgot to count the side chain.' },
];

// Written for this app.
export const question = {
  topic: 'Enzyme inhibition',
  passage: [
    'A student measures the initial velocity of an enzyme over a range of substrate concentrations, first alone and then with a fixed amount of compound X. Both data sets fit the Michaelis-Menten equation. The amount of enzyme is the same in every trial.',
    'When X is removed by dialysis, the enzyme returns to its original activity.',
  ],
  table: [
    { condition: 'Enzyme alone', km: '2.0', vmax: '80' },
    { condition: 'Enzyme with X', km: '6.0', vmax: '80' },
  ],
  stem: 'With X still present, which change would bring the velocity closest to 80 µmol/min?',
  answers: [
    { value: 'a', label: 'Raising the substrate concentration to 200 mM' },
    { value: 'b', label: 'Lowering the substrate concentration to 1 mM' },
    { value: 'c', label: 'Holding the substrate concentration at 6 mM' },
    { value: 'd', label: 'None, because X lowers the maximum velocity' },
  ],
  correct: 'a',
  why: 'X raises Km and leaves Vmax alone, so it competes with the substrate for the active site. Enough substrate outcompetes it: at 200 mM the velocity is 80 × 200 / (6 + 200), about 78 µmol/min. At 6 mM, which equals the new Km, it is only half of Vmax.',
};

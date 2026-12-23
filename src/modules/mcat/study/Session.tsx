import { useEffect, useMemo, useRef, useState } from 'react';
import { go, href } from '../../../core/navigation';
import { useQuiet } from '../../../themes/style';
import { Bars, Button, Message, Page, Section, Segments, Stats } from '../../../ui';
import { Text } from '../Blocks';
import { findConcept, type StudyTopic } from '../library';
import { CONFIDENCE, type Activities, type AnyActivity, type Confidence, type Stage } from './activity';
import { itemsOf, type Candidate } from './items';
import { useKeys } from './keys';
import rules from './review.json';
import { outcomeOf, pick, unfinished, whenBack, type Outcome, type Past, type Review } from './review';
import type { Answer } from './store';

/** One answered stage, as the screens after it need it. */
type Answered = { item: string; concepts: string[]; correct: boolean; confidence: Confidence };

type StageProps = {
  activity: AnyActivity;
  stage: Stage<unknown>;
  seed: string;
  /** Where the user is, such as "Item 2 of 10". */
  place: string;
  /** Resolves once the answer is saved. */
  save: (answer: { answer: string; correct: boolean; confidence: Confidence }) => Promise<void>;
  next: () => void;
  stop: () => void;
  /** For the style workbench: opens it already answered. */
  sample?: { given: unknown; confidence: Confidence; correct: boolean | null };
};

/** One question: an answer and how sure the user is, then the result. Nothing moves while it is open. */
export function StageView({ activity: a, stage, seed, place, save, next, stop, sample }: StageProps) {
  useQuiet();
  const [given, setGiven] = useState<unknown>(() => sample?.given ?? a.first?.(stage.data) ?? null);
  const [confidence, setConfidence] = useState<Confidence | null>(sample?.confidence ?? null);
  // For activities the user rates: the answer is visible, and the rating is still to come.
  const [open, setOpen] = useState(!!sample);
  const [correct, setCorrect] = useState<boolean | null>(sample?.correct ?? null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const result = useRef<HTMLDivElement>(null);
  const selfRated = !a.check;
  /** Filled in from the start, so there are fields to change and no letters to pick. */
  const fields = !!a.first?.(stage.data);
  const ready = confidence !== null && (selfRated || given !== null);
  const answered = selfRated ? open : correct !== null;

  useEffect(() => { document.documentElement.scrollTop = 0; }, []);
  useEffect(() => {
    if (!answered) return;
    // Not on a rating: pressing Enter once too often must not count as having known it.
    (selfRated ? result.current : result.current?.querySelector('button'))?.focus({ preventScroll: true });
    result.current?.scrollIntoView?.({ block: 'nearest' });
  }, [answered, selfRated]);

  const finish = async (right: boolean) => {
    if (busy || !confidence) return;
    setBusy(true);
    try {
      await save({ answer: given === null ? '' : a.say?.(stage.data, given) ?? '', correct: right, confidence });
      setError('');
      if (selfRated) next();
      else setCorrect(right);
    } catch (e) {
      setError(String(e));
    }
    setBusy(false);
  };
  const submit = () => {
    if (!ready || answered) return;
    if (a.check) void finish(a.check(stage.data, given));
    else setOpen(true);
  };
  useKeys((key, e) => {
    if (answered) {
      if (selfRated && /^[yn]$/i.test(key)) void finish(key.toLowerCase() === 'y');
      return;
    }
    const level = CONFIDENCE[Number(key) - 1];
    if (level) setConfidence(level.value);
    if (key === 'Enter' && !(e.target as Element | null)?.closest?.('button, a, summary')) {
      e.preventDefault();
      submit();
    }
  });

  return (
    <Page title={a.name} summary={place} action={<Button kind="text" onClick={stop}>Stop here</Button>}>
      <a.Ask data={stage.data} given={given} give={(g) => { if (!answered) setGiven(() => g); }} correct={correct} seed={seed} />
      <div className="ui-ask">
        <Segments label="How sure are you?" options={[...CONFIDENCE]} value={confidence} onChange={setConfidence} disabled={answered} />
        {!answered && (
          <div className="ui-form-actions">
            <Button kind="primary" disabled={!ready || busy} onClick={submit}>{selfRated ? 'Show the answer' : 'Check'}</Button>
            <span className="ui-muted ui-small">
              {selfRated ? 'Keys: 1 to 3 for how sure you are, Enter to look.'
                : fields ? 'Keys: Tab and arrows to change the details. After them, 1 to 3 for how sure you are, Enter to check.'
                  : 'Keys: the letter of an answer, 1 to 3 for how sure you are, Enter to check.'}
            </span>
          </div>
        )}
      </div>
      {error && <Message tone="bad" title="This answer was not saved">{error} Your answer is still here. Try again.</Message>}
      {answered && (
        <div ref={result} tabIndex={-1}>
          <a.After data={stage.data} given={given} correct={correct} />
          <div className="ui-form-actions ui-after">
            {selfRated ? (
              <>
                <span className="ui-title">Did you have it?</span>
                <Button aria-disabled={busy} onClick={() => void finish(true)}>Yes, I had it</Button>
                <Button aria-disabled={busy} onClick={() => void finish(false)}>No, I missed it</Button>
                <span className="ui-muted ui-small">Keys: Y or N.</span>
              </>
            ) : <Button kind="primary" onClick={next}>Next</Button>}
          </div>
        </div>
      )}
    </Page>
  );
}

const PRAISE: Record<Outcome, { title: string; text: string }> = {
  known: { title: 'You knew this', text: 'Right, and you were sure of it.' },
  shaky: { title: 'Right, with some doubt', text: 'One more look soon should settle it.' },
  lucky: { title: 'Right, but a guess', text: 'It comes back early in another form, to see whether it holds.' },
  missed: { title: 'Not there yet', text: 'It comes back soon.' },
  misconception: { title: 'A useful one to catch', text: 'You were sure, and it was wrong. Mistakes like this cost the most on the exam, so it comes back first.' },
};
const RANK: Outcome[] = ['misconception', 'missed', 'lucky', 'shaky', 'known'];
const worst = (answers: Answered[]) => RANK.find((o) => answers.some((a) => outcomeOf(a.correct, a.confidence) === o)) ?? 'known';

function Returning({ concepts, reviews, now, read }: { concepts: string[]; reviews: Map<string, Review>; now: Date; read?: Set<string> }) {
  return (
    <ul className="ui-rows">
      {concepts.map((id) => {
        const [c, r] = [findConcept(id), reviews.get(id)];
        return c && r && (
          <li key={id}>
            <span className="ui-title"><Text>{c.title}</Text></span>
            {read?.has(id) && <a className="ui-link" href={href('mcat', c.topic, id)}>Read it again</a>}
            <span className="ui-muted">Comes back {whenBack(r.due_at, now)}</span>
          </li>
        );
      })}
    </ul>
  );
}

type RestProps = { answers: Answered[]; reviews: Map<string, Review>; now: Date };
const conceptsOf = (answers: Answered[]) => [...new Set(answers.flatMap((a) => a.concepts))];

/** Between two items: how it went, and when it comes back. The scene may move again here. */
export function Between({ answers, reviews, now, done, next, stop }: RestProps & { done: number; next: () => void; stop: () => void }) {
  const result = worst(answers);
  const right = answers.filter((a) => a.correct).length;
  const size = rules.itemsPerSession;
  return (
    <Page title={PRAISE[result].title} summary={PRAISE[result].text}>
      <Section title={answers.length > 1 ? `${right} of ${answers.length} steps right` : 'What it was about'}>
        <Returning concepts={conceptsOf(answers)} reviews={reviews} now={now} />
      </Section>
      <Section title="This session"><Bars max={size} track items={[{ label: 'Items done', value: done, text: `${done} of up to ${size}` }]} /></Section>
      <div className="ui-form-actions">
        <Button kind="primary" autoFocus onClick={next}>Next item</Button>
        <Button kind="text" onClick={stop}>Stop here</Button>
      </div>
    </Page>
  );
}

/** The end of a session, or what it says when there is nothing to do. */
export function End({ answers, reviews, now, done, more, back }: RestProps & { done: number; more: (() => void) | null; back: () => void }) {
  const wrong = new Set(answers.filter((a) => !a.correct).flatMap((a) => a.concepts));
  const next = [...reviews.values()].sort((a, b) => (a.due_at < b.due_at ? -1 : 1))[0];
  return (
    <Page
      title={done ? 'Session finished' : 'Nothing to review right now'}
      summary={done ? undefined : next ? `The next concept comes back ${whenBack(next.due_at, now)}.` : 'There is nothing to practice here yet.'}
    >
      {done > 0 && (
        <>
          <Stats
            items={[
              { label: done === 1 ? 'item' : 'items', value: done },
              { label: 'answers right', value: `${answers.filter((a) => a.correct).length} of ${answers.length}` },
              { label: 'right and sure', value: answers.filter((a) => a.correct && a.confidence === 'confident').length },
            ]}
          />
          <Section title="When it comes back"><Returning concepts={conceptsOf(answers)} reviews={reviews} now={now} read={wrong} /></Section>
        </>
      )}
      <div className="ui-form-actions">
        <Button kind="primary" autoFocus onClick={back}>Done</Button>
        {more && <Button onClick={more}>{done ? 'Keep going' : 'Practice anyway'}</Button>}
        <Button kind="text" onClick={() => go('mcat', 'history')}>Past answers</Button>
      </div>
    </Page>
  );
}

export type Start = { reviews: Map<string, Review>; past: Map<string, Past> };
type Props = {
  topics: StudyTopic[];
  activities: Activities;
  start: Start;
  save: (answer: Answer, reviews: Map<string, Review>, now: Date) => Promise<Review[]>;
  leave: () => void;
};
/** An open item: which one, which time through it, and the stage. */
type Turn = { candidate: Candidate; run: string; at: number };

export function Session({ topics, activities, start, save, leave }: Props) {
  const items = useMemo(() => topics.flatMap((t) => itemsOf(t, activities).items), [topics, activities]);
  const turnOf = (candidate: Candidate | null): Turn | null => candidate && { candidate, run: crypto.randomUUID(), at: 0 };
  const [turn, setTurn] = useState<Turn | null>(() => {
    // An item left in the middle goes on at its next stage.
    const open = unfinished(items, start.past);
    const p = open && start.past.get(open.key);
    return p ? { candidate: open, run: p.run, at: p.stage_no } : turnOf(pick(items, { ...start, done: [], now: new Date() }));
  });
  const [resting, setResting] = useState(false);
  const [now, setNow] = useState(() => new Date());
  const [reviews, setReviews] = useState(start.reviews);
  const [past, setPast] = useState(start.past);
  const [done, setDone] = useState<string[]>([]);
  const [answers, setAnswers] = useState<Answered[]>([]);
  /** Items finished before "Keep going". */
  const [before, setBefore] = useState(0);

  const begin = (candidate: Candidate | null) => { setTurn(turnOf(candidate)); setResting(false); setNow(new Date()); };
  if (!turn) {
    const more = pick(items, { reviews, past, done, now }, true);
    return <End answers={answers} reviews={reviews} now={now} done={done.length} back={leave} more={more && (() => { setBefore(done.length); begin(more); })} />;
  }

  const { candidate, run, at } = turn;
  const count = done.length - before;
  if (resting) {
    const last = answers.filter((a) => a.item === run);
    const next = () => begin(count >= rules.itemsPerSession ? null : pick(items, { reviews, past, done, now: new Date() }));
    return <Between answers={last} reviews={reviews} now={now} done={count} next={next} stop={() => begin(null)} />;
  }

  const stage = candidate.item.stages[at]!;
  const stages = candidate.item.stages.length;
  return (
    <StageView
      key={`${run} ${at}`} activity={activities[candidate.activity]!} stage={stage} seed={run}
      place={`Item ${count + 1}${stages > 1 ? `, step ${at + 1} of ${stages}` : ''}`}
      save={async (a) => {
        const changed = await save({ candidate, at, run, selfRated: !activities[candidate.activity]!.check, ...a }, reviews, new Date());
        setReviews((all) => new Map([...all, ...changed.map((r) => [r.id, r] as const)]));
        setPast((all) => new Map(all).set(candidate.key, { item: candidate.key, run, stage_no: at + 1, stages, id: `~${String(all.size + answers.length).padStart(9, '0')}` }));
        setAnswers((all) => [...all, { item: run, concepts: stage.concepts, correct: a.correct, confidence: a.confidence }]);
      }}
      next={() => {
        if (at + 1 < stages) return setTurn({ ...turn, at: at + 1 });
        setDone((all) => [...all, candidate.key]);
        setNow(new Date());
        setResting(true);
      }}
      stop={() => (answers.length ? begin(null) : leave())}
    />
  );
}

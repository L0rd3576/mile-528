import { useState, type ReactNode } from 'react';
import { showDate } from '../../core/dates';
import { go } from '../../core/navigation';
import { Button, Message, Section, Table } from '../../ui';
import { localDay, type Answer, type Experience, type Log } from './log';
import { placeOf, questionsFor, TOPICS, type Depth } from './questions';
import { RowActions } from './RowActions';
import type { Actions } from './store';

/** `focusOn` is the answer whose form just closed, which gets the keyboard back. */
type ListProps = { answers: Answer[]; focusOn?: string; onEdit?: (answer: Answer) => void; onDelete?: (answer: Answer) => void };

/** Answers by topic, each on its own with its question and date. They are never joined into a text (6.1). */
export function AnswerList({ answers, focusOn, onEdit, onDelete }: ListProps) {
  return TOPICS.map(({ value, label }) => {
    const rows = answers.filter((a) => a.topic === value);
    return rows.length > 0 && (
      <Table
        key={value} label={label} stack={false} rows={rows} rowKey={(a) => a.id}
        columns={[{
          head: label,
          cell: (a) => (
            <>
              <div className="ui-muted ui-small">{a.question}</div>
              <div className="ui-text">{a.answer}</div>
              <div className="ui-row-actions">
                <span className="ui-muted ui-small">{showDate(localDay(a.created_at))}</span>
                {onEdit && onDelete && <RowActions key={String(focusOn === a.id)} autoFocus={focusOn === a.id} name={`the answer to "${a.question}" from ${showDate(localDay(a.created_at))}`} onEdit={() => onEdit(a)} onDelete={() => onDelete(a)} />}
              </div>
            </>
          ),
        }]}
      />
    );
  });
}

type Props = Required<Pick<ListProps, 'onEdit' | 'onDelete'>> & { focusOn?: string; log: Log; experience: Experience; actions: Actions; form: ReactNode };

/** The brainstorm on an experience's own screen: start or continue one, and everything answered so far. */
export function Answers({ log, experience: e, actions, form, focusOn, onEdit, onDelete }: Props) {
  const [error, setError] = useState('');
  const answers = log.answers.filter((a) => a.experience_id === e.id);
  const last = log.sessions.filter((s) => s.experience_id === e.id).at(-1);
  const unfinished = last && !last.done ? last : undefined;

  const start = (depth: Depth) => async () => {
    try {
      go('experiences', e.id, 'brainstorm', await actions.save('sessions', { experience_id: e.id, depth, question_id: questionsFor(e.type, depth)[0]!.id }));
    } catch (reason) {
      setError(String(reason));
    }
  };
  const left = unfinished && questionsFor(e.type, unfinished.depth);

  return (
    <Section title="Brainstorm">
      {error && <Message tone="bad" title="The questions could not be opened">{error} Try again.</Message>}
      {e.status === 'planned' ? (
        <p className="ui-muted">Once this has started and its status is Current, short questions here help you write down what you remember.</p>
      ) : (
        <>
          <p className="ui-section-note">
            {answers.length ? 'Answer the questions again whenever there is something new. Earlier answers stay.' : 'Short questions, one at a time, to catch what you remember. A sentence is enough, and you can skip any.'}
          </p>
          <div className="ui-form-actions">
            {unfinished && left && (
              <Button onClick={() => go('experiences', e.id, 'brainstorm', unfinished.id)}>
                Continue at question {placeOf(unfinished, left, log.answers) + 1} of {left.length}
              </Button>
            )}
            {(['quick', 'deep'] as const).map((depth) => (
              <Button key={depth} kind={unfinished ? 'text' : 'normal'} onClick={start(depth)}>
                {unfinished ? `Start a new ${depth} one` : `${depth === 'quick' ? 'Quick' : 'Deep'}: ${questionsFor(e.type, depth).length} questions`}
              </Button>
            ))}
          </div>
        </>
      )}
      {form}
      <AnswerList answers={answers} focusOn={focusOn} onEdit={onEdit} onDelete={onDelete} />
    </Section>
  );
}

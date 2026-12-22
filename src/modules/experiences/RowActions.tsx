import { Button } from '../../ui';

/** Edit and delete for one row. `name` tells screen readers which one. */
export function RowActions({ name, autoFocus, onEdit, onDelete }: { name: string; autoFocus?: boolean; onEdit: () => void; onDelete: () => void }) {
  return (
    <div className="ui-row-actions">
      <Button kind="text" autoFocus={autoFocus} aria-label={`Edit ${name}`} onClick={onEdit}>Edit</Button>
      <Button kind="text" aria-label={`Delete ${name}`} onClick={onDelete}>Delete</Button>
    </div>
  );
}

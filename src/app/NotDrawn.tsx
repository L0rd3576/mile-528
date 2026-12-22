import { go } from '../core/navigation';
import { Button, Message, Page } from '../ui';

/** In place of a screen that cannot be drawn. Nothing on it depends on the user's entries. */
export const NotDrawn = ({ error }: { error: string }) => (
  <Page title="This screen cannot be shown">
    <Message tone="bad" title="Something on it could not be drawn" action={<Button onClick={() => go('settings')}>Open settings</Button>}>
      {error}. Nothing was deleted, and the other screens still work. If this started after a change, you can restore an earlier backup in Settings.
    </Message>
  </Page>
);

/** In place of one part of a screen. */
export const PartNotDrawn = ({ name, error }: { name: string; error: string }) => (
  <Message tone="bad" title={`${name} cannot be shown here`}>{error}. Nothing was deleted. You can restore an earlier backup in Settings.</Message>
);

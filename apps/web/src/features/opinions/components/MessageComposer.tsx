import { useLayoutEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react';
import { ArrowUp, Check, Keyboard, Smile, X } from 'lucide-react';
import { OPINION_MAX_LENGTH, type Opinion } from '@bookquest/shared';
import { Button } from '@/components/ui/Button';
import { Avatar } from '@/features/profile/components/Avatar';
import { errorMessage } from '@/lib/api/errorMessage';
import { useAuth } from '@/lib/auth/useAuth';
import { haptic } from '@/lib/telegram';
import { useT } from '@/i18n';
import { useCreateOpinion, useEditOpinion } from '../api/useOpinions';
import { useDraft } from '../hooks/useDraft';
import { EmojiPanel } from './EmojiPanel';

// The counter only matters once the limit is in sight.
const COUNTER_FROM = OPINION_MAX_LENGTH - 100;

const hasMouse = () => window.matchMedia('(pointer: fine)').matches;

interface MessageComposerProps {
  /** The message being rewritten, if any. */
  editing: Opinion | null;
  onEditEnd: () => void;
}

export function MessageComposer({ editing, onEditEnd }: MessageComposerProps) {
  const { opinions: t, common } = useT();
  const { user } = useAuth();
  const { body, setBody, input, replace, insert, backspace, trackCaret } = useDraft();
  const [emojiOpen, setEmojiOpen] = useState(false);
  const create = useCreateOpinion();
  const edit = useEditOpinion();
  const { isPending, error } = editing ? edit : create;
  // What was being typed before an edit began, given back after it.
  const parked = useRef('');

  // Layout effect: iOS only opens the keyboard for a focus inside the tap itself.
  useLayoutEffect(() => {
    if (!editing) return;
    edit.reset();
    parked.current = body;
    replace(editing.body);
    input.current?.focus();
    return () => replace(parked.current);
    // Only starting or ending an edit swaps the text.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editing?.id]);

  if (!user) {
    return (
      <Button to="/me" className="w-full">
        {t.signIn}
      </Button>
    );
  }

  const canSend = body.trim().length > 0 && !isPending;

  const send = () => {
    if (!canSend) return;
    haptic('action');
    if (editing) {
      edit.mutate({ id: editing.id, body }, { onSuccess: onEditEnd });
      return;
    }
    replace('');
    // Give a failed message back, unless the next one is already being typed.
    create.mutate({ body }, { onError: () => setBody((next) => next || body) });
  };

  const toggleEmoji = () => {
    setEmojiOpen(!emojiOpen);
    if (emojiOpen) input.current?.focus();
    // On a phone the panel takes the keyboard's place.
    else if (!hasMouse()) input.current?.blur();
  };

  const onSubmit = (event: FormEvent) => {
    event.preventDefault();
    send();
  };

  // Enter sends with a real keyboard; on a phone it stays a new line.
  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.shiftKey || event.nativeEvent.isComposing) return;
    if (!hasMouse()) return;
    event.preventDefault();
    send();
  };

  return (
    <form onSubmit={onSubmit}>
      <p role="status" className="m-0 px-3 pb-1.5 text-sm text-error empty:hidden">
        {error && errorMessage(error)}
      </p>
      {editing && (
        <div className="chat__editing">
          <div className="min-w-0 flex-1">
            <p className="m-0 font-semibold text-amber">{t.editing}</p>
            <p className="m-0 truncate text-taupe">{editing.body}</p>
          </div>
          <button type="button" aria-label={common.cancel} onClick={onEditEnd} className="grid size-11 place-items-center text-taupe">
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
      )}
      <div className="flex items-end gap-2">
        <div className="chat__field">
          <Avatar name={user.participant?.fullName ?? user.firstName} avatar={user.avatar} className="mb-2 w-7" />
          <textarea
            ref={input}
            rows={1}
            value={body}
            maxLength={OPINION_MAX_LENGTH}
            placeholder={t.placeholder}
            aria-label={t.placeholder}
            onChange={(event) => replace(event.target.value, event.target.selectionEnd)}
            onSelect={trackCaret}
            onFocus={() => !hasMouse() && setEmojiOpen(false)}
            onKeyDown={onKeyDown}
          />
          {body.length >= COUNTER_FROM && (
            <span className="mb-3 text-xs tabular-nums text-taupe">{OPINION_MAX_LENGTH - body.length}</span>
          )}
          <button
            type="button"
            className="chat__emoji"
            aria-label={emojiOpen ? t.keyboard : t.emoji}
            aria-expanded={emojiOpen}
            onClick={toggleEmoji}
          >
            {emojiOpen ? <Keyboard aria-hidden="true" className="size-6" /> : <Smile aria-hidden="true" className="size-6" />}
          </button>
        </div>
        <button
          type="submit"
          aria-label={editing ? common.save : t.send}
          disabled={!canSend}
          className="chat__send"
        >
          {editing ? <Check aria-hidden="true" className="size-6" /> : <ArrowUp aria-hidden="true" className="size-6" />}
        </button>
      </div>
      {emojiOpen && <EmojiPanel onPick={insert} onBackspace={backspace} />}
    </form>
  );
}

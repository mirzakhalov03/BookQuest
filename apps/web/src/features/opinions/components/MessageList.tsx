import { Fragment } from 'react';
import type { Opinion } from '@bookquest/shared';
import { formatShortDate } from '@/lib/format';
import { MessageBubble } from './MessageBubble';

const dayOf = (message: Opinion) => new Date(message.createdAt).toDateString();

/** Same author, same day: one run of bubbles, with the name on the first and the mascot on the last. */
const continues = (a: Opinion | undefined, b: Opinion | undefined) =>
  a !== undefined &&
  b !== undefined &&
  // Anonymous neighbours may be different people.
  (a.isMine || a.authorName !== null) &&
  a.authorName === b.authorName &&
  a.authorAvatar === b.authorAvatar &&
  a.isMine === b.isMine &&
  dayOf(a) === dayOf(b);

interface MessageListProps {
  /** Oldest to newest. */
  messages: Opinion[];
  onEdit: (message: Opinion) => void;
  onDelete: (id: string) => void;
}

export function MessageList({ messages, onEdit, onDelete }: MessageListProps) {
  return (
    <ol className="chat__list" role="log">
      {messages.map((message, index) => {
        const previous = messages[index - 1];
        return (
          <Fragment key={message.id}>
            {(!previous || dayOf(previous) !== dayOf(message)) && (
              <li className="chat__day">{formatShortDate(message.createdAt)}</li>
            )}
            <MessageBubble
              message={message}
              startsRun={!continues(previous, message)}
              endsRun={!continues(message, messages[index + 1])}
              onEdit={() => onEdit(message)}
              onDelete={() => onDelete(message.id)}
            />
          </Fragment>
        );
      })}
    </ol>
  );
}

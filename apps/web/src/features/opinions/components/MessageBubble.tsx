import { Pencil, Trash2 } from 'lucide-react';
import type { Opinion } from '@bookquest/shared';
import { Avatar } from '@/features/profile/components/Avatar';
import { formatLongDate, formatTime } from '@/lib/format';
import { useT } from '@/i18n';

const NAME_COLORS = ['#f0a03c', '#8fdc9a', '#7fc4e8', '#e79ac0', '#b9a5f2', '#e3c77e'];

/** The same person always gets the same colour. */
function colorOf(name: string): string {
  const sum = [...name].reduce((total, char) => total + char.charCodeAt(0), 0);
  return NAME_COLORS[sum % NAME_COLORS.length]!;
}

interface MessageBubbleProps {
  message: Opinion;
  startsRun: boolean;
  endsRun: boolean;
  onEdit: () => void;
  onDelete: () => void;
}

export function MessageBubble({ message, startsRun, endsRun, onEdit, onDelete }: MessageBubbleProps) {
  const t = useT().opinions;
  const { isMine, authorName } = message;
  const stamp = message.editedAt ? `${t.edited} ${formatTime(message.createdAt)}` : formatTime(message.createdAt);

  return (
    <li data-message={message.id} className={`msg ${isMine ? 'msg--mine' : ''} ${startsRun ? 'msg--first' : ''} ${endsRun ? 'msg--last' : ''}`}>
      {!isMine && authorName !== null && (
        <span className="msg__avatar">
          {endsRun && <Avatar name={authorName} avatar={message.authorAvatar} className="w-full" />}
        </span>
      )}
      <div className="msg__bubble">
        {startsRun && !isMine && authorName !== null ? (
          <p className="msg__name" style={{ color: colorOf(authorName) }}>
            {authorName}
          </p>
        ) : (
          <span className="sr-only">{isMine ? t.you : (authorName ?? t.anonymous)}</span>
        )}
        <p className="msg__body">
          {message.body}
          {/* An invisible copy keeps the last line clear of the time in the corner. */}
          <span className="msg__gap" aria-hidden="true">
            {stamp}
          </span>
        </p>
        <time className="msg__time" dateTime={message.createdAt} title={formatLongDate(message.createdAt)}>
          {stamp}
        </time>
      </div>
      {isMine && (
        <button type="button" onClick={onEdit} aria-label={t.edit} className="msg__action">
          <Pencil aria-hidden="true" className="size-4" />
        </button>
      )}
      {message.canDelete && (
        <button type="button" onClick={onDelete} aria-label={t.delete} className="msg__action">
          <Trash2 aria-hidden="true" className="size-4" />
        </button>
      )}
    </li>
  );
}

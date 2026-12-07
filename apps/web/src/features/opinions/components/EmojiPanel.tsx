import { Delete } from 'lucide-react';
import { useT } from '@/i18n';
import { EMOJI_GROUPS } from '../emojis';

interface EmojiPanelProps {
  onPick: (emoji: string) => void;
  onBackspace: () => void;
}

/** Takes the keyboard's place under the input. */
export function EmojiPanel({ onPick, onBackspace }: EmojiPanelProps) {
  const t = useT().opinions;
  return (
    <div className="emoji">
      <div className="emoji__scroll">
        {EMOJI_GROUPS.map(({ id, emojis }) => (
          <section key={id} aria-label={t.emojiGroups[id]}>
            <p className="emoji__label" aria-hidden="true">
              {t.emojiGroups[id]}
            </p>
            <div className="emoji__grid">
              {emojis.map((emoji) => (
                <button key={emoji} type="button" onClick={() => onPick(emoji)}>
                  {emoji}
                </button>
              ))}
            </div>
          </section>
        ))}
      </div>
      <button type="button" className="emoji__backspace" aria-label={t.backspace} onClick={onBackspace}>
        <Delete aria-hidden="true" className="size-5" />
      </button>
    </div>
  );
}

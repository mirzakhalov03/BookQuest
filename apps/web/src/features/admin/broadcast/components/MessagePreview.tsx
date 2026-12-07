import {
  BROADCAST_BUTTON_LABELS,
  RATING_SCORES,
  ratingLabel,
  type BroadcastButton,
  type FormattedText as Formatted
} from '@bookquest/shared';
import { FormattedText } from '@/components/FormattedText';
import { useT } from '@/i18n';

interface MessagePreviewProps {
  message: Formatted;
  photoUrl?: string | null;
  captionAbove?: boolean;
  buttons?: BroadcastButton[];
}

const labelsOf = (button: BroadcastButton) =>
  button === 'rating' ? RATING_SCORES.map(ratingLabel) : [BROADCAST_BUTTON_LABELS[button]];

/** Telegram's own dark-theme bubble colours, on purpose: this previews how the DM will look there, not in BookQuest. */
export function MessagePreview({ message, photoUrl, captionAbove = false, buttons = [] }: MessagePreviewProps) {
  const t = useT();
  const caption = (
    <div className="px-3 py-2">
      {/* Telegram drops the sender name over a photo in a private chat. */}
      {!photoUrl && <p className="m-0 text-sm font-semibold text-[#6ab3f3]">BookQuest</p>}
      <FormattedText text={message.text} entities={message.entities} className="text-[0.95rem] leading-snug" />
    </div>
  );

  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="type-label">{t.admin.broadcast.inTelegram}</figcaption>
      <div className="flex w-full max-w-[22rem] flex-col gap-1 self-start">
        <div className="flex flex-col overflow-hidden rounded-2xl rounded-bl-md bg-[#182533] text-[#f5f5f5]">
          {photoUrl && captionAbove && caption}
          {photoUrl && <img src={photoUrl} alt="" className="block max-h-80 w-full object-cover" />}
          {(!photoUrl || !captionAbove) && caption}
        </div>
        {/* Inline keyboard, as the API sends it: one full-width button per row, the stars sharing theirs. */}
        {buttons.map((button) => (
          <div key={button} className="flex gap-1">
            {labelsOf(button).map((label) => (
              <span
                key={label}
                className="flex-1 whitespace-nowrap rounded-lg bg-[#182533]/80 px-1 py-2 text-center text-sm font-medium text-[#f5f5f5]"
              >
                {label}
              </span>
            ))}
          </div>
        ))}
      </div>
    </figure>
  );
}

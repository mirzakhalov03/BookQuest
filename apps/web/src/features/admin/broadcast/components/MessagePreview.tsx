import { BROADCAST_BUTTON_LABELS, type BroadcastButton } from '@bookquest/shared';
import { useT } from '@/i18n';

interface MessagePreviewProps {
  message: string;
  buttons?: BroadcastButton[];
}

/** Telegram's own dark-theme bubble colours, on purpose: this previews how the DM will look there, not in BookQuest. */
export function MessagePreview({ message, buttons = [] }: MessagePreviewProps) {
  const t = useT();
  return (
    <figure className="m-0 flex flex-col gap-2">
      <figcaption className="type-label">{t.admin.broadcast.inTelegram}</figcaption>
      <div className="flex w-full max-w-[22rem] flex-col gap-1 self-start">
        <div className="rounded-2xl rounded-bl-md bg-[#182533] px-3 py-2 text-[#f5f5f5]">
          <p className="m-0 text-sm font-semibold text-[#6ab3f3]">BookQuest</p>
          <p className="m-0 whitespace-pre-wrap break-words text-[0.95rem] leading-snug">{message}</p>
        </div>
        {/* Inline keyboard: one full-width button per row, as the API sends it. */}
        {buttons.map((button) => (
          <div
            key={button}
            className="rounded-lg bg-[#182533]/80 px-3 py-2 text-center text-sm font-medium text-[#f5f5f5]"
          >
            {BROADCAST_BUTTON_LABELS[button]}
          </div>
        ))}
      </div>
    </figure>
  );
}

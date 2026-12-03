import { TelegramIcon } from '@/components/ui/TelegramIcon';
import { openTelegramLink, telegramProfileHref } from '@/lib/telegram';

interface TelegramProfileLinkProps {
  id: string;
  username?: string | null;
  label: string;
}

/** Icon-only jump to someone's Telegram profile, sized to sit beside CopyButton. */
export function TelegramProfileLink({ id, username, label }: TelegramProfileLinkProps) {
  const href = telegramProfileHref(id, username);
  return (
    <a
      href={href}
      target="_blank"
      rel="noreferrer"
      aria-label={label}
      title={label}
      onClick={(event) => {
        // The Mini App bridge only takes t.me links; tg:// goes through the plain anchor.
        if (username && openTelegramLink(href)) event.preventDefault();
      }}
      className="grid h-9 w-9 shrink-0 place-items-center text-taupe hover:text-paper"
    >
      <TelegramIcon aria-hidden className="h-4 w-4" />
    </a>
  );
}

import { MessageCircle } from 'lucide-react';
import { Button } from '@/components/ui/Button';
import { useT } from '@/i18n';

/** Invites the reader to the opinions wall, from Results and the end of the quiz analysis. */
export function OpinionsLink({ variant }: { variant?: 'primary' | 'outline' }) {
  const t = useT().opinions;
  return (
    <Button to="/feedback" variant={variant} className="grow gap-2.5 px-3 leading-tight">
      <MessageCircle aria-hidden="true" className="size-5 shrink-0" />
      <span className="text-balance">{t.cta}</span>
    </Button>
  );
}

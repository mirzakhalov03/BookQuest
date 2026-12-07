import { lazy, Suspense, useState } from 'react';
import { useLocation } from 'react-router';
import {
  BROADCAST_MAX_LENGTH,
  isTelegramOnly,
  normalizeFormatted,
  type BroadcastAudience,
  type BroadcastButton,
  type FormattedText
} from '@bookquest/shared';
import { AdminScreen } from '@/layouts/AdminLayout';
import { Button } from '@/components/ui/Button';
import { Sheet } from '@/components/ui/Sheet';
import { useAdminCurrentQuest } from '../api/useAdminCurrentQuest';
import { formatCount } from '@/lib/format';
import { useUiStore } from '@/stores/ui.store';
import { useBroadcasts } from '../api/useBroadcasts';
import { useSendBroadcast } from '../api/useSendBroadcast';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { BroadcastHistory } from './components/BroadcastHistory';
import { MessagePreview } from './components/MessagePreview';
import { ButtonPicker } from './components/ButtonPicker';
import { AudiencePicker } from './components/AudiencePicker';
import { PhotoPicker } from './components/PhotoPicker';
import { broadcastSuggestions, type Suggestion } from './suggestions';
import { useT } from '@/i18n';
import { errorMessage } from '@/lib/api/errorMessage';

/** Router state other screens hand over to pre-fill the composer (the Dashboard's next steps). */
export interface BroadcastLocationState {
  draft?: string;
}

// Tiptap is most of this screen's weight; split off so the rest of admin doesn't download it.
const MessageEditor = lazy(() => import('./components/MessageEditor').then((m) => ({ default: m.MessageEditor })));

// Most broadcasts point people into the app, so that button starts on.
const DEFAULT_BUTTONS: BroadcastButton[] = ['openApp'];
/** Stars belong to one message; the next one goes back to the usual button. */
const withoutRating = (buttons: BroadcastButton[]) => (buttons.includes('rating') ? DEFAULT_BUTTONS : buttons);

const plain = (text: string): FormattedText => ({ text, entities: [] });

export function BroadcastPage() {
  const location = useLocation();
  const [message, setMessage] = useState<FormattedText>(() => plain((location.state as BroadcastLocationState | null)?.draft ?? ''));
  const [photoUrl, setPhotoUrl] = useState('');
  const [captionAbove, setCaptionAbove] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [buttons, setButtons] = useState(DEFAULT_BUTTONS);
  const [audience, setAudience] = useState<BroadcastAudience>('everyone');
  const [confirming, setConfirming] = useState(false);
  const broadcasts = useBroadcasts();
  const quest = useAdminCurrentQuest();
  const send = useSendBroadcast();
  const showToast = useUiStore((state) => state.showToast);
  const t = useT();
  const b = t.admin.broadcast;

  // What actually gets sent: trimmed, with the formatting re-pointed to match.
  const post = normalizeFormatted(message.text, message.entities);
  const hasText = post.text.length > 0;
  const suggestions = quest.data ? broadcastSuggestions(quest.data, new Date()) : [];
  const reach = broadcasts.data?.reach[audience];
  // Only a known zero blocks sending; while the counts load, the button stays usable.
  const telegramOnly = isTelegramOnly(buttons);
  const emptyAudience = (telegramOnly ? reach?.telegram : reach?.people) === 0;
  const nearLimit = message.text.length >= BROADCAST_MAX_LENGTH * 0.9;
  const overLimit = message.text.length > BROADCAST_MAX_LENGTH;
  const preview = { message: post, photoUrl: photoUrl || null, captionAbove, buttons };

  function applySuggestion(suggestion: Suggestion) {
    setMessage(plain(suggestion.message));
    setButtons(suggestion.buttons ?? withoutRating);
    if (suggestion.audience) setAudience(suggestion.audience);
  }

  function confirmSend() {
    send.mutate(
      { message: post.text, entities: post.entities, photoUrl: photoUrl || null, captionAbove, buttons, audience },
      {
        onSuccess: () => {
          setMessage(plain(''));
          setPhotoUrl('');
          setCaptionAbove(false);
          setButtons(withoutRating);
          showToast(b.sentToast);
        },
        onSettled: () => setConfirming(false)
      }
    );
  }

  return (
    <AdminScreen className="max-w-3xl">
      <AdminPageHeader eyebrow={b.eyebrow} title={b.title} />

      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          if (hasText && !overLimit && !uploading) setConfirming(true);
        }}
        className="flex flex-col gap-4"
      >
        {suggestions.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {suggestions.map((suggestion) => (
              <button
                key={suggestion.label}
                type="button"
                onClick={() => applySuggestion(suggestion)}
                className="min-h-9 rounded-chip border border-[color:var(--rule)] px-3 text-sm text-paper-dim transition-colors hover:border-[color:var(--color-ember)] hover:text-paper"
              >
                {suggestion.label}
              </button>
            ))}
          </div>
        )}

        <PhotoPicker
          photoUrl={photoUrl}
          onPhotoChange={setPhotoUrl}
          captionAbove={captionAbove}
          onCaptionAboveChange={setCaptionAbove}
          onUploadingChange={setUploading}
        />

        <Suspense fallback={<div aria-hidden className="h-[13.5rem]" />}>
          <MessageEditor
            label={b.message}
            placeholder={b.placeholder}
            value={message}
            onChange={setMessage}
            head={
              <span className={`text-xs tabular-nums ${nearLimit ? 'text-error' : 'text-taupe-dim'}`}>
                {formatCount(message.text.length)} / {formatCount(BROADCAST_MAX_LENGTH)}
              </span>
            }
            status={send.isError ? 'bad' : undefined}
            message={send.isError ? errorMessage(send.error) : undefined}
          />
        </Suspense>

        <AudiencePicker value={audience} onChange={setAudience} />

        <ButtonPicker value={buttons} onChange={setButtons} />

        {(hasText || photoUrl) && <MessagePreview {...preview} />}

        {reach && (
          <p className="m-0 text-sm text-taupe">
            {emptyAudience
              ? b.emptyAudience
              : telegramOnly
                ? b.reachTelegram(formatCount(reach.telegram))
                : b.reach(formatCount(reach.people), formatCount(reach.telegram))}
          </p>
        )}

        <Button
          type="submit"
          disabled={!hasText || overLimit || uploading || emptyAudience || send.isPending}
          className="self-stretch sm:self-start"
        >
          {b.sendTo[audience]}
        </Button>
      </form>

      <BroadcastHistory query={broadcasts} />

      <Sheet
        open={confirming}
        onClose={() => setConfirming(false)}
        title={b.confirmTitle[audience]}
        actions={
          <>
            <Button type="button" variant="quiet" onClick={() => setConfirming(false)}>
              {t.common.cancel}
            </Button>
            <Button type="button" onClick={confirmSend} disabled={send.isPending}>
              {send.isPending ? b.sending : b.sendNow}
            </Button>
          </>
        }
      >
        <MessagePreview {...preview} />
        {reach && (
          <p className="m-0 text-sm text-taupe">
            {telegramOnly
              ? b.confirmTelegram(formatCount(reach.telegram))
              : b.confirmBody(formatCount(reach.people), formatCount(reach.telegram))}
          </p>
        )}
      </Sheet>
    </AdminScreen>
  );
}

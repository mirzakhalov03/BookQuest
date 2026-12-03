import { useRef, useState } from 'react';
import type { ChangeEvent, FormEvent } from 'react';
import { useNavigate } from 'react-router';
import { useAuth } from '@/lib/auth/useAuth';
import { groupUzbek, parseFullName, parsePhoneNumber, parseTelegramUsername } from '@bookquest/shared';
import type { ContactMethod } from '@bookquest/shared';
import { Field, type FieldStatus } from '@/components/ui/Field';
import { Switch } from '@/components/ui/Switch';
import { Button } from '@/components/ui/Button';
import { InfoTip } from '@/components/ui/InfoTip';
import { ArrowIcon } from '@/components/ui/ArrowIcon';
import { ApiRequestError } from '@/lib/api/client';
import { errorMessage, fieldErrorMessage } from '@/lib/api/errorMessage';
import { haptic, isInsideTelegram } from '@/lib/telegram';
import { useContactMethodStore } from '@/stores/contactMethod.store';
import { useRegister } from '../api/useRegister';
import { useRevealHandoffStore } from '../revealHandoff.store';
import { useT } from '@/i18n';

/** A soft 409: shown with a way through, since a contact can be shared or mistyped. */
type DuplicateNotice = { kind: 'joined'; handle: string } | { kind: 'named' };

interface FieldState {
  value: string;
  status?: FieldStatus;
  message?: string;
}

const EMPTY_FIELD: FieldState = { value: '' };

const PHONE_PLACEHOLDER = '+998 90 123 45 67';

/**
 * Name, contact and the switch between them (spec §4). Validation runs
 * twice on purpose (spec §6): `parseFullName` / `parseTelegramUsername` /
 * `parsePhoneNumber` from `@bookquest/shared` give instant feedback here,
 * and the API runs the exact same functions when the form actually submits
 * — so a client-side "pass" can still come back rejected (a contact taken
 * in the meantime, a name banned by a rule added since page load), and that
 * has to render as well as a client-side rejection does.
 */
export function RegistrationForm() {
  const navigate = useNavigate();
  const t = useT();
  const contactOptions = [
    { value: 'telegram', label: t.registration.contactTelegram },
    { value: 'phone', label: t.registration.contactPhone }
  ] as const;
  const method = useContactMethodStore((state) => state.method);
  const setMethod = useContactMethodStore((state) => state.setMethod);
  const setRevealNumber = useRevealHandoffStore((state) => state.setNumber);
  const register = useRegister();
  const { user, signOut } = useAuth();
  // Their own Telegram handle, so a Telegram sign-in doesn't have to type it again.
  const ownHandle = user?.telegramUserId && user.username ? `@${user.username}` : null;
  const startingContact = (next: ContactMethod): FieldState =>
    next === 'telegram' && ownHandle ? { value: ownHandle } : EMPTY_FIELD;

  const [name, setName] = useState<FieldState>(EMPTY_FIELD);
  const [contact, setContact] = useState<FieldState>(() => startingContact(method));
  const [nameShake, setNameShake] = useState(0);
  const [contactShake, setContactShake] = useState(0);
  // Field-less rejections — a closed quest, a contact already claimed by
  // someone else — belong to neither input, so they get their own line
  // rather than being pinned to a field they aren't about (spec §6).
  const [formError, setFormError] = useState<string | null>(null);
  // Set when the typed Telegram handle already joined from its own account.
  const [notice, setNotice] = useState<DuplicateNotice | null>(null);

  const nameInputRef = useRef<HTMLInputElement>(null);
  const contactInputRef = useRef<HTMLInputElement>(null);

  function checkName(): boolean {
    const result = parseFullName(name.value);
    if (result.ok) {
      // Shows the normalised name back on success (spec §4 rule 3) — "sofia
      // karimova" becomes "Sofia Karimova" the moment it passes.
      setName({ value: result.value, status: 'good' });
      return true;
    }
    setName((prev) => ({ ...prev, status: 'bad', message: t.validation.fullName[result.code] }));
    return false;
  }

  function checkContact(): boolean {
    const result =
      method === 'telegram' ? parseTelegramUsername(contact.value) : parsePhoneNumber(contact.value);
    if (result.ok) {
      setContact({ value: result.value, status: 'good' });
      return true;
    }
    setContact((prev) => ({ ...prev, status: 'bad', message: t.validation.contact[result.code] }));
    return false;
  }

  function handleNameChange(value: string) {
    setName((prev) => (prev.status === 'bad' ? { value } : { ...prev, value }));
  }

  function handleContactChange(event: ChangeEvent<HTMLInputElement>) {
    const input = event.target;
    let value = input.value;

    // Uzbek numbers group as you type; every other country's digits are left
    // exactly as entered (spec §4) — inventing groups for an unknown format
    // is worse than showing none. Only reformats at the caret's rightmost
    // position, matching prototype/js/validate.js's `livePhone`, so typing
    // into the middle of an already-grouped number is never rewritten under
    // the cursor.
    if (method === 'phone' && input.selectionStart === value.length) {
      const grouped = groupUzbek(value.replace(/\D/g, ''));
      if (grouped) value = grouped;
    }

    setContact((prev) => (prev.status === 'bad' ? { value } : { ...prev, value }));
  }

  function handleMethodChange(next: ContactMethod) {
    setMethod(next);
    haptic('select');
    // A fresh field for a fresh format: reinterpreting "@sofia" as a phone number (or the reverse) helps nobody.
    setContact(startingContact(next));
  }

  function signInInstead(handle: string) {
    signOut();
    // The guard swaps this route for the auth screen, which reads these to open on the code form.
    navigate(`?signin=${encodeURIComponent(handle)}`, { replace: true });
  }

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    setFormError(null);

    const nameOk = checkName();
    const contactOk = checkContact();

    // Matches the prototype: both fields validate on every submit attempt,
    // but focus goes to whichever is wrong first rather than both at once.
    if (!nameOk) {
      haptic('error');
      setNameShake((count) => count + 1);
      nameInputRef.current?.focus();
      return;
    }
    if (!contactOk) {
      haptic('error');
      setContactShake((count) => count + 1);
      contactInputRef.current?.focus();
      return;
    }

    haptic('action');

    await submit(false);
  }

  async function submit(confirmNotDuplicate: boolean) {
    setFormError(null);
    try {
      const participant = await register.mutateAsync({
        fullName: name.value,
        contactMethod: method,
        contactValue: contact.value,
        confirmNotDuplicate
      });
      setRevealNumber(participant.number);
      navigate('/me/welcome');
    } catch (error) {
      haptic('error');

      if (!(error instanceof ApiRequestError)) {
        setFormError(errorMessage(error));
        return;
      }

      if (error.reason === 'already_registered_elsewhere') {
        setNotice({ kind: 'joined', handle: contact.value.trim() });
        return;
      }
      if (error.reason === 'registered_by_someone_else') {
        setNotice({ kind: 'named' });
        return;
      }

      // `error.fields` keys the same as the request body (spec §6) — no
      // translation layer, straight onto the matching input.
      if (error.fields.fullName) {
        setName((prev) => ({ ...prev, status: 'bad', message: fieldErrorMessage(error, 'fullName') }));
      }
      if (error.fields.contactValue) {
        setContact((prev) => ({ ...prev, status: 'bad', message: fieldErrorMessage(error, 'contactValue') }));
      }
      if (!error.fields.fullName && !error.fields.contactValue) {
        // The 409s — a taken contact, a closed quest — carry no field.
        // Shown verbatim (spec §6); the exact wording is the server's call.
        setFormError(errorMessage(error));
      }
    }
  }

  return (
    <form className="form" onSubmit={handleSubmit} noValidate>
      <Field
        ref={nameInputRef}
        label={t.auth.fullName}
        labelExtra={<InfoTip label={t.registration.whyAsk}>{t.registration.whyName}</InfoTip>}
        name="fullname"
        autoComplete="name"
        spellCheck={false}
        placeholder={t.auth.fullNamePlaceholder}
        value={name.value}
        status={name.status}
        message={name.message}
        shakeToken={nameShake}
        onChange={(event) => handleNameChange(event.target.value)}
        onBlur={() => {
          if (name.value.trim()) checkName();
        }}
      />

      <Field
        ref={contactInputRef}
        label={t.registration.howWeReachYou}
        labelExtra={<InfoTip label={t.registration.whyAsk}>{t.registration.whyContact}</InfoTip>}
        name="contact"
        head={
          <Switch
            aria-label={t.registration.contactMethod}
            options={contactOptions}
            value={method}
            onChange={handleMethodChange}
          />
        }
        inputMode={method === 'phone' ? 'tel' : 'text'}
        autoComplete="off"
        spellCheck={false}
        placeholder={method === 'phone' ? PHONE_PLACEHOLDER : t.registration.telegramPlaceholder}
        value={contact.value}
        status={contact.status}
        message={contact.message}
        shakeToken={contactShake}
        onChange={handleContactChange}
        onBlur={() => {
          if (contact.value.trim()) checkContact();
        }}
      />

      <Button type="submit" className="group mt-[0.3rem]" disabled={register.isPending}>
        <span>{register.isPending ? t.registration.claiming : t.registration.claim}</span>
        <ArrowIcon />
      </Button>

      {notice && (
        <div role="alert" className="flex flex-col gap-3 rounded-box border border-[color:var(--rule)] bg-ash p-4">
          <p className="m-0 font-medium text-paper">
            {notice.kind === 'joined' ? t.registration.alreadyJoinedTitle : t.registration.namedByOtherTitle}
          </p>
          <p className="m-0 text-sm text-paper-dim">
            {notice.kind === 'joined' ? t.registration.alreadyJoinedBody(notice.handle) : t.registration.namedByOtherBody}
          </p>
          <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
            {/* Inside Telegram you're already that account's sibling session; signing in elsewhere means nothing. */}
            {notice.kind === 'joined' && !isInsideTelegram() && (
              <Button type="button" onClick={() => signInInstead(notice.handle)}>
                {t.registration.signInInstead}
              </Button>
            )}
            <button
              type="button"
              className="type-label text-taupe transition-colors hover:text-paper-dim"
              disabled={register.isPending}
              onClick={() => {
                setNotice(null);
                void submit(true);
              }}
            >
              {notice.kind === 'joined' ? t.registration.notYou : t.registration.notMine}
            </button>
          </div>
        </div>
      )}

      {formError && (
        <p role="alert" className="m-0 text-sm text-error">
          {formError}
        </p>
      )}

      <p className="form__note">{t.registration.numberNote}</p>
    </form>
  );
}

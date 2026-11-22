import { Check } from 'lucide-react';
import { BROADCAST_BUTTONS, BROADCAST_BUTTON_LABELS, type BroadcastButton } from '@bookquest/shared';
import { useT } from '@/i18n';

interface ButtonPickerProps {
  value: BroadcastButton[];
  onChange: (value: BroadcastButton[]) => void;
}

/** Chips show the exact label participants will tap, so what's picked is what's sent. */
export function ButtonPicker({ value, onChange }: ButtonPickerProps) {
  const t = useT().admin.broadcast;

  // Kept in canonical order, matching the server and the preview.
  const toggle = (button: BroadcastButton) =>
    onChange(BROADCAST_BUTTONS.filter((b) => (b === button ? !value.includes(b) : value.includes(b))));

  return (
    <fieldset className="m-0 flex flex-col gap-2 border-0 p-0">
      <legend className="type-label mb-1 p-0">{t.buttons}</legend>
      <div className="flex flex-wrap gap-2">
        {BROADCAST_BUTTONS.map((button) => {
          const on = value.includes(button);
          return (
            <button
              key={button}
              type="button"
              aria-pressed={on}
              onClick={() => toggle(button)}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-chip border px-3 text-sm transition-colors ${
                on
                  ? 'border-[color:var(--color-ember)] bg-ember/10 text-paper'
                  : 'border-[color:var(--rule)] text-paper-dim hover:text-paper'
              }`}
            >
              {on && <Check aria-hidden className="h-4 w-4 text-ember" />}
              {BROADCAST_BUTTON_LABELS[button]}
            </button>
          );
        })}
      </div>
      <p className="m-0 text-xs text-taupe-dim">{t.buttonsHint}</p>
    </fieldset>
  );
}

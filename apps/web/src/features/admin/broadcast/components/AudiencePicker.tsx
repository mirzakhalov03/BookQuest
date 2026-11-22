import { BROADCAST_AUDIENCES, type BroadcastAudience } from '@bookquest/shared';
import { Segmented } from '@/components/ui/Segmented';
import { useT } from '@/i18n';

interface AudiencePickerProps {
  value: BroadcastAudience;
  onChange: (value: BroadcastAudience) => void;
}

/** Who gets the broadcast; the hint spells out what each choice means. */
export function AudiencePicker({ value, onChange }: AudiencePickerProps) {
  const t = useT().admin.broadcast;
  return (
    <div className="flex flex-col gap-2">
      <span className="type-label">{t.audience}</span>
      <Segmented
        aria-label={t.audience}
        options={BROADCAST_AUDIENCES.map((audience) => ({ value: audience, label: t.audienceOption[audience] }))}
        value={value}
        onChange={onChange}
        className="w-full sm:w-auto sm:self-start"
      />
      <p className="m-0 text-xs text-taupe-dim">{t.audienceHint[value]}</p>
    </div>
  );
}

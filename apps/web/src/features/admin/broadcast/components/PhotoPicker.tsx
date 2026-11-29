import { Segmented } from '@/components/ui/Segmented';
import { useT } from '@/i18n';
import { ImagePicker } from '../../quest/components/ImagePicker';

interface PhotoPickerProps {
  /** `''` means no photo — ImagePicker's convention. */
  photoUrl: string;
  onPhotoChange: (url: string) => void;
  captionAbove: boolean;
  onCaptionAboveChange: (above: boolean) => void;
  /** Must be stable (a state setter). */
  onUploadingChange: (uploading: boolean) => void;
}

/** An optional photo for the post, and which side of it the text sits on — Telegram's "move caption up". */
export function PhotoPicker({
  photoUrl,
  onPhotoChange,
  captionAbove,
  onCaptionAboveChange,
  onUploadingChange
}: PhotoPickerProps) {
  const t = useT().admin.broadcast;

  return (
    <div className="flex flex-col gap-3">
      <ImagePicker
        shape="wide"
        value={photoUrl}
        onChange={onPhotoChange}
        onUploadingChange={onUploadingChange}
        labels={t.photo}
      />
      {photoUrl && (
        <div className="flex flex-col gap-2">
          <span className="type-label">{t.captionPosition}</span>
          <Segmented
            aria-label={t.captionPosition}
            options={[
              { value: 'below', label: t.captionBelow },
              { value: 'above', label: t.captionAbove }
            ]}
            value={captionAbove ? 'above' : 'below'}
            onChange={(position) => onCaptionAboveChange(position === 'above')}
            className="w-full sm:w-auto sm:self-start"
          />
        </div>
      )}
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ChevronLeft, ChevronRight, X, type LucideIcon } from 'lucide-react';
import { useT } from '@/i18n';
import { AdminImage } from './AdminImage';

export interface ViewerItem {
  path: string;
  version?: string;
  title: string;
  caption: string;
  alt: string;
}

interface CertificateViewerProps {
  items: ViewerItem[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
}

/** Full screen, one certificate at a time. The typed name sits above the written one, to compare. */
export function CertificateViewer({ items, index, onIndexChange, onClose }: CertificateViewerProps) {
  const t = useT().admin.certificates;
  const ref = useRef<HTMLDialogElement>(null);
  const [zoomed, setZoomed] = useState(false);
  const item = items[index];

  useEffect(() => {
    ref.current?.showModal();
    ref.current?.focus();
  }, []);
  useEffect(() => setZoomed(false), [index]);

  const go = (step: number) => {
    if (items[index + step]) onIndexChange(index + step);
  };

  if (!item) return null;
  return (
    <dialog
      ref={ref}
      tabIndex={-1}
      aria-label={item.title}
      onClose={onClose}
      onKeyDown={(event) => {
        if (event.key === 'ArrowLeft') go(-1);
        if (event.key === 'ArrowRight') go(1);
      }}
      className="m-0 h-dvh max-h-none w-screen max-w-none border-0 bg-[#0A0705] p-0 text-paper outline-none"
    >
      <div className="flex h-full flex-col pt-[var(--safe-t,0px)] pb-[var(--safe-b,0px)]">
        <header className="flex items-center gap-3 px-4 py-3">
          <div className="min-w-0 flex-1" aria-live="polite">
            <p className="m-0 truncate text-lg font-medium">{item.title}</p>
            <p className="m-0 truncate text-sm text-taupe">{item.caption}</p>
          </div>
          <IconButton icon={X} label={t.close} onClick={() => ref.current?.close()} />
        </header>

        <div className="flex min-h-0 flex-1 overflow-auto">
          <button
            type="button"
            aria-label={t.zoom}
            onClick={() => setZoomed((on) => !on)}
            // Sized by whichever of width and height runs out first; zoomed, it scrolls.
            className={`m-auto block shrink-0 border-0 bg-transparent p-0 ${
              zoomed
                ? 'w-[max(200vw,1123px)] cursor-zoom-out sm:w-[2246px]'
                : 'w-[min(100vw,calc((100dvh-9rem)*1.414))] cursor-zoom-in'
            }`}
          >
            <AdminImage path={item.path} version={item.version} alt={item.alt} />
          </button>
        </div>

        <footer className="flex items-center justify-center gap-4 px-4 py-2">
          <IconButton icon={ChevronLeft} label={t.previous} onClick={() => go(-1)} disabled={index === 0} />
          <span className="min-w-16 text-center text-sm tabular-nums text-taupe">
            {index + 1} / {items.length}
          </span>
          <IconButton icon={ChevronRight} label={t.next} onClick={() => go(1)} disabled={index === items.length - 1} />
        </footer>
      </div>
    </dialog>
  );
}

interface IconButtonProps {
  icon: LucideIcon;
  label: string;
  onClick: () => void;
  disabled?: boolean;
}

function IconButton({ icon: Icon, label, onClick, disabled }: IconButtonProps) {
  return (
    <button
      type="button"
      aria-label={label}
      title={label}
      onClick={onClick}
      disabled={disabled}
      className="grid size-11 shrink-0 place-items-center rounded-full text-paper-dim transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-amber disabled:opacity-30"
    >
      <Icon aria-hidden className="h-6 w-6" />
    </button>
  );
}

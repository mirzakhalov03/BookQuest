import { useState } from 'react';
import { useT } from '@/i18n';
import { AdminImage } from './AdminImage';
import { CertificateViewer, type ViewerItem } from './CertificateViewer';

const PLACES = [1, 2, 3, 4, 5] as const;

/** This year's blank artwork: one per prize place, one for everyone else. */
export function BuiltInDesigns() {
  const { admin, common } = useT();
  const t = admin.certificates;
  const [open, setOpen] = useState<number | null>(null);

  const design = (slot: string, title: string, caption: string): ViewerItem => ({
    path: `/admin/certificates/designs/${slot}.jpg`,
    title,
    caption,
    alt: t.designAlt(title)
  });
  const items = [
    ...PLACES.map((place) => design(`place-${place}`, common.place(place), t.tiers.winner)),
    design('participant', t.participation, t.tiers.participant)
  ];

  return (
    <>
      <p className="m-0 text-sm text-taupe">{t.blankNote}</p>
      <ul className="m-0 grid list-none grid-cols-2 gap-3 p-0 sm:grid-cols-3">
        {items.map((item, index) => (
          <li key={item.path}>
            <button
              type="button"
              onClick={() => setOpen(index)}
              className="flex w-full flex-col gap-1.5 text-left text-sm text-paper-dim hover:text-paper"
            >
              <span className="block w-full overflow-hidden rounded-box border border-[color:var(--rule)]">
                <AdminImage path={item.path} alt={item.alt} />
              </span>
              {item.title}
            </button>
          </li>
        ))}
      </ul>
      {open !== null && (
        <CertificateViewer items={items} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

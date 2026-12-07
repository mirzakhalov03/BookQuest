import { useState } from 'react';
import { Eye } from 'lucide-react';
import type { CertificateRecipient } from '@bookquest/shared';
import { ParticipantNumeral } from '@/components/ui/ParticipantNumeral';
import { formatDuration } from '@/lib/format';
import { useT } from '@/i18n';
import { CertificateViewer, type ViewerItem } from './CertificateViewer';

/** The ranking, with the certificate each rank earns. A row opens that person's real certificate. */
export function RecipientList({ recipients }: { recipients: CertificateRecipient[] }) {
  const { admin, common } = useT();
  const t = admin.certificates;
  const [open, setOpen] = useState<number | null>(null);

  const certificateName = (row: CertificateRecipient) => (row.placing ? common.place(row.placing) : t.participation);
  const items = recipients.map(
    (row): ViewerItem => ({
      path: `/admin/certificates/recipients/${row.participantId}/image.png`,
      version: `${row.rank}:${row.fullName}`,
      title: row.fullName,
      caption: `#${row.number} · ${row.score}/${row.total} · ${certificateName(row)}`,
      alt: t.certificateAlt(row.fullName)
    })
  );

  return (
    <>
      <ol className="m-0 flex list-none flex-col p-0">
        {recipients.map((row, index) => (
          <li key={row.participantId} className="border-b border-[color:var(--rule)]">
            <button
              type="button"
              onClick={() => setOpen(index)}
              aria-label={t.viewCertificate(row.fullName)}
              className="flex min-h-14 w-full items-center gap-3 px-1 py-2 text-left transition-colors hover:bg-ash"
            >
              <span className="type-display w-8 shrink-0 text-center text-lg tabular-nums text-gold">{row.rank}</span>
              <span className="flex min-w-0 flex-1 flex-col">
                <span className="break-words text-paper">{row.fullName}</span>
                <span className="text-sm tabular-nums text-taupe">
                  <ParticipantNumeral hash value={row.number} /> · {row.score}/{row.total} · {formatDuration(row.durationMs)}
                </span>
              </span>
              <span className={`shrink-0 text-sm ${row.placing ? 'font-medium text-gold' : 'text-paper-dim'}`}>
                {certificateName(row)}
              </span>
              <Eye aria-hidden className="h-5 w-5 shrink-0 text-taupe" />
            </button>
          </li>
        ))}
      </ol>
      {open !== null && (
        <CertificateViewer items={items} index={open} onIndexChange={setOpen} onClose={() => setOpen(null)} />
      )}
    </>
  );
}

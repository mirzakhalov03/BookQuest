import { useId, useState } from 'react';
import { ChevronDown } from 'lucide-react';
import { CERTIFICATE_TIERS, type AdminQuest } from '@bookquest/shared';
import { useT } from '@/i18n';
import { BuiltInDesigns } from './BuiltInDesigns';
import { DesignCard } from './DesignCard';

/** Finished art starts folded, so the ranking comes first; art still to upload starts open. */
export function DesignsSection({ quest, builtInArt }: { quest: AdminQuest; builtInArt: boolean }) {
  const t = useT().admin.certificates;
  const [open, setOpen] = useState(!builtInArt);
  const panelId = useId();

  return (
    <section className="flex flex-col gap-3">
      <h2 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => setOpen((on) => !on)}
          className="type-label flex min-h-11 w-full items-center justify-between gap-3 border-b border-[color:var(--rule)] text-left transition-colors hover:text-paper focus-visible:outline-2 focus-visible:outline-amber"
        >
          {t.designs}
          <ChevronDown
            aria-hidden
            className={`h-5 w-5 shrink-0 transition-transform motion-reduce:transition-none ${open ? 'rotate-180' : ''}`}
          />
        </button>
      </h2>
      {/* Unmounted while folded, so the images only download when asked for. */}
      <div id={panelId} hidden={!open} className={open ? 'flex flex-col gap-3' : undefined}>
        {open &&
          (builtInArt ? (
            <BuiltInDesigns />
          ) : (
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              {CERTIFICATE_TIERS.map((tier) => (
                <DesignCard key={tier} quest={quest} tier={tier} />
              ))}
            </div>
          ))}
      </div>
    </section>
  );
}

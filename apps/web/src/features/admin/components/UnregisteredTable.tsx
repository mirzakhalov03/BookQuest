import type { UnregisteredUser } from '@bookquest/shared';
import { ContactLink } from './ContactLink';
import { formatCompactDate, formatTimeAgo } from '@/lib/format';
import { useT } from '@/i18n';

/** Started the bot, never registered. Same card-on-phone / table-on-desktop split as `ParticipantsTable`. */
export function UnregisteredTable({ users }: { users: UnregisteredUser[] }) {
  const t = useT().admin.participants;
  return (
    <>
      <ul className="flex flex-col gap-2 sm:hidden">
        {users.map((user) => (
          <li key={user.id} className="flex flex-col gap-2 rounded-box border border-[color:var(--rule)] px-3 py-3">
            <div className="flex items-baseline justify-between gap-3">
              <p className="text-paper">
                {user.name}
                {user.dmBlocked && <BlockedChip />}
              </p>
              <span className="shrink-0 text-sm text-taupe-dim">{formatCompactDate(user.startedAt)}</span>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-x-3">
              <Contact user={user} />
              <LastSeen value={user.lastSeenAt} />
            </div>
          </li>
        ))}
      </ul>

      <div className="hidden overflow-x-auto sm:block">
        <table className="w-full min-w-[40rem] border-collapse text-left text-sm">
          <thead>
            <tr className="border-b border-[color:var(--rule-strong)] text-taupe">
              <th className="type-label py-2 pr-3 font-normal">{t.colName}</th>
              <th className="type-label py-2 pr-3 font-normal">{t.colContact}</th>
              <th className="type-label py-2 pr-3 font-normal">{t.colStarted}</th>
              <th className="type-label py-2 pr-3 font-normal">{t.colLastSeen}</th>
            </tr>
          </thead>
          <tbody>
            {users.map((user) => (
              <tr key={user.id} className="border-b border-[color:var(--rule)]">
                <td className="py-2 pr-3 text-paper">
                  {user.name}
                  {user.dmBlocked && <BlockedChip />}
                </td>
                <td className="py-2 pr-3 text-paper-dim">
                  <Contact user={user} />
                </td>
                <td className="py-2 pr-3 text-taupe-dim">{formatCompactDate(user.startedAt)}</td>
                <td className="py-2 pr-3 text-taupe-dim" title={user.lastSeenAt ? formatCompactDate(user.lastSeenAt) : undefined}>
                  {user.lastSeenAt ? formatTimeAgo(user.lastSeenAt) : '—'}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </>
  );
}

function Contact({ user }: { user: UnregisteredUser }) {
  const t = useT().admin.participants;
  return user.contact ? <ContactLink contact={user.contact} /> : <span className="text-taupe-dim">{t.noHandle}</span>;
}

function LastSeen({ value }: { value: string | null }) {
  const t = useT().admin.participants;
  if (!value) return null;
  return (
    <span title={formatCompactDate(value)} className="text-sm text-taupe-dim">
      {t.lastSeen(formatTimeAgo(value))}
    </span>
  );
}

function BlockedChip() {
  const t = useT().admin.participants;
  return (
    <span title={t.blockedHint} className="ml-2 rounded-full border border-[color:var(--rule-strong)] px-2 py-0.5 align-middle text-xs text-taupe">
      {t.blocked}
    </span>
  );
}

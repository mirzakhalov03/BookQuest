import type { AdminQuest } from '@bookquest/shared';
import { AdminScreen } from '@/layouts/AdminLayout';
import { EmptyState } from '@/components/feedback/EmptyState';
import { formatCount, formatLongDate } from '@/lib/format';
import { errorMessage } from '@/lib/api/errorMessage';
import { useT } from '@/i18n';
import { useAdminCurrentQuest } from '../api/useAdminCurrentQuest';
import { useCertificateRecipients } from '../api/useCertificateRecipients';
import { AdminQuery } from '../components/AdminQuery';
import { AdminPageHeader } from '../components/AdminPageHeader';
import { RefreshButton } from '../components/RefreshButton';
import { CertificateDelivery } from './CertificateDelivery';
import { DesignsSection } from './DesignsSection';
import { RecipientList } from './RecipientList';

/**
 * `/admin/certificates` — sending, then the designs and who gets which. Every
 * image is the server's own render, so this page can't drift from what's delivered.
 */
export function CertificatesPage() {
  const t = useT().admin.certificates;
  const quest = useAdminCurrentQuest();

  return (
    <AdminQuery
      query={quest}
      loadingLabel={t.loading}
      notFound={(error) => <EmptyState title={errorMessage(error)} body={t.noQuest} className="flex-1" />}
    >
      {(data) => <Certificates quest={data} />}
    </AdminQuery>
  );
}

function Certificates({ quest }: { quest: AdminQuest }) {
  const t = useT().admin.certificates;
  const query = useCertificateRecipients();

  return (
    <AdminQuery query={query} loadingLabel={t.loading}>
      {({ recipients, builtInArt, isPublished }) => (
        <AdminScreen className="max-w-4xl">
          <AdminPageHeader
            title={t.title}
            actions={<RefreshButton onRefresh={() => void query.refetch()} refreshing={query.isFetching} />}
          />

          <CertificateDelivery resultsAt={quest.resultsAt} />

          <DesignsSection quest={quest} builtInArt={builtInArt} />

          <section className="flex flex-col gap-3">
            <h2 className="type-label m-0">{t.recipients}</h2>
            {!isPublished && <p className="m-0 text-sm text-amber">{t.provisional(formatLongDate(quest.resultsAt))}</p>}
            {recipients.length === 0 ? (
              <p className="m-0 text-paper-dim">{t.noRecipients}</p>
            ) : (
              <>
                <p className="m-0 text-sm text-taupe">{t.recipientsNote(formatCount(recipients.length))}</p>
                <RecipientList recipients={recipients} />
              </>
            )}
          </section>
        </AdminScreen>
      )}
    </AdminQuery>
  );
}

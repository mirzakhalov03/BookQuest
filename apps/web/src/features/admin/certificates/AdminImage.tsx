import { Spinner } from '@/components/ui/Spinner';
import { useT } from '@/i18n';
import { useAdminImage } from '../api/useCertificateRecipients';

interface AdminImageProps {
  path: string;
  version?: string;
  alt: string;
}

/** A certificate-shaped image behind the admin session; holds its space while it loads. */
export function AdminImage({ path, version, alt }: AdminImageProps) {
  const t = useT().admin.certificates;
  const { url, error } = useAdminImage(path, version);

  if (url) return <img src={url} width={1123} height={794} alt={alt} className="block h-auto w-full" />;
  return (
    <span className="grid aspect-[1123/794] w-full place-items-center bg-ash text-sm text-taupe">
      {error ? t.imageFailed : <Spinner size="md" />}
    </span>
  );
}

import { useEffect, useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import type { CertificateRecipients } from '@bookquest/shared';
import { api } from '@/lib/api/client';
import { adminKeys } from './adminKeys';

const IMAGE_CACHE_MS = 5 * 60_000;

export function useCertificateRecipients() {
  return useQuery({
    queryKey: adminKeys.certificateRecipients(),
    queryFn: () => api.get<CertificateRecipients>('/admin/certificates/recipients')
  });
}

/** An admin-only image as an object URL. `version` changes when the picture would. */
export function useAdminImage(path: string, version = '') {
  const { data: blob, error } = useQuery({
    queryKey: adminKeys.image(path, version),
    queryFn: ({ signal }) => api.blob(path, { signal }),
    staleTime: IMAGE_CACHE_MS,
    gcTime: IMAGE_CACHE_MS
  });
  const [image, setImage] = useState<{ blob: Blob; url: string } | null>(null);

  useEffect(() => {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    setImage({ blob, url });
    return () => URL.revokeObjectURL(url);
  }, [blob]);

  // Only the current blob's URL: the last person's certificate must never sit under the next one's name.
  return { url: image && image.blob === blob ? image.url : null, error };
}

import { useEffect, useState } from 'react';
import { BookOpen } from 'lucide-react';
import { fetchProtectedPageBlobUrl } from '../lib/api';

interface ProtectedPageImageProps {
  token: string;
  comicId: string;
  pageId: string | null;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  darkSurface?: boolean;
}

export function ProtectedPageImage({
  token,
  comicId,
  pageId,
  alt,
  className = '',
  fallbackLabel,
  darkSurface = false,
}: ProtectedPageImageProps) {
  const [objectUrl, setObjectUrl] = useState<string | null>(null);
  const [status, setStatus] = useState<'loading' | 'loaded' | 'error'>(
    pageId ? 'loading' : 'error'
  );

  useEffect(() => {
    if (!pageId || !token) {
      setStatus('error');
      setObjectUrl(null);
      return;
    }

    const controller = new AbortController();
    let activeUrl: string | null = null;
    setStatus('loading');

    fetchProtectedPageBlobUrl(token, comicId, pageId, controller.signal)
      .then((url) => {
        if (controller.signal.aborted) {
          URL.revokeObjectURL(url);
          return;
        }
        activeUrl = url;
        setObjectUrl(url);
        setStatus('loaded');
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setStatus('error');
        }
      });

    return () => {
      controller.abort();
      if (activeUrl) {
        URL.revokeObjectURL(activeUrl);
      }
    };
  }, [token, comicId, pageId]);

  if (status === 'loading') {
    return (
      <div
        className={`flex items-center justify-center ${
          darkSurface ? 'bg-[#18181B] text-[#A1A1AA]' : 'bg-[#F2F0EB] text-[#71716A]'
        } ${className}`}
        aria-label={`Loading ${alt}`}
      >
        <div className="flex flex-col items-center gap-2 px-4 text-center">
          <div className="h-5 w-5 animate-spin rounded-full border-2 border-current border-t-transparent opacity-60" />
          <span className="text-xs font-medium">Decrypting page</span>
        </div>
      </div>
    );
  }

  if (status === 'error' || !objectUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center gap-2 p-6 text-center ${
          darkSurface ? 'bg-[#18181B] text-[#A1A1AA]' : 'bg-[#F2F0EB] text-[#575651]'
        } ${className}`}
      >
        <BookOpen className="h-6 w-6 opacity-50" />
        <span className="text-xs font-medium leading-snug">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={objectUrl}
      alt={alt}
      referrerPolicy="no-referrer"
      className={className}
      onError={() => setStatus('error')}
    />
  );
}

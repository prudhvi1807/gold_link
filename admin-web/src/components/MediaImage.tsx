import React, { useEffect, useState } from 'react';
import { Gem } from 'lucide-react';
import { getMediaBlobUrl, isIndexedDbRef } from '../lib/imageDb';

interface MediaImageProps {
  src: string | null | undefined;
  alt: string;
  className?: string;
}

export const MediaImage: React.FC<MediaImageProps> = ({ src, alt, className = '' }) => {
  const [resolvedUrl, setResolvedUrl] = useState<string | null>(
    src && !isIndexedDbRef(src) ? src : null
  );

  useEffect(() => {
    let active = true;
    let objectUrl: string | null = null;

    if (!src) {
      setResolvedUrl(null);
      return;
    }

    if (!isIndexedDbRef(src)) {
      setResolvedUrl(src);
      return;
    }

    getMediaBlobUrl(src)
      .then((url) => {
        if (!active) {
          if (url && url.startsWith('blob:')) URL.revokeObjectURL(url);
          return;
        }
        objectUrl = url;
        setResolvedUrl(url);
      })
      .catch(() => {
        if (active) setResolvedUrl(null);
      });

    return () => {
      active = false;
      if (objectUrl && objectUrl.startsWith('blob:')) {
        URL.revokeObjectURL(objectUrl);
      }
    };
  }, [src]);

  if (!resolvedUrl) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-[#19181E] text-[#7D7567] ${className}`}
      >
        <Gem className="h-8 w-8 text-[#C9A449]/70" />
        <span className="mt-1.5 text-[10px] uppercase tracking-wider text-[#8D8577]">
          No Photo
        </span>
      </div>
    );
  }

  return <img src={resolvedUrl} alt={alt} className={className} />;
};


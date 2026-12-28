import React, { useState } from 'react';
import type { ImageCropQuadrant } from '../types';

interface SafeImageProps {
  src?: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
  cropQuadrant?: ImageCropQuadrant;
}

const QUADRANT_ORIGIN: Record<Exclude<ImageCropQuadrant, 'none'>, string> = {
  tl: 'origin-top-left',
  tr: 'origin-top-right',
  bl: 'origin-bottom-left',
  br: 'origin-bottom-right',
};

export const SafeImage: React.FC<SafeImageProps> = ({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
  cropQuadrant = 'none',
}) => {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className="w-full h-full bg-gradient-to-br from-[#191E16] via-[#10130F] to-[#0B0A07] flex flex-col items-center justify-center p-6 text-center select-none"
      >
        <svg
          viewBox="0 0 64 36"
          className="w-14 h-8 text-[#4D422B] mb-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          aria-hidden="true"
        >
          <path d="M4 24c8-2 14-8 24-9 8-1 14 2 22 4 4 1 8 1 10 3-4 3-11 4-20 4H14c-4 0-8-1-10-2Z" />
          <path d="M18 17l3-4 4 3 4-4 4 3 4-3 3 4" />
          <circle cx="44" cy="20" r="1.4" fill="currentColor" />
        </svg>
        <span className="text-xs font-medium text-[#9A8F73] tracking-wide max-w-[200px] truncate">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  if (cropQuadrant !== 'none') {
    return (
      <div className="w-full h-full overflow-hidden relative bg-[#0F0D09]">
        <img
          src={src}
          alt={alt}
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className={`w-full h-full object-cover scale-[2.02] ${QUADRANT_ORIGIN[cropQuadrant]}`}
          loading="lazy"
          decoding="async"
        />
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={className}
      loading="lazy"
      decoding="async"
    />
  );
};

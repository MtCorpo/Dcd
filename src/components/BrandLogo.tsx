import React, { useState } from 'react';
import { ASSETS } from '../data/seedData';

interface BrandLogoProps {
  variant?: 'emblem' | 'full';
  className?: string;
}

/**
 * Renders the attached Silver i Gold z krokodylem DCD · DilloCrocodillo artwork cleanly as a graphic emblem or header/footer banner.
 */
export const BrandLogo: React.FC<BrandLogoProps> = ({ variant = 'emblem', className = '' }) => {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <span
        aria-hidden="true"
        className={`inline-flex items-center justify-center rounded-lg bg-[#15120C] border border-[#4D422B] text-[#E4CA86] font-stencil text-xs tracking-wider shrink-0 ${
          variant === 'full' ? 'px-3 py-1.5' : 'w-20 h-11'
        } ${className}`}
      >
        {variant === 'full' ? 'DCD · DILLOCROCODILLO' : 'DCD'}
      </span>
    );
  }

  if (variant === 'full') {
    return (
      <span
        className={`brand-logo-frame relative block overflow-hidden shrink-0 aspect-[8/3] rounded-lg border border-[#4D422B]/80 bg-[#0B0A07] shadow-[0_4px_16px_rgba(0,0,0,0.45)] select-none ${className}`}
      >
        <img
          src={ASSETS.brandLogo}
          alt="Logo graficzne DCD DilloCrocodillo"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="brand-logo-blend w-full h-full object-contain object-center bg-[#0B0A07] p-0.5 pointer-events-none"
        />
      </span>
    );
  }

  return (
    <span
      className={`brand-logo-frame relative inline-block overflow-hidden shrink-0 h-11 w-[118px] rounded-lg border border-[#DFB85B]/45 bg-[#0B0A07] shadow-[0_2px_12px_rgba(223,184,91,0.18)] select-none ${className}`}
    >
      <img
        src={ASSETS.brandLogo}
        alt="DCD DilloCrocodillo"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="brand-logo-blend w-full h-full object-contain object-center bg-[#0B0A07] p-0.5 pointer-events-none"
      />
    </span>
  );
};

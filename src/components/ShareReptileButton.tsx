import React, { useState } from 'react';
import { Check, Share2 } from 'lucide-react';
import { useApp } from '../context/AppContext';
import type { Reptile } from '../types';

interface ShareReptileButtonProps {
  reptile: Reptile;
  size?: 'xs' | 'sm' | 'md';
  showLabel?: boolean;
  className?: string;
}

export const ShareReptileButton: React.FC<ShareReptileButtonProps> = ({
  reptile,
  size = 'sm',
  showLabel = false,
  className = '',
}) => {
  const { pushToast } = useApp();
  const [copied, setCopied] = useState(false);

  const handleShare = async (e: React.MouseEvent<HTMLButtonElement>) => {
    e.preventDefault();
    e.stopPropagation();

    const origin = typeof window !== 'undefined' ? window.location.origin : '';
    const shareUrl = `${origin}/?reptile=${encodeURIComponent(reptile.code)}`;
    const shareTitle = `${reptile.name} (${reptile.speciesPl}) — DCD · DilloCrocodillo`;
    const shareText = `Zobacz osobnika ${reptile.name} (${reptile.speciesPl}, ${reptile.speciesLatin}) · ${reptile.institutionName}, ${reptile.country} [${reptile.citesStatus}]`;

    if (typeof navigator !== 'undefined' && typeof navigator.share === 'function') {
      try {
        await navigator.share({
          title: shareTitle,
          text: shareText,
          url: shareUrl,
        });
        setCopied(true);
        window.setTimeout(() => setCopied(false), 2000);
        return;
      } catch (err) {
        if (err instanceof Error && err.name === 'AbortError') {
          return;
        }
      }
    }

    try {
      await navigator.clipboard.writeText(`${shareText}\n${shareUrl}`);
      setCopied(true);
      pushToast(
        `Udostępniono osobnika: ${reptile.name}`,
        `Skopiowano link i wizytówkę (${reptile.code}) do schowka.`,
        'success'
      );
      window.setTimeout(() => setCopied(false), 2000);
    } catch {
      pushToast(`Link do osobnika ${reptile.name}`, shareUrl, 'info');
    }
  };

  const sizeClasses =
    size === 'xs'
      ? 'p-1.5 text-[11px]'
      : size === 'md'
      ? 'px-3 py-2 text-xs'
      : 'px-2.5 py-1.5 text-xs';

  const iconSize = size === 'xs' ? 'w-3.5 h-3.5' : 'w-3.5 h-3.5';

  return (
    <button
      type="button"
      onClick={(e) => void handleShare(e)}
      aria-label={`Udostępnij osobnika ${reptile.name}`}
      title={`Szybkie udostępnianie: ${reptile.name} (${reptile.code})`}
      className={`inline-flex items-center justify-center gap-1.5 rounded-lg border transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
        copied
          ? 'bg-[#182115] border-[#10B981]/70 text-[#10B981]'
          : 'bg-[#15120C] border-[#332C1D] text-[#E4CA86] hover:border-[#DFB85B] hover:text-[#DFB85B]'
      } ${sizeClasses} ${className}`}
    >
      {copied ? <Check className={iconSize} /> : <Share2 className={iconSize} />}
      {showLabel && <span>{copied ? 'Skopiowano' : 'Udostępnij'}</span>}
    </button>
  );
};

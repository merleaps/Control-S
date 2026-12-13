import { useEffect, useState } from 'react';
import { ArrowLeftRight } from 'lucide-react';
import { CATEGORY_LABELS, type ItemCategory } from '../lib/validation';

interface ItemImageProps {
  src: string;
  alt: string;
  category: ItemCategory;
  className?: string;
}

export function ItemImage({ src, alt, category, className = '' }: ItemImageProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        className={`w-full h-full bg-[#EEF1F4] flex flex-col items-center justify-center p-6 text-center select-none ${className}`}
        role="img"
        aria-label={alt}
      >
        <div className="w-12 h-12 rounded-lg bg-white border border-[#DFE4EA] flex items-center justify-center mb-3 text-[#1A3147]">
          <ArrowLeftRight className="w-5 h-5" />
        </div>
        <span className="text-xs font-medium text-[#526273]">
          {CATEGORY_LABELS[category]}
        </span>
        <span className="text-sm font-semibold text-[#142333] mt-1 line-clamp-2 max-w-[200px]">
          {alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`w-full h-full object-cover ${className}`}
    />
  );
}

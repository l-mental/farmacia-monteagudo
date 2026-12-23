import React, { useEffect, useState } from 'react';
import { Package, Pill } from 'lucide-react';

interface ProductThumbnailProps {
  src?: string;
  alt: string;
  size?: 'xs' | 'sm' | 'md' | 'lg';
  isBox?: boolean;
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<ProductThumbnailProps['size']>, string> = {
  xs: 'h-9 w-9 rounded-lg',
  sm: 'h-11 w-11 rounded-lg',
  md: 'h-12 w-12 rounded-lg',
  lg: 'h-20 w-20 sm:h-24 sm:w-24 rounded-xl',
};

const ICON_CLASSES: Record<NonNullable<ProductThumbnailProps['size']>, string> = {
  xs: 'h-4 w-4',
  sm: 'h-5 w-5',
  md: 'h-5 w-5',
  lg: 'h-8 w-8',
};

export const ProductThumbnail: React.FC<ProductThumbnailProps> = ({
  src,
  alt,
  size = 'sm',
  isBox = false,
  className = '',
}) => {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  const cleanSrc = (src || '').trim();
  const hasImage = cleanSrc.length > 0 && !failed;
  const Icon = isBox ? Package : Pill;

  return (
    <div
      className={`relative flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 dark:border-slate-700 bg-slate-100 dark:bg-slate-800 ${SIZE_CLASSES[size]} ${className}`}
    >
      {hasImage ? (
        <img
          src={cleanSrc}
          alt={alt}
          loading="lazy"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      ) : (
        <Icon
          className={`${ICON_CLASSES[size]} text-slate-400 dark:text-slate-500`}
          aria-hidden="true"
        />
      )}
    </div>
  );
};

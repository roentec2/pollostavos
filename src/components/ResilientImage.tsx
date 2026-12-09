import { useState } from 'react';
import { Flame } from 'lucide-react';

interface ResilientImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function ResilientImage({
  src,
  alt,
  className = 'w-full h-full object-cover',
  fallbackLabel,
}: ResilientImageProps) {
  const [hasError, setHasError] = useState(false);

  if (hasError || !src) {
    return (
      <div
        className="w-full h-full bg-gradient-to-br from-warm-creamy-surface via-secondary-fixed/50 to-primary-fixed/40 flex flex-col items-center justify-center p-3 text-center"
        role="img"
        aria-label={alt}
      >
        <div className="w-10 h-10 rounded-full bg-flame-red/10 text-flame-red flex items-center justify-center mb-1.5">
          <Flame className="w-5 h-5" />
        </div>
        <span className="font-headline text-xs font-bold text-charcoal-black line-clamp-2">
          {fallbackLabel || alt}
        </span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      referrerPolicy="no-referrer"
      onError={() => setHasError(true)}
      className={className}
    />
  );
}

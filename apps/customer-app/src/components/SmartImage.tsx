import { useState } from 'react';

interface SmartImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackGradient?: string;
}

export function SmartImage({
  src,
  alt,
  className = 'h-full w-full object-cover',
  fallbackGradient = 'from-blue-100 via-indigo-50 to-slate-100',
}: SmartImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        role="img"
        aria-label={alt}
        className={`flex h-full w-full items-center justify-center bg-gradient-to-br ${fallbackGradient} p-4 text-center`}
      >
        <span className="text-xs font-semibold text-slate-500">{alt}</span>
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={alt}
      loading="lazy"
      onError={() => setFailed(true)}
      className={className}
    />
  );
}


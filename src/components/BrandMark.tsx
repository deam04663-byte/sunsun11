import { useState } from 'react';
import { Shirt } from 'lucide-react';
import { isSafeImageUrl } from '../types';

export function SunsunLogoMark({ className = 'w-7 h-7' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 36 36"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <circle cx="18" cy="18" r="16.5" fill="#F3EDE3" stroke="#5C4033" strokeWidth="1.4" />
      <circle cx="18" cy="18" r="6" fill="#4A7B9D" fillOpacity="0.18" stroke="#5C4033" strokeWidth="1.5" />
      <path
        d="M18 5.5V9.5M18 26.5V30.5M5.5 18H9.5M26.5 18H30.5M9.16 9.16L12 12M24 24L26.84 26.84M26.84 9.16L24 12M12 24L9.16 26.84"
        stroke="#5C4033"
        strokeWidth="1.5"
        strokeLinecap="round"
      />
      <circle cx="18" cy="18" r="2.2" fill="#4A7B9D" />
    </svg>
  );
}

interface SafeImageProps {
  src: string;
  alt: string;
  className?: string;
  fallbackLabel?: string;
}

export function SafeImage({ src, alt, className = '', fallbackLabel }: SafeImageProps) {
  const [failed, setFailed] = useState(false);
  const valid = isSafeImageUrl(src) && !failed;

  if (!valid) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-[#F3EDE3] via-[#FAF8F4] to-[#EBF3F8] text-[#6E5E54] p-4 ${className}`}
        role="img"
        aria-label={alt}
      >
        <Shirt className="w-8 h-8 stroke-[1.4] mb-2 text-[#5C4033]/70" />
        {fallbackLabel && (
          <span className="text-xs text-center line-clamp-2 max-w-[16ch]">{fallbackLabel}</span>
        )}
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
    />
  );
}

import { useState } from 'react';
import { CameraOff, MapPin } from 'lucide-react';

interface ReportImageProps {
  src: string | null;
  alt: string;
  category: string;
  className?: string;
}

export function ReportImage({
  src,
  alt,
  category,
  className = '',
}: ReportImageProps) {
  const [failed, setFailed] = useState(false);

  if (!src || failed) {
    return (
      <div
        className={`relative aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-200 flex flex-col items-center justify-center p-4 text-center ${className}`}
      >
        <div className="w-10 h-10 rounded-lg bg-white border border-slate-200 flex items-center justify-center mb-2 text-slate-400">
          {src ? (
            <CameraOff className="w-5 h-5" aria-hidden="true" />
          ) : (
            <MapPin className="w-5 h-5" aria-hidden="true" />
          )}
        </div>
        <p className="text-xs font-medium text-slate-600">{category}</p>
        <p className="text-[11px] text-slate-400 mt-0.5">
          {src ? 'Photo unavailable' : 'No photo attached'}
        </p>
      </div>
    );
  }

  return (
    <div
      className={`relative aspect-[4/3] w-full overflow-hidden bg-slate-100 border-b border-slate-200 ${className}`}
    >
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02]"
      />
    </div>
  );
}

import { useEffect, useState } from 'react';
import { getInitials } from '../utils/format';

interface AdminAvatarProps {
  src: string;
  name: string;
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
}

const SIZE_CLASSES: Record<NonNullable<AdminAvatarProps['size']>, string> = {
  sm: 'h-9 w-9 text-xs',
  md: 'h-12 w-12 text-sm',
  lg: 'h-16 w-16 text-lg',
  xl: 'h-20 w-20 text-xl',
};

export function AdminAvatar({
  src,
  name,
  size = 'md',
  className = '',
}: AdminAvatarProps) {
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [src]);

  if (!src || failed) {
    return (
      <div
        aria-label={name}
        className={`flex shrink-0 items-center justify-center rounded-full border-2 border-white bg-gradient-to-br from-[#F0FDF4] to-[#DCFCE7] font-display font-bold text-[#15803D] shadow-sm ring-1 ring-emerald-200/80 ${SIZE_CLASSES[size]} ${className}`}
      >
        {getInitials(name) || 'KM'}
      </div>
    );
  }

  return (
    <img
      src={src}
      alt={name}
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className={`shrink-0 rounded-full border-2 border-white object-cover object-top shadow-sm ring-1 ring-slate-200/80 ${SIZE_CLASSES[size]} ${className}`}
    />
  );
}

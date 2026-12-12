import React from 'react';
import { apiUrl } from '../../lib/socket';

interface BrandLogoViewProps {
  src: string;
  alt: string;
  className?: string;
}

export const BrandLogoView: React.FC<BrandLogoViewProps> = ({ src, alt, className = '' }) => {
  const resolvedSrc = src.startsWith('/api/') ? apiUrl(src) : src;
  return (
    <div
      className={`overflow-hidden rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#ffffff] flex items-center justify-center ${className}`}
    >
      <img
        src={resolvedSrc}
        alt={alt}
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};

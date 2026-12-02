import React from 'react';

interface BrandLogoViewProps {
  src: string;
  alt: string;
  className?: string;
}

export const BrandLogoView: React.FC<BrandLogoViewProps> = ({ src, alt, className = '' }) => {
  return (
    <div
      className={`overflow-hidden rounded-xl border border-[rgba(28,25,23,0.1)] bg-[#ffffff] flex items-center justify-center ${className}`}
    >
      <img
        src={src}
        alt={alt}
        className="w-full h-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};

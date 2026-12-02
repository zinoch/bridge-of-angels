import React, { useEffect, useState } from 'react';
import QRCode from 'qrcode';

interface QrCodeCardProps {
  url: string;
  size?: number;
}

export const QrCodeCard: React.FC<QrCodeCardProps> = ({ url, size = 156 }) => {
  const [svgMarkup, setSvgMarkup] = useState<string>('');

  useEffect(() => {
    let active = true;
    QRCode.toString(url, {
      type: 'svg',
      margin: 1,
      width: size,
      color: {
        dark: '#1c1917',
        light: '#ffffff',
      },
    })
      .then((svg) => {
        if (active) setSvgMarkup(svg);
      })
      .catch(() => {
        if (active) setSvgMarkup('');
      });

    return () => {
      active = false;
    };
  }, [url, size]);

  return (
    <div
      className="venture-card rounded-xl p-2.5 inline-flex items-center justify-center shrink-0"
      style={{ width: size + 20, height: size + 20 }}
      aria-label={`QR Code for ${url}`}
    >
      {svgMarkup ? (
        <div
          className="w-full h-full [&>svg]:w-full [&>svg]:h-full"
          dangerouslySetInnerHTML={{ __html: svgMarkup }}
        />
      ) : (
        <div className="w-full h-full bg-[#eae5dc] rounded-lg animate-pulse" />
      )}
    </div>
  );
};

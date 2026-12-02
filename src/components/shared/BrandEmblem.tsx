import React, { useEffect, useRef } from 'react';

interface BrandEmblemProps {
  size?: number;
  className?: string;
}

/**
 * Bridge of Angels emblem — drawn with HTML5 Canvas strokes (zero image assets),
 * Retina-aware via devicePixelRatio. A terracotta suspension arch over a champagne-gold deck.
 */
export const BrandEmblem: React.FC<BrandEmblemProps> = ({ size = 32, className = '' }) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = Math.round(size * dpr);
    canvas.height = Math.round(size * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, size, size);

    const s = size / 36;
    // Ceramic tile
    const r = 10 * s;
    ctx.beginPath();
    ctx.moveTo(r, 0);
    ctx.arcTo(size, 0, size, size, r);
    ctx.arcTo(size, size, 0, size, r);
    ctx.arcTo(0, size, 0, 0, r);
    ctx.arcTo(0, 0, size, 0, r);
    ctx.closePath();
    ctx.fillStyle = '#1c1917';
    ctx.fill();

    ctx.lineCap = 'round';
    // Cables
    ctx.strokeStyle = 'rgba(250,248,245,0.55)';
    ctx.lineWidth = 1.5 * s;
    [12.5, 18, 23.5].forEach((x) => {
      const top = x === 18 ? 13.6 : 17.2;
      ctx.beginPath();
      ctx.moveTo(x * s, top * s);
      ctx.lineTo(x * s, 24 * s);
      ctx.stroke();
    });
    // Arch
    ctx.strokeStyle = '#d96b43';
    ctx.lineWidth = 2.8 * s;
    ctx.beginPath();
    ctx.moveTo(6 * s, 24 * s);
    ctx.quadraticCurveTo(18 * s, 3.5 * s, 30 * s, 24 * s);
    ctx.stroke();
    // Deck
    ctx.strokeStyle = '#c8963e';
    ctx.lineWidth = 2.4 * s;
    ctx.beginPath();
    ctx.moveTo(7.5 * s, 25 * s);
    ctx.lineTo(28.5 * s, 25 * s);
    ctx.stroke();
  }, [size]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={`shrink-0 ${className}`}
      style={{ width: size, height: size }}
    />
  );
};

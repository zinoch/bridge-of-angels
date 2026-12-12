import React, { useCallback, useEffect, useImperativeHandle, useRef, useState } from 'react';
import { Eraser, Paintbrush, RotateCcw, Trash2 } from 'lucide-react';
import { useI18n } from '../../lib/i18nContext';
import { sfx } from '../../lib/audio';

export interface LogoCanvasHandle {
  exportPng: () => string;
  hasStrokes: () => boolean;
}

interface Stroke {
  points: Array<{ x: number; y: number }>;
  color: string;
  size: number;
  isEraser: boolean;
}

// Logical drawing coordinate space (aspect 3:2) scaled crisply by devicePixelRatio
const LOGICAL_WIDTH = 480;
const LOGICAL_HEIGHT = 320;

const INK_PALETTE = [
  '#D96B43', // Terracotta Coral
  '#E89265', // Warm Apricot
  '#B34B28', // Burnt Sienna
  '#C8963E', // Champagne Gold
  '#1C1917', // Deep Warm Charcoal
  '#6E4B3A', // Warm Espresso
  '#3F6A5D', // Sage Pine
  '#3B556E', // Bay Slate
  '#FAF8F5', // Ivory Chalk
];

const BG_TINTS = [
  { id: 'ceramic', color: '#FFFFFF' },
  { id: 'ivory', color: '#FAF8F5' },
  { id: 'linen', color: '#F3EFE8' },
  { id: 'charcoal', color: '#1C1917' },
];

const BRUSH_SIZES = [3, 7, 13, 20];

export const LogoCanvasStudio = React.forwardRef<LogoCanvasHandle, { onChange?: () => void }>(
  ({ onChange }, ref) => {
    const { t } = useI18n();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);
    const dprRef = useRef<number>(1);
    const [inkColor, setInkColor] = useState('#D96B43');
    const [bgColor, setBgColor] = useState('#FFFFFF');
    const [brushSize, setBrushSize] = useState(7);
    const [tool, setTool] = useState<'brush' | 'eraser'>('brush');
    const [strokes, setStrokes] = useState<Stroke[]>([]);
    const activeStrokeRef = useRef<Stroke | null>(null);

    const redraw = useCallback((allStrokes: Stroke[], background: string) => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const dpr = Math.min(3, Math.max(1, window.devicePixelRatio || 1));
      dprRef.current = dpr;

      const targetW = Math.round(LOGICAL_WIDTH * dpr);
      const targetH = Math.round(LOGICAL_HEIGHT * dpr);
      if (canvas.width !== targetW || canvas.height !== targetH) {
        canvas.width = targetW;
        canvas.height = targetH;
      }

      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.save();
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.fillStyle = background;
      ctx.fillRect(0, 0, LOGICAL_WIDTH, LOGICAL_HEIGHT);

      for (const stroke of allStrokes) {
        if (stroke.points.length === 0) continue;
        ctx.beginPath();
        ctx.lineCap = 'round';
        ctx.lineJoin = 'round';
        ctx.lineWidth = stroke.size;
        ctx.strokeStyle = stroke.isEraser ? background : stroke.color;

        const pts = stroke.points;
        if (pts.length === 1) {
          ctx.fillStyle = stroke.isEraser ? background : stroke.color;
          ctx.arc(pts[0].x, pts[0].y, stroke.size / 2, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.moveTo(pts[0].x, pts[0].y);
          for (let i = 1; i < pts.length - 1; i++) {
            const midX = (pts[i].x + pts[i + 1].x) / 2;
            const midY = (pts[i].y + pts[i + 1].y) / 2;
            ctx.quadraticCurveTo(pts[i].x, pts[i].y, midX, midY);
          }
          const last = pts[pts.length - 1];
          ctx.lineTo(last.x, last.y);
          ctx.stroke();
        }
      }
      ctx.restore();
    }, []);

    useEffect(() => {
      redraw(strokes, bgColor);
    }, [strokes, bgColor, redraw]);

    useImperativeHandle(ref, () => ({
      exportPng: () => {
        const canvas = canvasRef.current;
        if (!canvas) return '';
        // Export at crisp 600x400 (instead of raw 3x 1440x960 lossless PNG) so 15-player rooms stay ultra-fast
        const EXPORT_W = 600;
        const EXPORT_H = 400;
        const off = document.createElement('canvas');
        off.width = EXPORT_W;
        off.height = EXPORT_H;
        const offCtx = off.getContext('2d');
        if (!offCtx) return canvas.toDataURL('image/png');
        offCtx.fillStyle = bgColor;
        offCtx.fillRect(0, 0, EXPORT_W, EXPORT_H);
        offCtx.drawImage(canvas, 0, 0, EXPORT_W, EXPORT_H);
        const webp = off.toDataURL('image/webp', 0.86);
        if (webp.startsWith('data:image/webp')) return webp;
        return off.toDataURL('image/png');
      },
      hasStrokes: () => strokes.length > 0,
    }));

    const getCanvasPoint = (e: React.PointerEvent<HTMLCanvasElement>) => {
      const canvas = canvasRef.current!;
      const rect = canvas.getBoundingClientRect();
      return {
        x: ((e.clientX - rect.left) / rect.width) * LOGICAL_WIDTH,
        y: ((e.clientY - rect.top) / rect.height) * LOGICAL_HEIGHT,
      };
    };

    const handlePointerDown = (e: React.PointerEvent<HTMLCanvasElement>) => {
      e.preventDefault();
      e.currentTarget.setPointerCapture(e.pointerId);
      const pt = getCanvasPoint(e);
      const nextStroke: Stroke = {
        points: [pt],
        color: inkColor,
        size: tool === 'eraser' ? Math.max(14, brushSize * 1.8) : brushSize,
        isEraser: tool === 'eraser',
      };
      activeStrokeRef.current = nextStroke;
      redraw([...strokes, nextStroke], bgColor);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLCanvasElement>) => {
      if (!activeStrokeRef.current) return;
      e.preventDefault();
      const pt = getCanvasPoint(e);
      activeStrokeRef.current.points.push(pt);
      redraw([...strokes, activeStrokeRef.current], bgColor);
    };

    const finishStroke = () => {
      if (!activeStrokeRef.current) return;
      const finished = activeStrokeRef.current;
      activeStrokeRef.current = null;
      setStrokes((prev) => [...prev.slice(-29), finished]);
      onChange?.();
    };

    return (
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-bold text-[#6e675f]">{t.branding.drawLogo}</span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                setTool('brush');
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                tool === 'brush'
                  ? 'bg-[#d96b43] text-white border-[#d96b43]'
                  : 'bg-[#f3efe8] text-[#1c1917] border-[rgba(28,25,23,0.12)]'
              }`}
            >
              <Paintbrush className="w-3.5 h-3.5" />
              {t.branding.brush}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                setTool('eraser');
              }}
              className={`inline-flex items-center gap-1 rounded-xl px-2.5 py-1.5 text-xs font-semibold border transition cursor-pointer ${
                tool === 'eraser'
                  ? 'bg-[#1c1917] text-white border-[#1c1917]'
                  : 'bg-[#f3efe8] text-[#1c1917] border-[rgba(28,25,23,0.12)]'
              }`}
            >
              <Eraser className="w-3.5 h-3.5" />
              {t.branding.eraser}
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                setStrokes((prev) => prev.slice(0, -1));
              }}
              disabled={strokes.length === 0}
              className="inline-flex items-center justify-center rounded-xl p-1.5 border border-[rgba(28,25,23,0.12)] bg-[#f3efe8] text-[#1c1917] disabled:opacity-30 cursor-pointer"
              title={t.branding.undo}
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                sfx.tick();
                setStrokes([]);
              }}
              disabled={strokes.length === 0}
              className="inline-flex items-center justify-center rounded-xl p-1.5 border border-[rgba(28,25,23,0.12)] bg-[#f3efe8] text-[#d96b43] disabled:opacity-30 cursor-pointer"
              title={t.branding.clear}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        <div className="rounded-2xl overflow-hidden border border-[rgba(28,25,23,0.12)] bg-white shadow-inner">
          <canvas
            id="logo-draw-canvas"
            ref={canvasRef}
            width={LOGICAL_WIDTH}
            height={LOGICAL_HEIGHT}
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={finishStroke}
            onPointerCancel={finishStroke}
            style={{ touchAction: 'none', overscrollBehavior: 'contain' }}
            className="draw-surface w-full aspect-[48/32] block touch-none cursor-crosshair"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 bg-[#f3efe8] border border-[rgba(28,25,23,0.08)] rounded-xl p-2">
          <div className="flex items-center gap-1.5">
            {INK_PALETTE.map((c) => (
              <button
                key={c}
                type="button"
                onClick={() => {
                  sfx.tick();
                  setInkColor(c);
                  setTool('brush');
                }}
                className={`w-6 h-6 rounded-full border-2 transition cursor-pointer ${
                  inkColor === c && tool === 'brush'
                    ? 'scale-110 border-[#d96b43] ring-2 ring-[#d96b43]/30'
                    : 'border-[rgba(28,25,23,0.16)]'
                }`}
                style={{ backgroundColor: c }}
                aria-label={`Ink ${c}`}
              />
            ))}
          </div>

          <div className="flex items-center gap-1">
            {BRUSH_SIZES.map((sz) => (
              <button
                key={sz}
                type="button"
                onClick={() => {
                  sfx.tick();
                  setBrushSize(sz);
                }}
                className={`w-7 h-7 rounded-lg border flex items-center justify-center cursor-pointer ${
                  brushSize === sz
                    ? 'border-[#d96b43] bg-[#d96b43]/12'
                    : 'border-[rgba(28,25,23,0.1)] bg-white'
                }`}
                aria-label={`Brush size ${sz}`}
              >
                <span
                  className="rounded-full bg-[#1c1917]"
                  style={{ width: Math.min(14, sz + 2), height: Math.min(14, sz + 2) }}
                />
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 border-l border-[rgba(28,25,23,0.12)] pl-2">
            <span className="text-[10px] font-semibold text-[#6e675f] mr-0.5">
              {t.branding.bgTint}
            </span>
            {BG_TINTS.map((tint) => (
              <button
                key={tint.id}
                type="button"
                onClick={() => {
                  sfx.tick();
                  setBgColor(tint.color);
                }}
                className={`w-5 h-5 rounded border cursor-pointer ${
                  bgColor === tint.color
                    ? 'border-[#d96b43] ring-2 ring-[#d96b43]/25'
                    : 'border-[rgba(28,25,23,0.2)]'
                }`}
                style={{ backgroundColor: tint.color }}
                aria-label={`Canvas ${tint.id}`}
              />
            ))}
          </div>
        </div>
      </div>
    );
  },
);
LogoCanvasStudio.displayName = 'LogoCanvasStudio';

import { useEffect, useMemo, useRef } from 'react';
import { generatePlate, type Mask, type PlateSpec } from '../logic/plate';

/**
 * Browser-only: rasterise a digit with the system font on an offscreen canvas and use its alpha channel as the
 * figure mask (unit plate coordinates). Masks are cached per digit.
 */
const maskCache = new Map<number, Mask>();

export function digitMask(digit: number): Mask {
  const hit = maskCache.get(digit);
  if (hit) return hit;
  const S = 128;
  const c = document.createElement('canvas');
  c.width = S;
  c.height = S;
  const ctx = c.getContext('2d', { willReadFrequently: true });
  if (!ctx) return () => false;
  ctx.fillStyle = '#000';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'alphabetic';
  ctx.font = `bold ${Math.round(S * 0.92)}px system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif`;
  const text = String(digit);
  const m = ctx.measureText(text);
  // centre the glyph's ink box vertically
  ctx.fillText(text, S / 2, S / 2 + (m.actualBoundingBoxAscent - m.actualBoundingBoxDescent) / 2);
  const alpha = ctx.getImageData(0, 0, S, S).data;
  const mask: Mask = (x, y) => {
    const px = Math.floor(((x + 1) / 2) * S);
    const py = Math.floor(((y + 1) / 2) * S);
    if (px < 0 || py < 0 || px >= S || py >= S) return false;
    return alpha[(py * S + px) * 4 + 3] > 127;
  };
  maskCache.set(digit, mask);
  return mask;
}

/** Plate face colour between the dots (a physically meaningful literal, like printed plates' paper). */
const PAPER = '#efe9dc';

/** Renders one pseudo-isochromatic plate on a canvas (HiDPI aware, redrawn on resize). */
export function Plate({ spec, label, className = '' }: { spec: PlateSpec; label: string; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const plate = useMemo(() => generatePlate(spec, digitMask(spec.digit)), [spec]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const draw = () => {
      const size = canvas.clientWidth || 300;
      const dpr = window.devicePixelRatio || 1;
      canvas.width = Math.round(size * dpr);
      canvas.height = Math.round(size * dpr);
      const ctx = canvas.getContext('2d');
      if (!ctx) return;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const R = size / 2;
      ctx.clearRect(0, 0, size, size);
      ctx.fillStyle = PAPER;
      ctx.beginPath();
      ctx.arc(R, R, R, 0, 2 * Math.PI);
      ctx.fill();
      plate.dots.forEach((d, i) => {
        ctx.fillStyle = plate.fills[i];
        ctx.beginPath();
        ctx.arc(R + d.x * R, R + d.y * R, d.r * R, 0, 2 * Math.PI);
        ctx.fill();
      });
    };
    draw();
    if (typeof ResizeObserver === 'undefined') return;
    let last = canvas.clientWidth;
    const ro = new ResizeObserver(() => {
      if (canvas.clientWidth !== last) {
        last = canvas.clientWidth;
        draw();
      }
    });
    ro.observe(canvas);
    return () => ro.disconnect();
  }, [plate]);

  return <canvas ref={ref} className={`color-plate ${className}`} role="img" aria-label={label} />;
}

import React, { useEffect, useRef } from 'react';
import {
  drawMarketingFrame,
  VideoAspect,
  VideoScript,
  VideoStyle,
} from '../engine/VideoGenerator';
import { ProductItem } from '../store/businessStore';

interface VideoPreviewCanvasProps {
  product: ProductItem;
  companyName: string;
  style: VideoStyle;
  aspect: VideoAspect;
  script: VideoScript;
  className?: string;
}

export const VideoPreviewCanvas: React.FC<VideoPreviewCanvasProps> = ({
  product,
  companyName,
  style,
  aspect,
  script,
  className = '',
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const width = aspect === '9:16' ? 360 : 640;
    const height = aspect === '9:16' ? 640 : 360;
    canvas.width = width;
    canvas.height = height;

    const durationMs = 9000;
    const startTs = performance.now();
    let rafId = 0;

    const loop = (now: number) => {
      const elapsed = (now - startTs) % durationMs;
      const progress = elapsed / durationMs;
      const t = elapsed / 1000;
      drawMarketingFrame(ctx, width, height, product, companyName, style, script, progress, t);
      rafId = window.requestAnimationFrame(loop);
    };
    rafId = window.requestAnimationFrame(loop);
    return () => window.cancelAnimationFrame(rafId);
  }, [product, companyName, style, aspect, script]);

  return (
    <canvas
      ref={canvasRef}
      className={`rounded-xl shadow-2xl border border-slate-700 ${className}`}
    />
  );
};

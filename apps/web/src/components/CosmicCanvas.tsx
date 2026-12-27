'use client';

import { useEffect, useRef } from 'react';

interface CosmicCanvasProps {
  mode: 'cosmic' | 'parchment';
  warping: boolean;
}

interface Star {
  x: number;
  y: number;
  r: number;
  alpha: number;
  speed: number;
}

export function CosmicCanvas({ mode, warping }: CosmicCanvasProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animId = 0;
    const start = performance.now();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);

    const stars: Star[] = Array.from({ length: 130 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.6 + Math.random() * 1.6,
      alpha: 0.25 + Math.random() * 0.65,
      speed: 0.00012 + Math.random() * 0.00025,
    }));

    const planets = [
      { radius: 68, size: 3.2, speed: 0.0007, phase: 0.4, color: '#d4af37' },
      { radius: 112, size: 4.5, speed: 0.00045, phase: 2.1, color: '#e07a5f' },
      { radius: 162, size: 5.2, speed: 0.0003, phase: 4.3, color: '#64dfdf' },
      { radius: 218, size: 3.8, speed: 0.00018, phase: 1.5, color: '#f4d35e' },
    ];

    const render = (now: number) => {
      const w = Math.max(1, window.innerWidth);
      const h = Math.max(1, window.innerHeight);
      const cx = w * 0.5;
      const cy = h * 0.42;
      const elapsed = Math.max(0, (now - start) / 1000);

      const bang = Math.min(1, elapsed / 1.4);
      const easeBang = 1 - Math.pow(1 - bang, 3);

      ctx.clearRect(0, 0, w, h);

      if (mode === 'parchment') {
        ctx.fillStyle = '#fdfbf7';
        ctx.fillRect(0, 0, w, h);
        ctx.strokeStyle = 'rgba(138, 102, 34, 0.14)';
        ctx.lineWidth = 1;
        for (const p of planets) {
          const r = Math.max(1, p.radius * 0.85);
          ctx.beginPath();
          ctx.arc(cx, cy, r, 0, Math.PI * 2);
          ctx.stroke();
        }
        animId = requestAnimationFrame(render);
        return;
      }

      const bg = ctx.createRadialGradient(cx, cy, 10, cx, cy, Math.max(20, Math.max(w, h) * 0.75));
      bg.addColorStop(0, warping ? '#1e2558' : '#111633');
      bg.addColorStop(0.55, '#090d1f');
      bg.addColorStop(1, '#040611');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, w, h);

      for (const s of stars) {
        const sx = ((s.x + elapsed * s.speed * (warping ? 18 : 1)) % 1) * w;
        const sy = s.y * h;
        ctx.fillStyle = `rgba(248, 244, 232, ${s.alpha * (warping ? 0.95 : 0.75)})`;
        ctx.beginPath();
        ctx.arc(sx, sy, Math.max(0.5, s.r), 0, Math.PI * 2);
        ctx.fill();
      }

      if (bang < 1) {
        const shockRadius = Math.max(1, 24 + easeBang * Math.min(w, h) * 0.45);
        ctx.strokeStyle = `rgba(232, 195, 92, ${(1 - bang) * 0.65})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath();
        ctx.arc(cx, cy, shockRadius, 0, Math.PI * 2);
        ctx.stroke();
      }

      const scale = Math.min(w, h) < 640 ? 0.65 : 1;
      for (const p of planets) {
        const r = Math.max(1, p.radius * scale * (0.35 + 0.65 * easeBang));
        ctx.strokeStyle = warping
          ? 'rgba(232, 195, 92, 0.32)'
          : 'rgba(232, 195, 92, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx, cy, r, 0, Math.PI * 2);
        ctx.stroke();

        const angle = p.phase + now * p.speed * (warping ? 4.5 : 1);
        const px = cx + Math.cos(angle) * r;
        const py = cy + Math.sin(angle) * r;

        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(px, py, Math.max(1, p.size * scale), 0, Math.PI * 2);
        ctx.fill();
      }

      const sunRadius = Math.max(2, 38 * scale);
      const sunGlow = ctx.createRadialGradient(cx, cy, 2, cx, cy, sunRadius);
      sunGlow.addColorStop(0, 'rgba(255, 236, 179, 0.95)');
      sunGlow.addColorStop(0.5, 'rgba(212, 175, 55, 0.35)');
      sunGlow.addColorStop(1, 'rgba(212, 175, 55, 0)');
      ctx.fillStyle = sunGlow;
      ctx.beginPath();
      ctx.arc(cx, cy, sunRadius, 0, Math.PI * 2);
      ctx.fill();

      animId = requestAnimationFrame(render);
    };

    animId = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(animId);
      window.removeEventListener('resize', resize);
    };
  }, [mode, warping]);

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 h-full w-full transition-opacity duration-500"
    />
  );
}

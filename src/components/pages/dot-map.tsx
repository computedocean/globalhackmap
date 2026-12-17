"use client";

import { useEffect, useRef } from "react";

import landDots from "@/data/geo/land-dots.json";
import { MARK_COLOR, type MapView, type MarkKind, type Marker, project } from "@/lib/og/map";
import { cn } from "@/lib/utils";

const DOTS = landDots as [number, number][];
const DOT = "#2a3341";
const DOT_LIT = "#4f5a6a";
const MARK_ORDER: MarkKind[] = ["outage", "claimed", "disputed", "precautionary", "reported", "confirmed"];

function mix(a: string, b: string, t: number): string {
  const channel = (hex: string, i: number) => parseInt(hex.slice(1 + i * 2, 3 + i * 2), 16);
  const r = Math.round(channel(a, 0) + (channel(b, 0) - channel(a, 0)) * t);
  const g = Math.round(channel(a, 1) + (channel(b, 1) - channel(a, 1)) * t);
  const bl = Math.round(channel(a, 2) + (channel(b, 2) - channel(a, 2)) * t);
  return `rgb(${r},${g},${bl})`;
}

function drawMarker(ctx: CanvasRenderingContext2D, kind: MarkKind, x: number, y: number, r: number) {
  const color = MARK_COLOR[kind];
  const stroke = Math.max(1.5, r * 0.36);
  const inner = r - stroke / 2;

  if (kind === "confirmed") {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.fill();
    return;
  }

  ctx.save();
  ctx.beginPath();
  ctx.arc(x, y, inner, 0, Math.PI * 2);
  ctx.strokeStyle = color;
  ctx.lineWidth = stroke;
  if (kind === "precautionary") ctx.setLineDash([r * 0.8, r * 0.64]);
  ctx.stroke();
  ctx.restore();

  if (kind === "reported") {
    ctx.beginPath();
    ctx.arc(x, y, inner, Math.PI * 0.5, Math.PI * 1.5);
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
  } else if (kind === "disputed") {
    const d = inner * 0.7;
    ctx.beginPath();
    ctx.moveTo(x - d, y + d);
    ctx.lineTo(x + d, y - d);
    ctx.strokeStyle = color;
    ctx.lineWidth = stroke;
    ctx.stroke();
  }
}

function drawDotMap(
  canvas: HTMLCanvasElement,
  view: MapView,
  markers: Marker[],
  focus?: { x: number; y: number; radius: number },
) {
  const rect = canvas.getBoundingClientRect();
  if (rect.width <= 0 || rect.height <= 0) return;

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const cw = Math.max(1, Math.round(rect.width * dpr));
  const ch = Math.max(1, Math.round(rect.height * dpr));
  if (canvas.width !== cw || canvas.height !== ch) {
    canvas.width = cw;
    canvas.height = ch;
  }

  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  // Match SVG preserveAspectRatio="xMidYMid slice"
  const scale = Math.max(rect.width / view.width, rect.height / view.height);
  const ox = (rect.width - view.width * scale) / 2;
  const oy = (rect.height - view.height * scale) / 2;

  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, cw, ch);
  ctx.setTransform(dpr * scale, 0, 0, dpr * scale, ox * dpr, oy * dpr);

  const r = Math.max(1.4, view.scale * 2.5 * 0.25);
  const lit: [number, number, string][] = [];

  // Batch all base land dots into a single path for sub-millisecond rendering.
  ctx.beginPath();
  for (let i = 0; i < DOTS.length; i++) {
    const [lon, lat] = DOTS[i];
    const [x, y] = project(view, lon, lat);
    if (x < -r || y < -r || x > view.width + r || y > view.height + r) continue;
    if (focus) {
      const t = Math.max(0, 1 - Math.hypot(x - focus.x, y - focus.y) / focus.radius);
      if (t > 0) {
        lit.push([x, y, mix(DOT, DOT_LIT, t * t)]);
        continue;
      }
    }
    ctx.moveTo(x + r, y);
    ctx.arc(x, y, r, 0, Math.PI * 2);
  }
  ctx.fillStyle = DOT;
  ctx.fill();

  for (let i = 0; i < lit.length; i++) {
    const [x, y, fill] = lit[i];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fillStyle = fill;
    ctx.fill();
  }

  const sorted = [...markers].sort((a, b) => MARK_ORDER.indexOf(a.kind) - MARK_ORDER.indexOf(b.kind));
  for (const marker of sorted) {
    const [x, y] = project(view, marker.lon, marker.lat);
    const size = marker.r ?? 5;
    if (x < -size * 3 || y < -size * 3 || x > view.width + size * 3 || y > view.height + size * 3) continue;
    if (marker.ring) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(x, y, size * 2.6, 0, Math.PI * 2);
      ctx.strokeStyle = MARK_COLOR[marker.kind];
      ctx.globalAlpha = 0.6;
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.restore();
    }
    drawMarker(ctx, marker.kind, x, y, size);
  }
}

/** Dot-matrix world map rendered on a crisp canvas client-side so pages do not serialize thousands of SVG circles. */
export function DotMap({
  view,
  markers,
  focus,
  label,
  className,
}: {
  view: MapView;
  markers: Marker[];
  focus?: { x: number; y: number; radius: number };
  label: string;
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const render = () => drawDotMap(canvas, view, markers, focus);
    render();
    if (typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(render);
    observer.observe(canvas);
    return () => observer.disconnect();
  }, [view, markers, focus]);

  return (
    <div role="img" aria-label={label} className={cn("relative overflow-hidden", className)}>
      <canvas ref={ref} className="block size-full" aria-hidden />
    </div>
  );
}

import type { FloorPlanLayout } from './layoutSchema';

/**
 * Rasterizes a sample FloorPlanLayout into a clean CAD PNG data URL
 * with recognizable architectural & vehicle silhouettes so "Scan with AI" works cleanly.
 */
export function rasterizeLayoutToPngDataUrl(layout: FloorPlanLayout): string {
  const width = 1000;
  const height = Math.round(1000 / Math.max(0.5, Math.min(2.0, layout.floorWidthM / layout.floorDepthM)));
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d')!;

  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, width, height);

  const sy = (v: number) => (v / 1000) * height;

  // Room labels
  ctx.fillStyle = '#475569';
  ctx.font = '600 18px sans-serif';
  ctx.textAlign = 'center';
  for (const r of layout.rooms) {
    ctx.fillText(r.name.toUpperCase(), r.x + r.width / 2, sy(r.y + r.depth / 2));
  }

  // Object silhouettes
  ctx.strokeStyle = '#1E293B';
  ctx.lineWidth = 2;
  for (const o of layout.objects) {
    if (o.visible === false || o.category === 'rug') continue;
    ctx.save();
    ctx.translate(o.x, sy(o.y));
    ctx.rotate((o.rotation * Math.PI) / 180);
    const dw = o.width;
    const dd = sy(o.depth);

    if (o.category === 'car') {
      const swap = dw > dd * 1.2;
      const cw = swap ? dd : dw;
      const cl = swap ? dw : dd;
      if (swap) ctx.rotate(-Math.PI / 2);
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-cw / 2 - 3, -cl * 0.34, 6, cl * 0.18);
      ctx.fillRect(cw / 2 - 3, -cl * 0.34, 6, cl * 0.18);
      ctx.fillRect(-cw / 2 - 3, cl * 0.16, 6, cl * 0.18);
      ctx.fillRect(cw / 2 - 3, cl * 0.16, 6, cl * 0.18);
      ctx.fillStyle = '#DCE4EC';
      ctx.fillRect(-cw / 2, -cl / 2, cw, cl);
      ctx.strokeRect(-cw / 2, -cl / 2, cw, cl);
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(-cw * 0.38, cl * 0.08, cw * 0.76, cl * 0.16);
      ctx.fillRect(-cw * 0.36, -cl * 0.28, cw * 0.72, cl * 0.12);
    } else if (o.category === 'pool') {
      ctx.fillStyle = '#BAE6FD';
      ctx.fillRect(-dw / 2, -dd / 2, dw, dd);
      ctx.strokeRect(-dw / 2, -dd / 2, dw, dd);
    } else if (o.category === 'tree' || o.category === 'plant') {
      ctx.fillStyle = '#BBF7D0';
      ctx.beginPath();
      ctx.arc(0, 0, Math.min(dw, dd) * 0.46, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
    } else {
      ctx.fillStyle =
        o.category === 'window'
          ? '#BAE6FD'
          : o.category === 'door' || o.category === 'garage_door'
            ? '#FDE68A'
            : '#F1F5F9';
      ctx.fillRect(-dw / 2, -dd / 2, dw, dd);
      ctx.strokeRect(-dw / 2, -dd / 2, dw, dd);
    }
    ctx.restore();
  }

  // Structural walls
  ctx.strokeStyle = '#0F172A';
  ctx.lineCap = 'square';
  for (const w of layout.walls) {
    ctx.lineWidth = w.exterior ? 14 : 9;
    ctx.beginPath();
    ctx.moveTo(w.x1, sy(w.y1));
    ctx.lineTo(w.x2, sy(w.y2));
    ctx.stroke();
  }

  // Overall dimensions
  ctx.fillStyle = '#0F172A';
  ctx.font = '500 16px monospace';
  ctx.fillText(`${layout.floorWidthM.toFixed(1)} m`, 500, 32);

  return canvas.toDataURL('image/png');
}

/**
 * Procedural city skyline renderer and 2027 particle dot-matrix sampler.
 * Creates the iconic illuminated golden skyscraper silhouette seen along the
 * horizon in the video, plus beacon lights and crisp typography targets.
 */

export interface BuildingDef {
  xFrac: number; // 0..1 relative to width
  wFrac: number; // width relative to width
  hFrac: number; // height relative to skyline max height
  tier?: number; // 0 = flat, 1 = setback, 2 = spire tower, 3 = sloped crown
  seed: number;
  beacon?: boolean;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Generates a rich layered skyline inspired by Chicago/NYC waterfront at night,
 * peaking gently near the center like the reference video.
 */
export function generateBuildings(): BuildingDef[] {
  const rng = mulberry32(20270101);
  const buildings: BuildingDef[] = [];

  // Background silhouette layer (slightly lower contrast, fills gaps)
  let x = -0.02;
  while (x < 1.04) {
    const w = 0.014 + rng() * 0.028;
    const distFromCenter = Math.abs(x + w / 2 - 0.52);
    const centerBoost = Math.max(0, 1 - distFromCenter * 2.1);
    const h = 0.18 + rng() * 0.34 + centerBoost * 0.34;
    buildings.push({
      xFrac: x,
      wFrac: w,
      hFrac: h,
      tier: rng() > 0.7 ? 1 : 0,
      seed: Math.floor(rng() * 1e6),
      beacon: rng() > 0.85 && h > 0.48,
    });
    x += w * (0.68 + rng() * 0.25);
  }

  // Hero iconic skyscrapers along the center waterfront
  const heroes: BuildingDef[] = [
    { xFrac: 0.06, wFrac: 0.032, hFrac: 0.42, tier: 1, seed: 101, beacon: true },
    { xFrac: 0.15, wFrac: 0.028, hFrac: 0.54, tier: 2, seed: 102, beacon: true },
    { xFrac: 0.26, wFrac: 0.036, hFrac: 0.48, tier: 1, seed: 103 },
    { xFrac: 0.34, wFrac: 0.042, hFrac: 0.62, tier: 1, seed: 104, beacon: true },
    { xFrac: 0.43, wFrac: 0.034, hFrac: 0.74, tier: 2, seed: 105, beacon: true },
    { xFrac: 0.495, wFrac: 0.042, hFrac: 0.92, tier: 2, seed: 106, beacon: true }, // Center tall spire
    { xFrac: 0.56, wFrac: 0.036, hFrac: 0.79, tier: 1, seed: 107, beacon: true },
    { xFrac: 0.63, wFrac: 0.034, hFrac: 0.66, tier: 3, seed: 108, beacon: true },
    { xFrac: 0.71, wFrac: 0.038, hFrac: 0.55, tier: 1, seed: 109 },
    { xFrac: 0.81, wFrac: 0.034, hFrac: 0.46, tier: 2, seed: 110, beacon: true },
    { xFrac: 0.90, wFrac: 0.038, hFrac: 0.38, tier: 0, seed: 111 },
  ];

  // Foreground waterfront mid-rises
  let fx = -0.01;
  while (fx < 1.03) {
    const w = 0.018 + rng() * 0.026;
    const distFromCenter = Math.abs(fx + w / 2 - 0.5);
    const boost = Math.max(0, 1 - distFromCenter * 2.3);
    const h = 0.1 + rng() * 0.22 + boost * 0.18;
    buildings.push({
      xFrac: fx,
      wFrac: w,
      hFrac: h,
      tier: rng() > 0.75 ? 1 : 0,
      seed: Math.floor(rng() * 1e6),
      beacon: false,
    });
    fx += w * (0.72 + rng() * 0.28);
  }

  return [...buildings.slice(0, Math.floor(buildings.length * 0.55)), ...heroes, ...buildings.slice(Math.floor(buildings.length * 0.55))];
}

/**
 * Renders the crisp illuminated skyline onto an offscreen canvas so we can
 * composite it and its shimmering water reflection at 60fps with zero lag.
 */
export function buildSkylineCanvas(
  width: number,
  maxSkylineHeight: number,
  buildings: BuildingDef[]
): HTMLCanvasElement {
  const off = document.createElement('canvas');
  off.width = Math.max(1, Math.floor(width));
  off.height = Math.max(1, Math.floor(maxSkylineHeight + 24));
  const ctx = off.getContext('2d');
  if (!ctx) return off;

  const baseY = off.height - 6;

  // Soft golden city horizon haze right behind the skyline
  const haze = ctx.createLinearGradient(0, baseY - maxSkylineHeight * 0.95, 0, baseY);
  haze.addColorStop(0, 'rgba(255, 190, 95, 0)');
  haze.addColorStop(0.65, 'rgba(255, 175, 80, 0.08)');
  haze.addColorStop(1, 'rgba(255, 195, 110, 0.22)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 0, off.width, off.height);

  for (const b of buildings) {
    const rng = mulberry32(b.seed);
    const bx = Math.round(b.xFrac * width);
    const bw = Math.max(8, Math.round(b.wFrac * width));
    const bh = Math.round(b.hFrac * maxSkylineHeight);
    const topY = baseY - bh;

    // Building dark glass silhouette
    const bodyGrad = ctx.createLinearGradient(bx, topY, bx, baseY);
    bodyGrad.addColorStop(0, '#090b17');
    bodyGrad.addColorStop(0.6, '#0d0e1a');
    bodyGrad.addColorStop(1, '#1a151b');
    ctx.fillStyle = bodyGrad;
    ctx.fillRect(bx, topY, bw, bh);

    // Subtle metallic rim highlight along rooftop edge
    ctx.fillStyle = 'rgba(255, 224, 150, 0.24)';
    ctx.fillRect(bx, topY, bw, 1.2);

    // Setback upper tier or spire crown
    if (b.tier === 1) {
      const tw = Math.max(4, Math.round(bw * 0.62));
      const th = Math.round(bh * 0.14);
      const tx = bx + Math.round((bw - tw) / 2);
      ctx.fillStyle = '#090b17';
      ctx.fillRect(tx, topY - th, tw, th + 1);
      ctx.fillStyle = 'rgba(255, 228, 170, 0.35)';
      ctx.fillRect(tx, topY - th, tw, 1.2);
      drawWindowGrid(ctx, tx + 1, topY - th + 3, tw - 2, th - 4, rng);
    } else if (b.tier === 2) {
      const tw = Math.max(4, Math.round(bw * 0.56));
      const th = Math.round(bh * 0.11);
      const tx = bx + Math.round((bw - tw) / 2);
      ctx.fillStyle = '#090b17';
      ctx.fillRect(tx, topY - th, tw, th + 1);
      ctx.fillStyle = 'rgba(255, 232, 180, 0.4)';
      ctx.fillRect(tx, topY - th, tw, 1.2);
      drawWindowGrid(ctx, tx + 1, topY - th + 2, tw - 2, th - 3, rng);

      // Spire antenna
      const sx = bx + bw / 2;
      const spireH = Math.round(maxSkylineHeight * (0.09 + rng() * 0.08));
      const spireGrad = ctx.createLinearGradient(sx, topY - th - spireH, sx, topY - th);
      spireGrad.addColorStop(0, 'rgba(255, 235, 195, 0.85)');
      spireGrad.addColorStop(1, 'rgba(255, 195, 115, 0.4)');
      ctx.strokeStyle = spireGrad;
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(sx, topY - th);
      ctx.lineTo(sx, topY - th - spireH);
      ctx.stroke();

      if (b.beacon) {
        drawBeacon(ctx, sx, topY - th - spireH);
      }
    } else if (b.tier === 3) {
      ctx.fillStyle = '#090b17';
      ctx.beginPath();
      ctx.moveTo(bx, topY);
      ctx.lineTo(bx + bw, topY);
      ctx.lineTo(bx + bw, topY - Math.round(bh * 0.12));
      ctx.closePath();
      ctx.fill();
      if (b.beacon) {
        drawBeacon(ctx, bx + bw - 1, topY - Math.round(bh * 0.12));
      }
    } else if (b.beacon) {
      drawBeacon(ctx, bx + bw / 2, topY - 1);
    }

    // Main facade lit window grid (warm gold, ivory, cream, soft amber)
    drawWindowGrid(ctx, bx + 2, topY + 4, bw - 4, bh - 8, rng);
  }

  // Waterfront promenade warm street lights
  const streetRng = mulberry32(8881);
  for (let px = 0; px < off.width; px += 4) {
    const r = streetRng();
    if (r > 0.35) {
      const alpha = 0.45 + streetRng() * 0.5;
      const isWarmWhite = streetRng() > 0.35;
      ctx.fillStyle = isWarmWhite
        ? `rgba(255, 238, 196, ${alpha})`
        : `rgba(255, 178, 72, ${alpha})`;
      const w = 1.5 + streetRng() * 2;
      ctx.fillRect(px, baseY - 2, w, 2.2);
    }
  }

  // Subtle shoreline reflection band
  const shore = ctx.createLinearGradient(0, baseY - 3, 0, off.height);
  shore.addColorStop(0, 'rgba(255, 218, 138, 0.45)');
  shore.addColorStop(1, 'rgba(255, 185, 85, 0)');
  ctx.fillStyle = shore;
  ctx.fillRect(0, baseY - 1, off.width, 7);

  return off;
}

function drawBeacon(ctx: CanvasRenderingContext2D, x: number, y: number) {
  const glow = ctx.createRadialGradient(x, y, 0.5, x, y, 5.5);
  glow.addColorStop(0, 'rgba(255, 120, 110, 1)');
  glow.addColorStop(0.45, 'rgba(255, 75, 65, 0.55)');
  glow.addColorStop(1, 'rgba(255, 60, 50, 0)');
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(x, y, 5.5, 0, Math.PI * 2);
  ctx.fill();
}

function drawWindowGrid(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  rng: () => number
) {
  if (w < 3 || h < 4) return;
  const colStep = w > 28 ? 4.2 : 3.2;
  const rowStep = 4.6;
  const cols = Math.floor(w / colStep);
  const rows = Math.floor(h / rowStep);
  const litDensity = 0.24 + rng() * 0.28;

  for (let r = 0; r < rows; r++) {
    // Occasional lit horizontal office band
    const bandLit = rng() > 0.88;
    for (let c = 0; c < cols; c++) {
      if (!bandLit && rng() > litDensity) continue;
      const wx = x + c * colStep + 0.5;
      const wy = y + r * rowStep + 0.5;
      const palette = rng();
      if (palette < 0.52) {
        ctx.fillStyle = `rgba(255, 224, 152, ${0.42 + rng() * 0.5})`; // warm amber gold
      } else if (palette < 0.82) {
        ctx.fillStyle = `rgba(255, 246, 224, ${0.4 + rng() * 0.45})`; // ivory white
      } else if (palette < 0.94) {
        ctx.fillStyle = `rgba(255, 178, 88, ${0.4 + rng() * 0.4})`; // deep amber
      } else {
        ctx.fillStyle = `rgba(182, 215, 255, ${0.28 + rng() * 0.3})`; // cool glass reflection
      }
      ctx.fillRect(wx, wy, Math.max(1.2, colStep * 0.52), 2.1);
    }
  }
}

export interface TargetPoint {
  x: number;
  y: number;
  size: number;
  twinkleOffset: number;
  tone: number; // 0 = bright cream, 1 = gold, 2 = warm amber
}

/**
 * Samples a dense golden mosaic of dots forming "2027" in bold display type,
 * centered at (cx, cy) with exact proportions matching the finale of the video.
 */
export function sampleTextTargets(
  text: string,
  cx: number,
  cy: number,
  width: number,
  fontSize: number
): TargetPoint[] {
  const off = document.createElement('canvas');
  const padX = Math.max(40, Math.round(fontSize * 0.6));
  const padY = Math.max(30, Math.round(fontSize * 0.45));
  off.width = Math.max(120, Math.min(Math.round(width), Math.round(fontSize * text.length * 0.92 + padX * 2)));
  off.height = Math.round(fontSize * 1.45 + padY);
  const ctx = off.getContext('2d');
  if (!ctx) return [];

  ctx.clearRect(0, 0, off.width, off.height);
  ctx.fillStyle = '#ffffff';
  ctx.font = `800 ${fontSize}px "Plus Jakarta Sans", Arial, sans-serif`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text, off.width / 2, off.height / 2);

  const img = ctx.getImageData(0, 0, off.width, off.height).data;
  const rng = mulberry32(2027);
  // Step tuned so we get ~1100–1700 crisp shimmering golden dots
  const step = Math.max(3, Math.round(fontSize / 26));
  const points: TargetPoint[] = [];

  for (let y = 0; y < off.height; y += step) {
    for (let x = 0; x < off.width; x += step) {
      const a = img[(y * off.width + x) * 4 + 3];
      if (a > 128) {
        const jx = (rng() - 0.5) * step * 0.65;
        const jy = (rng() - 0.5) * step * 0.65;
        points.push({
          x: cx + (x - off.width / 2) + jx,
          y: cy + (y - off.height / 2) + jy,
          size: 1.45 + rng() * 1.8,
          twinkleOffset: rng() * Math.PI * 2,
          tone: rng(),
        });
      }
    }
  }

  return points;
}

/**
 * Generates a delicate glowing heart silhouette matching frame 00:11 of the video.
 */
export function sampleHeartTargets(cx: number, cy: number, scale: number, count = 110): Array<{ x: number; y: number }> {
  const pts: Array<{ x: number; y: number }> = [];
  for (let i = 0; i < count; i++) {
    const t = (i / count) * Math.PI * 2;
    const hx = 16 * Math.pow(Math.sin(t), 3);
    const hy = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
    pts.push({
      x: cx + hx * scale,
      y: cy + hy * scale,
    });
  }
  return pts;
}

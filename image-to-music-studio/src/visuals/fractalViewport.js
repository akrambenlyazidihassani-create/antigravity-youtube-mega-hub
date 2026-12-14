import {
  buildDragonTyped,
  buildLevyTyped,
  buildKochTyped,
  buildHilbertTyped,
  getFractalTimelineState,
  easeInOutCubic,
  smoothFlow,
  evalCatmullRom,
} from '../math/fractalFoldMode.js';
import { getDragonSpec, buildDragonFamilyTyped } from '../math/dragonFamily.js';
import { renderExtraFractal } from './fractalGalleryRenderers.js';

// Exact permanent per-fold ink palette (matching the viral Short)
// Each fold spawns a NEW solid-colored copy while all previous folds keep their permanent colors!
const FOLD_GEN_COLORS_PAPER = [
  '#1a1918', // Fold 0: Charcoal Black
  '#8f2420', // Fold 1: Deep Crimson
  '#5d407a', // Fold 2: Plum Violet
  '#2f6b47', // Fold 3: Forest Green
  '#a62c4d', // Fold 4: Berry Magenta
  '#1f6473', // Fold 5: Deep Teal
  '#b57a1c', // Fold 6: Warm Ochre
  '#264b73', // Fold 7: Royal Navy
  '#8c3b24', // Fold 8: Terracotta
  '#3e6b35', // Fold 9: Moss Green
  '#7a2847', // Fold 10: Burgundy
  '#1d5466', // Fold 11: Slate Blue
  '#a86818', // Fold 12: Amber Gold
  '#9e2424', // Fold 13: Vermilion Red
  '#355c38', // Fold 14: Pine
  '#1e4a6b', // Fold 15: Midnight Blue
];

const FOLD_GEN_COLORS_NEON = [
  '#f8fafc', '#f43f5e', '#a855f7', '#4ade80',
  '#ec4899', '#2dd4bf', '#fbbf24', '#38bdf8',
  '#fb923c', '#818cf8', '#34d399', '#f472b6',
  '#60a5fa', '#facc15', '#22d3ee', '#c084fc',
];

const FOUR_DRAGON_COLORS_PAPER = [
  '#a82424', '#b57a1c', '#486c28', '#1e4a6b',
  '#5d407a', '#1f6473', '#8c3b24', '#7a2847',
];
const FOUR_DRAGON_COLORS_NEON = [
  '#f43f5e', '#fbbf24', '#4ade80', '#38bdf8',
  '#a855f7', '#2dd4bf', '#fb923c', '#f472b6',
];

/**
 * Strictly continuous screen-space stroke width (in 1080x1920 pixels) as a function of
 * continuous fold progress F = folds + smoothFlow(frac).
 * Guarantees 0.00% width jump across every fold boundary!
 */
export function continuousScreenLineW(F) {
  return Math.max(2.0, 24 * Math.pow(0.80, Math.max(0, F)));
}

/**
 * Build a world-space Path2D from packed Float32Array coordinates [startIdx..endIdx).
 */
function buildPath2DRange(xy, startIdx, endIdx) {
  const path = new Path2D();
  if (endIdx - startIdx < 2) return path;
  path.moveTo(xy[startIdx * 2], xy[startIdx * 2 + 1]);
  for (let i = startIdx + 1; i < endIdx; i++) {
    path.lineTo(xy[i * 2], xy[i * 2 + 1]);
  }
  return path;
}

/**
 * Ultra-smooth 60/120fps 1080x1920 Fractal Paper-Folding Renderer.
 *
 * Architecture for glass-smooth continuous motion with zero boundary pops:
 * 1. Pre-warmed world-space `Path2D` vector paths per fold (0..maxFolds):
 *    zero raster upscaling blur, 0% stroke-width jumps (`screenLineW(F) / activeScale`),
 *    and 100% geometric identity across every fold boundary.
 * 2. Continuous `smoothFlow(frac)` easing so rotational velocity never drops to 0 between folds.
 * 3. C1 Catmull-Rom spline camera glide (`evalCatmullRom`) for centroid and log-scale.
 * 4. Smooth opacity fades for drop-shadow (F = 0..7), pivot bullseye (F = 4..6),
 *    and multicolor -> 4-Dragon crimson cross-fade (`colorMix`).
 */
export class FractalFoldRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.canvas.width = 1080;
    this.canvas.height = 1920;
    this.ctx = canvas.getContext('2d');

    this.bgPaperCanvas = this.buildPaperBackdrop();
    this.bankCache = new Map();
    this.hilbertCache = new Map();
  }

  buildPaperBackdrop() {
    const c = document.createElement('canvas');
    c.width = 1080;
    c.height = 1920;
    const ctx = c.getContext('2d');
    ctx.fillStyle = '#f2ede1';
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = 'rgba(130, 118, 96, 0.065)';
    ctx.lineWidth = 1.2;
    for (let i = 0; i < 420; i++) {
      const x = (i * 197.3) % 1080;
      const y = (i * 311.7) % 1920;
      const a = (i * 1.618) % (Math.PI * 2);
      const len = 14 + (i % 24);
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len);
      ctx.stroke();
    }

    const vig = ctx.createRadialGradient(540, 960, 280, 540, 960, 1180);
    vig.addColorStop(0, 'rgba(255,255,255,0)');
    vig.addColorStop(1, 'rgba(160, 142, 112, 0.28)');
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, 1080, 1920);
    return c;
  }

  buildGeo(fractalId, folds, frac = 0) {
    const dSpec = getDragonSpec(fractalId);
    if (dSpec) return buildDragonFamilyTyped(dSpec, folds, frac);
    if (fractalId === 'levy') return buildLevyTyped(folds, frac);
    if (fractalId === 'koch') return buildKochTyped(folds, frac);
    if (fractalId === 'hilbert') return this.getHilbertGeo(Math.max(1, folds));
    return buildDragonTyped(folds, frac);
  }

  getHilbertGeo(order) {
    const ord = Math.max(1, Math.min(7, order));
    if (this.hilbertCache.has(ord)) return this.hilbertCache.get(ord);
    const geo = buildHilbertTyped(ord);
    this.hilbertCache.set(ord, geo);
    return geo;
  }

  /**
   * Pre-warms all Path2D geometry and camera splines on blueprint load so playback never stutters.
   */
  prewarm(bp) {
    if (!bp || bp.mode !== 'fractal') return;
    if (getDragonSpec(bp.fractalId) || bp.fractalId === 'levy' || bp.fractalId === 'koch') {
      this.getBank(bp);
    } else if (bp.fractalId === 'hilbert') {
      const maxOrd = Math.min(7, bp.maxFolds || 6);
      for (let o = 1; o <= maxOrd; o++) this.getHilbertGeo(o);
    }
  }

  /**
   * Draws a typed-array polyline directly (used for Lévy / Koch).
   */
  strokeSegmentRange(ctx, xy, startIdx, endIdx, scale, offX, offY, lineWidth, color) {
    if (endIdx - startIdx < 2) return;
    ctx.strokeStyle = color;
    ctx.lineWidth = lineWidth;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(offX + xy[startIdx * 2] * scale, offY + xy[startIdx * 2 + 1] * scale);
    for (let i = startIdx + 1; i < endIdx; i++) {
      ctx.lineTo(offX + xy[i * 2] * scale, offY + xy[i * 2 + 1] * scale);
    }
    ctx.stroke();
  }

  /**
   * Pre-builds the complete bank of Catmull-Rom camera splines AND world-space Path2D vector paths.
   */
  getBank(bp) {
    const key = `${bp.fractalId}-${bp.maxFolds}-${bp.theme}`;
    if (this.bankCache.has(key)) return this.bankCache.get(key);

    const isPaper = bp.theme !== 'neon';
    const palette = isPaper ? FOLD_GEN_COLORS_PAPER : FOLD_GEN_COLORS_NEON;
    const tileColors = isPaper ? FOUR_DRAGON_COLORS_PAPER : FOUR_DRAGON_COLORS_NEON;
    const keyframes = [];
    const midXs = [];
    const midYs = [];
    const logScales = [];
    const logTileScales = [];

    for (let f = 0; f <= bp.maxFolds; f++) {
      const { xy, count, pivotX, pivotY } = this.buildGeo(bp.fractalId, f, 0);
      let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
      const ox = xy[0];
      const oy = xy[1];
      let maxR = 0.5;
      for (let i = 0; i < count; i++) {
        const x = xy[i * 2];
        const y = xy[i * 2 + 1];
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
        const d = Math.hypot(x - ox, y - oy);
        if (d > maxR) maxR = d;
      }
      const spanX = Math.max(0.5, maxX - minX);
      const spanY = Math.max(0.5, maxY - minY);
      const midX = (minX + maxX) * 0.5;
      const midY = (minY + maxY) * 0.5;
      const scale = Math.min(700 / spanX, 720 / spanY);
      const tileScale = 445 / maxR;

      // Pre-build world-space Path2D objects for Dragon & all 25 Dragon-family fractals
      let fullPath = null;
      let genPaths = null;
      if (getDragonSpec(bp.fractalId)) {
        fullPath = buildPath2DRange(xy, 0, count);
        genPaths = [];
        if (f === 0) {
          genPaths.push({ path: fullPath, color: palette[0] });
        } else {
          genPaths.push({ path: buildPath2DRange(xy, 0, 2), color: palette[0] });
          for (let g = 1; g <= f; g++) {
            const s = 1 << (g - 1);
            const e = Math.min(count, (1 << g) + 1);
            genPaths.push({
              path: buildPath2DRange(xy, s, e),
              color: palette[g % palette.length],
            });
          }
        }
      }

      midXs.push(midX);
      midYs.push(midY);
      logScales.push(Math.log(scale));
      logTileScales.push(Math.log(tileScale));

      keyframes.push({
        f,
        xy,
        count,
        pivotX,
        pivotY,
        midX,
        midY,
        scale,
        originX: ox,
        originY: oy,
        tileScale,
        fullPath,
        genPaths,
      });
    }

    const bank = {
      keyframes,
      midXs,
      midYs,
      logScales,
      logTileScales,
      palette,
      tileColors,
      isPaper,
      fractalId: bp.fractalId,
    };
    if (this.bankCache.size > 4) this.bankCache.clear();
    this.bankCache.set(key, bank);
    return bank;
  }

  /**
   * Strokes all permanent generation paths of keyframe `kf` in world coordinates.
   */
  strokeDragonPermanent(ctx, kf, worldLineW) {
    ctx.lineWidth = worldLineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (let i = 0; i < kf.genPaths.length; i++) {
      const gp = kf.genPaths[i];
      ctx.strokeStyle = gp.color;
      ctx.stroke(gp.path);
    }
  }

  drawPivotBullseye(ctx, x, y, color, showArcRing = true, alpha = 1) {
    if (alpha <= 0.01) return;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (showArcRing) {
      ctx.strokeStyle = 'rgba(168, 36, 36, 0.22)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x - 24, y + 10, 44, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.strokeStyle = color;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.arc(x, y, 20, 0, Math.PI * 2);
    ctx.stroke();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 5.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * 🌳 Golden Ratio Fractal Tree: smooth continuous sprouting branches + gentle breeze sway on reveal.
   */
  renderFractalTree(ctx, bp, st, t, cx, cy, isPaper) {
    const maxDepth = Math.min(11, st.folds);
    const frac = smoothFlow(st.frac);
    const sway = st.phase === 'reveal' ? Math.sin(t * 1.8) * 0.045 : 0;
    const baseAngle = 0.48 + (st.phase === 'reveal' ? Math.sin(t * 1.1) * 0.035 : 0);
    const ratio = 0.715;
    const rootLen = 250;
    const startX = cx;
    const startY = cy + 430;

    const trunkColors = isPaper
      ? ['#261d17', '#3b2b20', '#543c29', '#6e4f28', '#8a6825', '#4c7031', '#2f6b47', '#266159', '#8c2a3a', '#b53445', '#c94a4a', '#d96b52']
      : ['#94a3b8', '#60a5fa', '#38bdf8', '#2dd4bf', '#34d399', '#4ade80', '#a3e635', '#facc15', '#fb923c', '#f472b6', '#e879f9', '#f43f5e'];

    ctx.save();
    ctx.lineCap = 'round';

    const drawBranch = (x, y, len, angle, depth, growth) => {
      const actualLen = len * growth;
      const x2 = x + Math.sin(angle) * actualLen;
      const y2 = y - Math.cos(angle) * actualLen;

      ctx.strokeStyle = trunkColors[Math.min(trunkColors.length - 1, depth)];
      ctx.lineWidth = Math.max(1.5, 22 * Math.pow(0.69, depth));
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x2, y2);
      ctx.stroke();

      if (depth < maxDepth) {
        const nextLen = len * ratio;
        drawBranch(x2, y2, nextLen, angle - baseAngle + sway, depth + 1, 1);
        drawBranch(x2, y2, nextLen, angle + baseAngle + sway, depth + 1, 1);
      } else if (frac > 0.01 && depth < bp.maxFolds) {
        const nextLen = len * ratio;
        const spread = baseAngle * frac;
        drawBranch(x2, y2, nextLen, angle - spread + sway, depth + 1, frac);
        drawBranch(x2, y2, nextLen, angle + spread + sway, depth + 1, frac);
      }
    };

    drawBranch(startX, startY, rootLen, sway * 0.4, 0, st.phase === 'intro' ? Math.max(0.15, frac) : 1);
    ctx.restore();
  }

  /**
   * 🔺 Sierpiński Triangle: recursive self-similar triangles with continuous cutout bloom.
   */
  renderSierpinski(ctx, bp, st, t, cx, cy, isPaper) {
    const depth = Math.min(7, st.folds);
    const frac = smoothFlow(st.frac);
    const size = 780;
    const h = (size * Math.sqrt(3)) / 2;
    const top = { x: cx, y: cy - h * 0.52 };
    const left = { x: cx - size / 2, y: cy + h * 0.48 };
    const right = { x: cx + size / 2, y: cy + h * 0.48 };

    const fills = isPaper
      ? ['#9e2424', '#b57a1c', '#2d6b4a', '#1e4a6b']
      : ['#f43f5e', '#fbbf24', '#2dd4bf', '#38bdf8'];

    ctx.save();
    if (st.phase === 'reveal') {
      const pulse = 1 + 0.025 * Math.sin(t * 2.2);
      ctx.translate(cx, cy);
      ctx.scale(pulse, pulse);
      ctx.translate(-cx, -cy);
    }

    const drawTri = (p1, p2, p3, d, colorIdx) => {
      if (d === 0) {
        ctx.fillStyle = fills[colorIdx % fills.length];
        ctx.beginPath();
        ctx.moveTo(p1.x, p1.y);
        ctx.lineTo(p2.x, p2.y);
        ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();

        if (frac > 0.02 && depth < bp.maxFolds) {
          const m12 = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
          const m23 = { x: (p2.x + p3.x) * 0.5, y: (p2.y + p3.y) * 0.5 };
          const m31 = { x: (p3.x + p1.x) * 0.5, y: (p3.y + p1.y) * 0.5 };
          const midX = (m12.x + m23.x + m31.x) / 3;
          const midY = (m12.y + m23.y + m31.y) / 3;
          ctx.fillStyle = isPaper ? '#f2ede1' : '#05060b';
          ctx.beginPath();
          ctx.moveTo(midX + (m12.x - midX) * frac, midY + (m12.y - midY) * frac);
          ctx.lineTo(midX + (m23.x - midX) * frac, midY + (m23.y - midY) * frac);
          ctx.lineTo(midX + (m31.x - midX) * frac, midY + (m31.y - midY) * frac);
          ctx.closePath();
          ctx.fill();
        }
        return;
      }

      const m12 = { x: (p1.x + p2.x) * 0.5, y: (p1.y + p2.y) * 0.5 };
      const m23 = { x: (p2.x + p3.x) * 0.5, y: (p2.y + p3.y) * 0.5 };
      const m31 = { x: (p3.x + p1.x) * 0.5, y: (p3.y + p1.y) * 0.5 };
      drawTri(p1, m12, m31, d - 1, d === depth ? 0 : colorIdx);
      drawTri(m12, p2, m23, d - 1, d === depth ? 1 : colorIdx);
      drawTri(m31, m23, p3, d - 1, d === depth ? 2 : colorIdx);
    };

    drawTri(top, left, right, depth, 0);
    ctx.restore();
  }

  /**
   * 🧩 Hilbert Space-Filling Curve: true parent-to-child subdivision morphing!
   * Every point d of order (k+1) smoothly morphs out from its exact parent (d >> 2) in order k,
   * so the curve refines continuously instead of restarting from scratch on each order.
   */
  renderHilbert(ctx, bp, st, cx, cy, isPaper) {
    const maxOrd = Math.min(7, bp.maxFolds || 6);
    const scale = 760;
    const palette = isPaper ? FOLD_GEN_COLORS_PAPER.slice(1, 8) : FOLD_GEN_COLORS_NEON.slice(1, 8);
    const flow = smoothFlow(st.frac);

    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    // Intro (folds === 0): smoothly trace Order 1 from 0 -> 100%
    if (st.folds <= 0 && st.phase !== 'reveal') {
      const { xy, count } = this.getHilbertGeo(1);
      const lineW = Math.max(2.5, Math.min(26, 44 / Math.pow(1.65, 1)));
      const p = Math.max(0.05, flow);
      const segF = p * (count - 1);
      const lastFull = Math.floor(segF);
      const rem = segF - lastFull;

      ctx.strokeStyle = palette[0];
      ctx.lineWidth = lineW;
      ctx.beginPath();
      ctx.moveTo(cx + xy[0] * scale, cy + xy[1] * scale);
      for (let i = 1; i <= lastFull; i++) {
        ctx.lineTo(cx + xy[i * 2] * scale, cy + xy[i * 2 + 1] * scale);
      }
      if (lastFull < count - 1) {
        const ax = xy[lastFull * 2], ay = xy[lastFull * 2 + 1];
        const bx = xy[(lastFull + 1) * 2], by = xy[(lastFull + 1) * 2 + 1];
        ctx.lineTo(cx + (ax + (bx - ax) * rem) * scale, cy + (ay + (by - ay) * rem) * scale);
      }
      ctx.stroke();
      ctx.restore();
      return;
    }

    const ord0 = Math.max(1, Math.min(maxOrd, st.folds));
    const ord1 = Math.min(maxOrd, ord0 + 1);
    const m = st.phase === 'reveal' || ord0 === ord1 ? 0 : flow;
    const F = ord0 + m;
    const lineW = Math.max(2.5, Math.min(26, 44 / Math.pow(1.65, F)));

    const geo0 = this.getHilbertGeo(ord0);
    const chunks = palette.length;

    if (m <= 0.001 || ord0 === ord1) {
      const { xy, count } = geo0;
      const chunkLen = Math.max(1, Math.floor(count / chunks));
      for (let c = 0; c < chunks; c++) {
        const s = c * chunkLen;
        const e = c === chunks - 1 ? count : Math.min(count, (c + 1) * chunkLen + 1);
        this.strokeSegmentRange(ctx, xy, s, e, scale, cx, cy, lineW, palette[c % palette.length]);
      }
    } else {
      // Morph every point d of ord1 from its parent (d >> 2) in ord0!
      const geo1 = this.getHilbertGeo(ord1);
      const xy0 = geo0.xy;
      const xy1 = geo1.xy;
      const count = geo1.count;
      const invM = 1 - m;
      const chunkLen = Math.max(1, Math.floor(count / chunks));

      ctx.lineWidth = lineW;
      for (let c = 0; c < chunks; c++) {
        const s = c * chunkLen;
        const e = c === chunks - 1 ? count : Math.min(count, (c + 1) * chunkLen + 1);
        if (e - s < 2) continue;
        ctx.strokeStyle = palette[c % palette.length];
        ctx.beginPath();
        for (let d = s; d < e; d++) {
          const p = d >> 2;
          const x = cx + (xy0[p * 2] * invM + xy1[d * 2] * m) * scale;
          const y = cy + (xy0[p * 2 + 1] * invM + xy1[d * 2 + 1] * m) * scale;
          if (d === s) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  /**
   * 🌻 Golden Angle Phyllotaxis Spiral (137.507764°): Nature's Fibonacci spiral bloom!
   */
  renderPhyllotaxis(ctx, bp, st, t, cx, cy, isPaper) {
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));
    const maxSeeds = 780;
    const progress =
      st.phase === 'reveal'
        ? 1
        : Math.max(0.02, (st.folds + st.frac) / Math.max(1, bp.maxFolds));
    const numSeeds = Math.max(6, Math.floor(maxSeeds * progress));
    const spin = st.phase === 'reveal' ? (t - bp.tFoldEnd) * 0.28 : 0;
    const maxR = 420;

    const palette = isPaper
      ? ['#a82424', '#b57a1c', '#486c28', '#1e4a6b', '#5d407a']
      : ['#f43f5e', '#fbbf24', '#4ade80', '#38bdf8', '#a855f7'];

    ctx.save();
    for (let i = 0; i < numSeeds; i++) {
      const r = maxR * Math.sqrt(i / maxSeeds);
      const theta = i * goldenAngle + spin;
      const x = cx + Math.cos(theta) * r;
      const y = cy + Math.sin(theta) * r;
      const dotR = 3.5 + (i / maxSeeds) * 7.5;

      ctx.fillStyle = palette[i % 5];
      ctx.beginPath();
      ctx.arc(x, y, dotR, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  renderAtTime(bp, t) {
    const ctx = this.ctx;
    const W = 1080;
    const H = 1920;
    const isPaper = bp.theme !== 'neon';
    const st = getFractalTimelineState(bp, t);

    // 1. Instant pre-baked background
    if (isPaper) {
      ctx.drawImage(this.bgPaperCanvas, 0, 0);
    } else {
      ctx.fillStyle = '#05060b';
      ctx.fillRect(0, 0, W, H);
    }

    const cx = W * 0.5;
    const cy = H * 0.51;

    const isDedicated =
      bp.fractalId === 'tree' ||
      bp.fractalId === 'sierpinski' ||
      bp.fractalId === 'hilbert' ||
      bp.fractalId === 'phyllotaxis';

    const cMix = st.cameraMix || 0;
    if (renderExtraFractal(ctx, bp, st, t, cx, cy, isPaper)) {
      // Handled by the 25-fractal gallery renderer
    } else if (isDedicated) {
      if (bp.fractalId === 'tree') this.renderFractalTree(ctx, bp, st, t, cx, cy, isPaper);
      else if (bp.fractalId === 'sierpinski') this.renderSierpinski(ctx, bp, st, t, cx, cy, isPaper);
      else if (bp.fractalId === 'hilbert') this.renderHilbert(ctx, bp, st, cx, cy, isPaper);
      else this.renderPhyllotaxis(ctx, bp, st, t, cx, cy, isPaper);
    } else {
      const bank = this.getBank(bp);
      const { keyframes, midXs, midYs, logScales, logTileScales } = bank;

      // 2. Continuous C1 Catmull-Rom spline camera glide across all folds
      const f0 = Math.min(bp.maxFolds, st.folds);
      const flow = smoothFlow(st.frac);
      const F = Math.min(bp.maxFolds, f0 + (st.phase === 'reveal' ? 0 : flow));
      const k0 = keyframes[f0];

      const singleMidX = evalCatmullRom(midXs, F);
      const singleMidY = evalCatmullRom(midYs, F);
      const singleScale = Math.exp(evalCatmullRom(logScales, F));
      const tileScaleInterp = Math.exp(evalCatmullRom(logTileScales, F));

      const activeMidX = singleMidX + (k0.originX - singleMidX) * cMix;
      const activeMidY = singleMidY + (k0.originY - singleMidY) * cMix;
      const activeScale = Math.exp(
        Math.log(singleScale) + (Math.log(tileScaleInterp) - Math.log(singleScale)) * cMix
      );

      // Strictly continuous screen-space stroke width (0% jump at every fold boundary!)
      const screenW = continuousScreenLineW(F);
      const worldLineW = screenW / activeScale;

      // 3. Draw Fractal via Crisp World-Space Path2D (Dragon & 25 Dragon-family) or Direct Typed Path (Levy / Koch)
      const dragonSpec = getDragonSpec(bp.fractalId);
      if (dragonSpec) {
        const tileCount = dragonSpec.tileCount || 4;
        const stepRot = (Math.PI * 2) / tileCount;
        const foldScaleTarget = dragonSpec.foldScale ?? 1;
        const curFoldScale = 1 + (foldScaleTarget - 1) * flow;

        if (st.phase === 'reveal') {
          // N-Dragon Zero-Overlap / Rosette Spiral Reveal with seamless multicolor -> tile cross-fade!
          const kfMax = keyframes[bp.maxFolds];
          const drawX = cx + (kfMax.originX - activeMidX) * activeScale;
          const drawY = cy + (kfMax.originY - activeMidY) * activeScale;
          const colorMix = st.colorMix ?? easeInOutCubic(st.tilingMix);

          // Dragons 2..tileCount spiral smoothly out from behind Dragon 1
          for (let q = tileCount - 1; q >= 1; q--) {
            const curAngle = stepRot * q * st.tilingMix;
            const alpha = Math.min(1, st.tilingMix * 1.45);
            if (alpha <= 0.005) continue;
            ctx.save();
            ctx.translate(drawX, drawY);
            ctx.rotate(curAngle);
            ctx.scale(activeScale, activeScale);
            ctx.translate(-kfMax.originX, -kfMax.originY);
            ctx.globalAlpha = alpha;
            ctx.strokeStyle = bank.tileColors[q % bank.tileColors.length];
            ctx.lineWidth = worldLineW;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(kfMax.fullPath);
            ctx.restore();
          }

          // Dragon 1: smoothly cross-fade from permanent multicolor folds to primary tile color!
          ctx.save();
          ctx.translate(drawX, drawY);
          ctx.scale(activeScale, activeScale);
          ctx.translate(-kfMax.originX, -kfMax.originY);
          if (colorMix < 0.995) {
            ctx.globalAlpha = 1 - colorMix;
            this.strokeDragonPermanent(ctx, kfMax, worldLineW);
          }
          if (colorMix > 0.005) {
            ctx.globalAlpha = colorMix;
            ctx.strokeStyle = bank.tileColors[0];
            ctx.lineWidth = worldLineW;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(kfMax.fullPath);
          }
          ctx.restore();
        } else if (st.phase === 'unfold') {
          // Ultra-smooth N-Dragon Reverse Unfold using crisp Path2D!
          const kf = keyframes[f0];
          const foldAngle = dragonSpec.angleFn(f0) * flow;
          const globalSpin = -(Math.PI / 4) * (bp.maxFolds - (f0 + flow));
          const bullseyeAlpha = Math.max(0, Math.min(1, (5.5 - F) / 1.5)) * st.tilingMix;

          for (let q = 0; q < tileCount; q++) {
            const col = bank.tileColors[q % bank.tileColors.length];
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(globalSpin + stepRot * q);
            ctx.globalAlpha = q === 0 ? 1 : st.tilingMix;

            // Static half of this dragon (origin anchored at 0,0)
            ctx.save();
            ctx.scale(activeScale, activeScale);
            ctx.translate(-kf.originX, -kf.originY);
            ctx.strokeStyle = col;
            ctx.lineWidth = worldLineW;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(kf.fullPath);

            // Rotating unfolding half around this dragon's endpoint pivot
            if (flow > 0.001) {
              ctx.translate(kf.pivotX, kf.pivotY);
              ctx.rotate(foldAngle);
              ctx.scale(curFoldScale, curFoldScale);
              ctx.translate(-kf.pivotX, -kf.pivotY);
              ctx.lineWidth = worldLineW / curFoldScale;
              ctx.stroke(kf.fullPath);
            }
            ctx.restore();

            if (bullseyeAlpha > 0.01 && st.tilingMix > 0.4) {
              const px = (kf.pivotX - kf.originX) * activeScale;
              const py = (kf.pivotY - kf.originY) * activeScale;
              this.drawPivotBullseye(ctx, px + 26, py, isPaper ? '#a82424' : '#ffffff', false, bullseyeAlpha);
            }
            ctx.restore();
          }
        } else {
          // Intro & Fold Up (0 -> maxFolds):
          // Crisp world-space Path2D vector rendering with smooth shadow & bullseye fades!
          const kf = keyframes[f0];
          const pivScreenX = cx + (kf.pivotX - activeMidX) * activeScale;
          const pivScreenY = cy + (kf.pivotY - activeMidY) * activeScale;
          const foldAngle = dragonSpec.angleFn(f0) * flow;
          const nextColor = bank.palette[(f0 + 1) % bank.palette.length];

          // Smooth drop-shadow fade from F = 0 (alpha 0.14) -> F = 7 (alpha 0)
          const shadowAlpha = isPaper ? Math.max(0, 0.14 * (1 - F / 7)) : 0;
          const shadowOffY = Math.max(2, 10 * (1 - F / 8));

          const drawCopy = (isShadow) => {
            if (flow <= 0.001 || st.phase === 'loop_end') return;
            ctx.save();
            ctx.translate(pivScreenX, pivScreenY + (isShadow ? shadowOffY : 0));
            ctx.rotate(foldAngle);
            ctx.scale(activeScale * curFoldScale, activeScale * curFoldScale);
            ctx.translate(-kf.pivotX, -kf.pivotY);
            ctx.strokeStyle = isShadow ? `rgba(30, 22, 10, ${shadowAlpha.toFixed(3)})` : nextColor;
            ctx.lineWidth = (isShadow ? worldLineW * 1.12 : worldLineW) / curFoldScale;
            ctx.lineCap = 'round';
            ctx.lineJoin = 'round';
            ctx.stroke(kf.fullPath);
            ctx.restore();
          };

          const drawBase = (isShadow) => {
            ctx.save();
            ctx.translate(pivScreenX, pivScreenY + (isShadow ? shadowOffY : 0));
            ctx.scale(activeScale, activeScale);
            ctx.translate(-kf.pivotX, -kf.pivotY);
            if (isShadow) {
              ctx.strokeStyle = `rgba(30, 22, 10, ${shadowAlpha.toFixed(3)})`;
              ctx.lineWidth = worldLineW * 1.12;
              ctx.lineCap = 'round';
              ctx.lineJoin = 'round';
              ctx.stroke(kf.fullPath);
            } else {
              this.strokeDragonPermanent(ctx, kf, worldLineW);
            }
            ctx.restore();
          };

          // 1) Soft offset shadow pass (fades smoothly to 0 by Fold 7, zero pop!)
          if (shadowAlpha > 0.004) {
            drawCopy(true);
            drawBase(true);
          }

          // 2) Rotating NEW generation copy behind hinge (0° -> 90° continuously)
          drawCopy(false);

          // 3) Permanent static curve on top (colors never shift or flicker)
          drawBase(false);

          // 4) Red bullseye pivot ring (fades smoothly from F = 4 -> F = 6)
          const bullseyeAlpha = st.phase === 'loop_end' ? 0 : Math.max(0, Math.min(1, (6 - F) / 2));
          if (bullseyeAlpha > 0.01) {
            this.drawPivotBullseye(
              ctx,
              pivScreenX + 26,
              pivScreenY - 8,
              isPaper ? '#a82424' : '#f43f5e',
              true,
              bullseyeAlpha
            );
          }
        }
      } else {
        // Lévy C-Curve & Koch Snowflake (direct fast typed-array drawing with continuous width)
        const { xy, count } = this.buildGeo(bp.fractalId, st.folds, flow);
        const offX = cx - activeMidX * activeScale;
        const offY = cy - activeMidY * activeScale;
        this.strokeSegmentRange(
          ctx,
          xy,
          0,
          count,
          activeScale,
          offX,
          offY,
          screenW,
          isPaper ? '#8f2420' : '#2dd4bf'
        );
      }
    }

    // 4. Crisp Header Typography
    const primaryText = isPaper ? '#1c1b18' : '#f8fafc';
    const accentText = isPaper ? '#a82424' : '#2dd4bf';
    const mutedText = isPaper ? '#6e6659' : '#94a3b8';

    ctx.save();
    ctx.textAlign = 'center';

    if (st.phase === 'intro' || st.phase === 'loop_end') {
      ctx.font = '700 26px system-ui, -apple-system, sans-serif';
      const badgeW = 150;
      ctx.strokeStyle = isPaper ? 'rgba(168,36,36,0.45)' : 'rgba(45,212,191,0.5)';
      ctx.lineWidth = 2.5;
      ctx.strokeRect(cx - badgeW / 2, 165, badgeW, 44);
      ctx.fillStyle = accentText;
      ctx.fillText(bp.partBadge || 'PART 2', cx, 196);

      ctx.font = '800 54px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = primaryText;
      ctx.fillText(bp.hookTop, cx, 278);

      ctx.font = '800 52px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = accentText;
      ctx.fillText(bp.hookSub, cx, 342);
    } else if (st.phase === 'reveal') {
      ctx.globalAlpha = Math.min(1, cMix * 1.4);
      ctx.font = '800 66px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = primaryText;
      ctx.fillText(bp.revealTop, cx, 265);

      ctx.font = '800 62px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = accentText;
      ctx.fillText(bp.revealSub, cx, 344);
      ctx.globalAlpha = 1;
    } else {
      ctx.font = '700 32px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = mutedText;
      ctx.fillText('F O L D S', cx, 200);

      ctx.font = '800 132px system-ui, -apple-system, sans-serif';
      ctx.fillStyle = primaryText;
      ctx.fillText(String(st.displayFolds), cx, 336);
    }

    ctx.font = '600 30px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = mutedText;
    ctx.fillText(bp.brandName.startsWith('@') ? bp.brandName : `@${bp.brandName}`, cx, 1555);
    ctx.restore();
  }
}

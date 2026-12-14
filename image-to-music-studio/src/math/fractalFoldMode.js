import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { DRAGON_FAMILY_TYPES } from './dragonFamily.js';
import { EXTRA_FRACTAL_TYPES } from './fractalCatalog.js';

export const FRACTAL_TYPES = [
  {
    id: 'dragon',
    name: '🐉 Dragon Curve (4-Dragon Tiling)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD IT {N} TIMES',
    hookSub: 'WHAT SHAPE APPEARS?',
    revealTop: '4 DRAGONS',
    revealSub: 'ZERO OVERLAPS',
  },
  ...DRAGON_FAMILY_TYPES,
  {
    id: 'tree',
    name: '🌳 Golden Ratio Fractal Tree',
    maxFoldsDefault: 10,
    minFolds: 5,
    maxFolds: 12,
    hookTop: 'SPLIT IT {N} TIMES',
    hookSub: 'NATURE IS PURE MATH',
    revealTop: 'GOLDEN TREE',
    revealSub: '100% SELF-SIMILAR',
  },
  {
    id: 'sierpinski',
    name: '🔺 Sierpiński Triangle',
    maxFoldsDefault: 7,
    minFolds: 4,
    maxFolds: 8,
    hookTop: 'SUBDIVIDE {N} TIMES',
    hookSub: 'ZERO AREA · INFINITE EDGE',
    revealTop: 'SIERPIŃSKI GASKET',
    revealSub: 'DIMENSION = 1.585',
  },
  {
    id: 'hilbert',
    name: '🧩 Hilbert Space-Filling Curve',
    maxFoldsDefault: 6,
    minFolds: 3,
    maxFolds: 7,
    hookTop: 'ORDER {N} HILBERT',
    hookSub: '1 LINE FILLS 2D SPACE',
    revealTop: 'SPACE-FILLING',
    revealSub: 'NEVER CROSSES ITSELF',
  },
  {
    id: 'phyllotaxis',
    name: '🌻 Golden Angle Spiral (137.5°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'ROTATE BY 137.5°',
    hookSub: 'WATCH FIBONACCI APPEAR',
    revealTop: 'GOLDEN ANGLE',
    revealSub: '21 · 34 · 55 SPIRALS',
  },
  {
    id: 'levy',
    name: '🌀 Lévy C-Curve (4-Way Spiral)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'FOLD IT {N} TIMES',
    hookSub: 'WATCH THE SPIRAL FORM',
    revealTop: '4 SPIRALS',
    revealSub: 'PERFECT SYMMETRY',
  },
  {
    id: 'koch',
    name: '❄️ Koch Snowflake (Infinite Edge)',
    maxFoldsDefault: 5,
    minFolds: 3,
    maxFolds: 6,
    hookTop: 'SUBDIVIDE {N} TIMES',
    hookSub: 'INFINITE PERIMETER',
    revealTop: 'KOCH FRACTAL',
    revealSub: 'FINITE AREA · INFINITE EDGE',
  },
  ...EXTRA_FRACTAL_TYPES,
];

const PENTATONIC_HZ = [
  261.63, 293.66, 329.63, 392.0, 440.0,
  523.25, 587.33, 659.25, 783.99, 880.0,
  1046.5, 1174.66, 1318.51, 1567.98, 1760.0, 2093.0,
];

export function easeInOutCubic(x) {
  const t = Math.max(0, Math.min(1, x));
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

export function easeOutQuint(x) {
  const t = Math.max(0, Math.min(1, x));
  return 1 - Math.pow(1 - t, 5);
}

/**
 * Continuous non-stopping flow curve: derivative is strictly positive everywhere
 * (0.72 at fold boundaries, 1.16 at mid-fold) so consecutive folds flow into each other
 * without ever halting to zero velocity!
 */
export function smoothFlow(x) {
  const t = Math.max(0, Math.min(1, x));
  return 0.72 * t + 0.28 * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

/**
 * C1-continuous Catmull-Rom spline interpolation over an array of numbers at float index `u`.
 */
export function evalCatmullRom(values, u) {
  const n = values.length;
  if (n === 0) return 0;
  if (n === 1) return values[0];
  const clamped = Math.max(0, Math.min(n - 1, u));
  const i = Math.min(n - 2, Math.floor(clamped));
  const t = clamped - i;

  const p0 = values[Math.max(0, i - 1)];
  const p1 = values[i];
  const p2 = values[Math.min(n - 1, i + 1)];
  const p3 = values[Math.min(n - 1, i + 2)];

  const t2 = t * t;
  const t3 = t2 * t;
  return (
    0.5 *
    (2 * p1 +
      (-p0 + p2) * t +
      (2 * p0 - 5 * p1 + 4 * p2 - p3) * t2 +
      (-p0 + 3 * p1 - 3 * p2 + p3) * t3)
  );
}

/**
 * High-speed typed-array Dragon Curve generator (zero GC churn per frame).
 * Returns { xy: Float32Array (packed x0,y0,x1,y1...), count: number, pivotX, pivotY }
 */
export function buildDragonTyped(folds, frac = 0) {
  let count = 2;
  let xy = new Float32Array([-0.5, 0, 0.5, 0]);

  for (let f = 0; f < folds; f++) {
    const px = xy[(count - 1) * 2];
    const py = xy[(count - 1) * 2 + 1];
    const nextCount = count * 2 - 1;
    const next = new Float32Array(nextCount * 2);
    next.set(xy);
    let outIdx = count * 2;
    for (let i = count - 2; i >= 0; i--) {
      const dx = xy[i * 2] - px;
      const dy = xy[i * 2 + 1] - py;
      next[outIdx++] = px - dy;
      next[outIdx++] = py + dx;
    }
    xy = next;
    count = nextCount;
  }

  const pivotX = xy[(count - 1) * 2];
  const pivotY = xy[(count - 1) * 2 + 1];

  if (frac > 0.0001) {
    const ease = easeInOutCubic(frac);
    const angle = (Math.PI / 2) * ease;
    const cosA = Math.cos(angle);
    const sinA = Math.sin(angle);
    const nextCount = count * 2 - 1;
    const next = new Float32Array(nextCount * 2);
    next.set(xy);
    let outIdx = count * 2;
    for (let i = count - 2; i >= 0; i--) {
      const dx = xy[i * 2] - pivotX;
      const dy = xy[i * 2 + 1] - pivotY;
      next[outIdx++] = pivotX + dx * cosA - dy * sinA;
      next[outIdx++] = pivotY + dx * sinA + dy * cosA;
    }
    xy = next;
    count = nextCount;
  }

  return { xy, count, pivotX, pivotY };
}

export function buildLevyTyped(folds, frac = 0) {
  let count = 2;
  let xy = new Float32Array([-0.5, 0, 0.5, 0]);

  const step = (src, n, hScale) => {
    const nextN = n * 2 - 1;
    const dst = new Float32Array(nextN * 2);
    dst[0] = src[0];
    dst[1] = src[1];
    let o = 2;
    for (let i = 0; i < n - 1; i++) {
      const ax = src[i * 2], ay = src[i * 2 + 1];
      const bx = src[(i + 1) * 2], by = src[(i + 1) * 2 + 1];
      dst[o++] = (ax + bx) * 0.5 - (by - ay) * 0.5 * hScale;
      dst[o++] = (ay + by) * 0.5 + (bx - ax) * 0.5 * hScale;
      dst[o++] = bx;
      dst[o++] = by;
    }
    return { xy: dst, count: nextN };
  };

  for (let f = 0; f < folds; f++) {
    const r = step(xy, count, 1);
    xy = r.xy;
    count = r.count;
  }
  if (frac > 0.0001) {
    const r = step(xy, count, easeInOutCubic(frac));
    xy = r.xy;
    count = r.count;
  }
  return { xy, count, pivotX: xy[(count - 1) * 2], pivotY: xy[(count - 1) * 2 + 1] };
}

export function buildKochTyped(folds, frac = 0) {
  const rad = 0.72;
  let count = 4;
  let xy = new Float32Array(8);
  for (let i = 0; i < 3; i++) {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / 3;
    xy[i * 2] = Math.cos(a) * rad;
    xy[i * 2 + 1] = Math.sin(a) * rad;
  }
  xy[6] = xy[0];
  xy[7] = xy[1];

  const subdivide = (src, n, hScale) => {
    const nextN = (n - 1) * 4 + 1;
    const dst = new Float32Array(nextN * 2);
    const h = (Math.sqrt(3) / 6) * hScale;
    dst[0] = src[0];
    dst[1] = src[1];
    let o = 2;
    for (let i = 0; i < n - 1; i++) {
      const ax = src[i * 2], ay = src[i * 2 + 1];
      const bx = src[(i + 1) * 2], by = src[(i + 1) * 2 + 1];
      const dx = bx - ax, dy = by - ay;
      dst[o++] = ax + dx / 3;
      dst[o++] = ay + dy / 3;
      dst[o++] = (ax + bx) * 0.5 + dy * h;
      dst[o++] = (ay + by) * 0.5 - dx * h;
      dst[o++] = ax + (2 * dx) / 3;
      dst[o++] = ay + (2 * dy) / 3;
      dst[o++] = bx;
      dst[o++] = by;
    }
    return { xy: dst, count: nextN };
  };

  for (let f = 0; f < folds; f++) {
    const r = subdivide(xy, count, 1);
    xy = r.xy;
    count = r.count;
  }
  if (frac > 0.0001) {
    const r = subdivide(xy, count, easeInOutCubic(frac));
    xy = r.xy;
    count = r.count;
  }
  return { xy, count, pivotX: xy[0], pivotY: xy[1] };
}

/**
 * Generates exact Hilbert Space-Filling Curve of order `order` (1..7) in [-0.5, 0.5]^2.
 */
export function buildHilbertTyped(order) {
  const ord = Math.max(1, Math.min(7, order));
  const n = 1 << ord;
  const total = n * n;
  const xy = new Float32Array(total * 2);

  for (let d = 0; d < total; d++) {
    let x = 0;
    let y = 0;
    let t = d;
    for (let s = 1; s < n; s <<= 1) {
      const rx = 1 & (t >> 1);
      const ry = 1 & (t ^ rx);
      if (ry === 0) {
        if (rx === 1) {
          x = s - 1 - x;
          y = s - 1 - y;
        }
        const tmp = x;
        x = y;
        y = tmp;
      }
      x += s * rx;
      y += s * ry;
      t >>= 2;
    }
    xy[d * 2] = (x + 0.5) / n - 0.5;
    xy[d * 2 + 1] = 0.5 - (y + 0.5) / n;
  }
  return { xy, count: total, pivotX: xy[0], pivotY: xy[1] };
}

/**
 * Unhurried, dynamic timeline where duration grows naturally with `maxFolds` and `pace`
 * (no cramped 9-second time limit — every single fold gets generous smooth screen time!).
 */
export function getFractalTimelineState(bp, t) {
  const {
    maxFolds,
    totalDuration,
    tIntroEnd = 2.4,
    tFoldEnd = 16.0,
    tRevealEnd = 20.5,
    tUnfoldEnd = 28.5,
  } = bp;
  const clamped = Math.max(0, Math.min(totalDuration, t));

  if (clamped < tIntroEnd) {
    const u = clamped / tIntroEnd;
    const frac = u < 0.25 ? 0 : (u - 0.25) / 0.75;
    return { phase: 'intro', folds: 0, frac, displayFolds: 0, tilingMix: 0, cameraMix: 0 };
  }
  if (clamped < tFoldEnd) {
    const u = (clamped - tIntroEnd) / (tFoldEnd - tIntroEnd);
    // Uniform linear progression through folds so every single fold takes a full smooth beat!
    const exact = 1 + u * (maxFolds - 1);
    const folds = Math.min(maxFolds, Math.floor(exact));
    const frac = folds >= maxFolds ? 0 : exact - folds;
    return { phase: 'fold', folds, frac, displayFolds: folds, tilingMix: 0, cameraMix: 0 };
  }
  if (clamped < tRevealEnd) {
    const u = (clamped - tFoldEnd) / (tRevealEnd - tFoldEnd);
    const cameraMix = easeInOutCubic(Math.min(1, u * 1.35));
    const colorMix = easeInOutCubic(Math.min(1, u * 1.8));
    const tilingMix = easeOutQuint(Math.min(1, Math.max(0, (u - 0.1) * 1.35)));
    return {
      phase: 'reveal',
      folds: maxFolds,
      frac: 0,
      displayFolds: maxFolds,
      tilingMix,
      cameraMix,
      colorMix,
    };
  }
  if (clamped < tUnfoldEnd) {
    const u = (clamped - tRevealEnd) / (tUnfoldEnd - tRevealEnd);
    const exact = maxFolds * (1 - u);
    const folds = Math.max(0, Math.floor(exact));
    const frac = exact - folds;
    const tilingMix = exact < 1 ? easeInOutCubic(exact) : 1;
    return {
      phase: 'unfold',
      folds,
      frac,
      displayFolds: Math.ceil(exact),
      tilingMix,
      cameraMix: tilingMix,
      colorMix: 1,
    };
  }
  return { phase: 'loop_end', folds: 0, frac: 0, displayFolds: 0, tilingMix: 0, cameraMix: 0, colorMix: 0 };
}

export function createFractalBlueprint({
  fractalId = 'dragon',
  maxFolds = null,
  theme = 'paper',
  partBadge = 'PART 2',
  brandName = '@FourierSound',
  pace = 0.75, // 0.5 = ultra-smooth, 0.75 = cinematic smooth, 1.0 = standard
} = {}) {
  const def = FRACTAL_TYPES.find((f) => f.id === fractalId) || FRACTAL_TYPES[0];
  const n = Math.max(def.minFolds, Math.min(def.maxFolds, maxFolds || def.maxFoldsDefault));
  const invPace = 1 / Math.max(0.25, Math.min(2.0, pace));

  // Generous per-fold duration so every single fold hinges smoothly without rushing
  const tIntroEnd = Number((2.0 * invPace).toFixed(2));
  const foldDur = Number((Math.max(8, (n - 1) * 0.95) * invPace).toFixed(2));
  const tFoldEnd = Number((tIntroEnd + foldDur).toFixed(2));
  const revealDur = Number((4.0 * invPace).toFixed(2));
  const tRevealEnd = Number((tFoldEnd + revealDur).toFixed(2));
  const unfoldDur = Number((Math.max(5.5, n * 0.55) * invPace).toFixed(2));
  const tUnfoldEnd = Number((tRevealEnd + unfoldDur).toFixed(2));
  const totalDuration = Number((tUnfoldEnd + 0.8).toFixed(2));

  return {
    mode: 'fractal',
    id: `fractal-${def.id}-${n}`,
    fractalId: def.id,
    name: def.name,
    shortName: `${def.id}-${n}-folds`,
    albumTitle: `${def.id}-${n}-folds`,
    maxFolds: n,
    pace,
    theme,
    partBadge,
    brandName,
    hookTop: def.hookTop.replace('{N}', String(n)),
    hookSub: def.hookSub,
    revealTop: def.revealTop,
    revealSub: def.revealSub,
    tIntroEnd,
    tFoldEnd,
    tRevealEnd,
    tUnfoldEnd,
    totalDuration,
    musicDuration: totalDuration,
    bpm: 120,
    keyName: 'C Pentatonic',
  };
}

export function synthesizeFractalTrack(bp, sampleRate = SAMPLE_RATE) {
  const {
    maxFolds,
    totalDuration,
    tIntroEnd = 2.4,
    tFoldEnd = 16.0,
    tRevealEnd = 20.5,
    tUnfoldEnd = 28.5,
  } = bp;
  const totalSamples = Math.ceil(totalDuration * sampleRate);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const twoPi = Math.PI * 2;
  const events = [];

  const foldSpan = tFoldEnd - tIntroEnd;
  for (let f = 0; f < maxFolds; f++) {
    const t = tIntroEnd + (f / Math.max(1, maxFolds - 1)) * foldSpan * 0.96;
    const hz = PENTATONIC_HZ[f % PENTATONIC_HZ.length];
    events.push({ t, hz, gain: 0.34, dur: 0.65, pan: f % 2 === 0 ? -0.25 : 0.25 });
  }

  const chordHz = [261.63, 392.0, 523.25, 659.25, 783.99];
  chordHz.forEach((hz, idx) => {
    events.push({ t: tFoldEnd + 0.08 + idx * 0.1, hz, gain: 0.22, dur: 3.0, pan: (idx - 2) * 0.22 });
  });

  const unfoldSpan = tUnfoldEnd - tRevealEnd;
  const unfoldSteps = Math.min(maxFolds, 14);
  for (let i = 0; i < unfoldSteps; i++) {
    const t = tRevealEnd + (i / unfoldSteps) * unfoldSpan * 0.95;
    const hz = PENTATONIC_HZ[(unfoldSteps - 1 - i) % PENTATONIC_HZ.length];
    events.push({ t, hz, gain: 0.27, dur: 0.45, pan: i % 2 === 0 ? 0.2 : -0.2 });
  }

  for (const ev of events) {
    const startIdx = Math.floor(ev.t * sampleRate);
    const len = Math.floor(ev.dur * sampleRate);
    const panL = 0.5 * (1 - ev.pan);
    const panR = 0.5 * (1 + ev.pan);

    for (let j = 0; j < len; j++) {
      const idx = startIdx + j;
      if (idx >= totalSamples) break;
      const tau = j / sampleRate;
      const attack = Math.min(1, tau / 0.004);
      const env = attack * Math.exp(-tau / (ev.dur * 0.34));
      const sig =
        (Math.sin(twoPi * ev.hz * tau) * 0.72 +
          Math.sin(twoPi * ev.hz * 2 * tau) * 0.16 * Math.exp(-tau / 0.09) +
          Math.sin(twoPi * ev.hz * 3.98 * tau) * 0.12 * Math.exp(-tau / 0.035)) *
        env *
        ev.gain;
      left[idx] += sig * panL * 1.4;
      right[idx] += sig * panR * 1.4;
    }
  }

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i] * 1.1) * 0.9;
    right[i] = Math.tanh(right[i] * 1.1) * 0.9;
  }
  return { left, right, sampleRate };
}

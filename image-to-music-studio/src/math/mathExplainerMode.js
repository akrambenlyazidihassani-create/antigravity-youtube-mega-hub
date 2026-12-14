import { SAMPLE_RATE } from '../audio/imageSynth.js';

export const MATH_THEMES = {
  lavender: {
    label: 'Lavender (3B1B / Calculus Style)',
    title: '#8b7ff5',
    curve: '#a594ff',
    posFill: '#5b52a3',
    negFill: '#3d366e',
    highlight: '#9b8dff',
  },
  cyan: {
    label: 'Cyan',
    title: '#38bdf8',
    curve: '#7dd3fc',
    posFill: '#0369a1',
    negFill: '#1e3a5f',
    highlight: '#38bdf8',
  },
  emerald: {
    label: 'Emerald',
    title: '#34d399',
    curve: '#6ee7b7',
    posFill: '#047857',
    negFill: '#14532d',
    highlight: '#34d399',
  },
  amber: {
    label: 'Amber',
    title: '#fbbf24',
    curve: '#fcd34d',
    posFill: '#b45309',
    negFill: '#78350f',
    highlight: '#fbbf24',
  },
};

export const MATH_PRESETS = [
  {
    id: 'net_change',
    label: 'Net Change Theorem',
    title: 'Net Change Theorem',
    expr: '2*t - 2',
    xMin: 0,
    xMax: 3,
    theme: 'lavender',
    steps: [
      '$v(t) = 2t - 2, \\quad 0 \\leq t \\leq 3$',
      '$\\Delta s = \\int_{0}^{3} v(t)\\, dt$',
      '$= \\left[t^2 - 2t\\right]_{0}^{3}$',
      '!$\\Delta s = 3$',
      '!$\\mathrm{Distance} = |-1| + |+4| = 5$',
    ],
  },
  {
    id: 'ftc_parabola',
    label: 'Fundamental Theorem (x²)',
    title: 'Fundamental Theorem of Calculus',
    expr: 'x**2',
    xMin: 0,
    xMax: 2,
    theme: 'cyan',
    steps: [
      '$f(x) = x^2, \\quad 0 \\leq x \\leq 2$',
      '$A = \\int_{0}^{2} x^2\\, dx$',
      '$= \\left[\\frac{x^3}{3}\\right]_{0}^{2}$',
      '!$A = \\frac{8}{3} \\approx 2.67$',
    ],
  },
  {
    id: 'sine_integral',
    label: 'Sine Wave Signed Area',
    title: 'Signed Area of sin(x)',
    expr: 'sin(x)',
    xMin: 0,
    xMax: 6.283185,
    theme: 'emerald',
    steps: [
      '$f(x) = \\sin(x), \\quad 0 \\leq x \\leq 2\\pi$',
      '$\\int_{0}^{2\\pi} \\sin(x)\\, dx = [-\\cos(x)]_{0}^{2\\pi}$',
      '$= (-1) - (-1) = 0$',
      '!$\\mathrm{Net\\ Area} = +2 - 2 = 0$',
      '!$\\mathrm{Total\\ Area} = 4$',
    ],
  },
  {
    id: 'cubic_area',
    label: 'Cubic Curve Integral',
    title: 'Definite Integral of a Cubic',
    expr: 'x**3 - 2*x',
    xMin: -1.5,
    xMax: 1.8,
    theme: 'amber',
    steps: [
      '$f(x) = x^3 - 2x$',
      '$I = \\int_{-1.5}^{1.8} (x^3 - 2x)\\, dx$',
      '$= \\left[\\frac{x^4}{4} - x^2\\right]_{-1.5}^{1.8}$',
      '!$I \\approx 0.35$',
    ],
  },
];

export function easeOutCubic(p) {
  const c = Math.max(0, Math.min(1, p));
  return 1 - Math.pow(1 - c, 3);
}

/**
 * Safely evaluates a math expression like "2*t - 2", "x**2", "sin(x)" over an array of x values.
 */
export function evaluateMathExpr(expr, xs) {
  const cleaned = String(expr || '')
    .trim()
    .replace(/\^/g, '**');
  if (!cleaned || /[^0-9a-zA-Z_+\-*/().,\s]/.test(cleaned)) {
    return new Float64Array(xs.length);
  }
  let fn;
  try {
    fn = new Function(
      'x',
      't',
      'sin',
      'cos',
      'tan',
      'exp',
      'sqrt',
      'abs',
      'log',
      'pi',
      'e',
      `"use strict"; return (${cleaned});`
    );
  } catch {
    return new Float64Array(xs.length);
  }
  const ys = new Float64Array(xs.length);
  for (let i = 0; i < xs.length; i++) {
    const xv = xs[i];
    let v = 0;
    try {
      v = Number(
        fn(
          xv,
          xv,
          Math.sin,
          Math.cos,
          Math.tan,
          Math.exp,
          Math.sqrt,
          Math.abs,
          Math.log,
          Math.PI,
          Math.E
        )
      );
    } catch {
      v = 0;
    }
    ys[i] = Number.isFinite(v) ? v : 0;
  }
  return ys;
}

export function computeSignedRegions(xs, ys) {
  const regions = [];
  const n = xs.length;
  let i = 0;
  while (i < n) {
    const s = Math.sign(ys[i]);
    if (s === 0) {
      i++;
      continue;
    }
    let j = i;
    while (j < n && (Math.sign(ys[j]) === s || ys[j] === 0)) j++;
    if (j - i >= 10) {
      let area = 0;
      let sumW = 0;
      let sumX = 0;
      let sumY = 0;
      for (let k = i; k < j - 1; k++) {
        area += 0.5 * (ys[k] + ys[k + 1]) * (xs[k + 1] - xs[k]);
      }
      if (Math.abs(area) >= 0.08) {
        for (let k = i; k < j; k++) {
          const w = Math.abs(ys[k]) + 1e-6;
          sumW += w;
          sumX += xs[k] * w;
          sumY += ys[k] * 0.42 * w;
        }
        regions.push({ cx: sumX / sumW, cy: sumY / sumW, area });
      }
    }
    i = j;
  }
  return regions;
}

export function formatArea(val) {
  if (Math.abs(val - Math.round(val)) < 0.05) {
    const iv = Math.round(val);
    return iv > 0 ? `+${iv}` : `${iv}`;
  }
  return val > 0 ? `+${val.toFixed(2)}` : val.toFixed(2);
}

export function createMathExplainerBlueprint({
  title = 'Net Change Theorem',
  expr = '2*t - 2',
  xMin = 0,
  xMax = 3,
  steps = MATH_PRESETS[0].steps,
  aspect = '16:9',
  theme = 'lavender',
  duration = 12,
} = {}) {
  const lo = Number.isFinite(Number(xMin)) ? Number(xMin) : 0;
  const hi = Number.isFinite(Number(xMax)) && Number(xMax) > lo ? Number(xMax) : lo + 3;
  const dur = Math.max(4, Math.min(30, Number(duration) || 12));
  const isVertical = aspect === '9:16';

  const N = 500;
  const xs = new Float64Array(N);
  for (let i = 0; i < N; i++) {
    xs[i] = lo + (i / (N - 1)) * (hi - lo);
  }
  const ys = evaluateMathExpr(expr, xs);
  let yMinVal = Infinity;
  let yMaxVal = -Infinity;
  for (let i = 0; i < N; i++) {
    if (ys[i] < yMinVal) yMinVal = ys[i];
    if (ys[i] > yMaxVal) yMaxVal = ys[i];
  }
  const yPad = Math.max(0.5, (yMaxVal - yMinVal) * 0.22);
  const yLo = Math.min(0, yMinVal) - yPad;
  const yHi = Math.max(0, yMaxVal) + yPad;
  const xPad = Math.max(0.25, (hi - lo) * 0.14);

  const regions = computeSignedRegions(xs, ys);
  const cleanSteps = (Array.isArray(steps) ? steps : String(steps || '').split('\n'))
    .map((s) => s.trim())
    .filter(Boolean);

  return {
    mode: 'math_explainer',
    id: `math-explainer-${Date.now()}`,
    name: `📐 ${title || 'Math Explainer'}`,
    shortName: title || 'Math Explainer',
    title: title || 'Math Explainer',
    expr: expr || '2*t - 2',
    xMin: lo,
    xMax: hi,
    xLo: lo - xPad * 0.3,
    xHi: hi + xPad,
    yLo,
    yHi,
    xs: Array.from(xs),
    ys: Array.from(ys),
    regions,
    steps: cleanSteps,
    aspect: isVertical ? '9:16' : '16:9',
    canvasW: isVertical ? 1080 : 1920,
    canvasH: isVertical ? 1920 : 1080,
    theme: MATH_THEMES[theme] ? theme : 'lavender',
    totalDuration: dur,
    musicDuration: dur,
  };
}

/**
 * Generates a gentle ambient marimba/bell chime track synced to the title,
 * each equation step entrance, and the area-sweep completion.
 */
export function synthesizeMathExplainerTrack(bp, sampleRate = SAMPLE_RATE) {
  const dur = bp.totalDuration || 12;
  const totalSamples = Math.ceil(dur * sampleRate);
  const left = new Float32Array(totalSamples);
  const right = new Float32Array(totalSamples);
  const twoPi = Math.PI * 2;
  const scaleHz = [261.63, 329.63, 392.0, 493.88, 523.25, 659.25, 783.99];

  const addChime = (tSec, hz, gain = 0.22, lenSec = 1.1, pan = 0) => {
    const start = Math.floor(tSec * sampleRate);
    const len = Math.floor(lenSec * sampleRate);
    const pL = Math.cos(((pan + 1) * Math.PI) / 4);
    const pR = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < len; i++) {
      const idx = start + i;
      if (idx < 0 || idx >= totalSamples) continue;
      const lt = i / sampleRate;
      const env = Math.min(1, lt / 0.012) * Math.exp(-lt * 3.2);
      const sig =
        (Math.sin(twoPi * hz * lt) * 0.72 + Math.sin(twoPi * hz * 2 * lt) * 0.22 * Math.exp(-lt * 6)) *
        env *
        gain;
      left[idx] += sig * pL;
      right[idx] += sig * pR;
    }
  };

  // Title chime
  addChime(0.05, scaleHz[0], 0.18, 1.4, 0);

  // Step entrance chimes
  const steps = bp.steps || [];
  const stepStart = 0.08 * dur;
  const perStep = (0.76 * dur) / Math.max(1, steps.length);
  steps.forEach((raw, idx) => {
    const isHl = raw.startsWith('!');
    const t = stepStart + idx * perStep;
    const hz = scaleHz[(idx + 1) % scaleHz.length];
    addChime(t, hz, isHl ? 0.24 : 0.16, isHl ? 1.4 : 0.9, (idx % 2 === 0 ? -0.25 : 0.25));
    if (isHl) addChime(t + 0.06, hz * 1.5, 0.14, 1.3, 0.2);
  });

  // Gentle chord when shaded area sweep completes
  const tSweepEnd = 0.72 * dur;
  addChime(tSweepEnd, 523.25, 0.16, 1.8, -0.2);
  addChime(tSweepEnd + 0.06, 659.25, 0.15, 1.8, 0.2);

  for (let i = 0; i < totalSamples; i++) {
    left[i] = Math.tanh(left[i] * 0.95);
    right[i] = Math.tanh(right[i] * 0.95);
  }
  return { left, right, sampleRate };
}

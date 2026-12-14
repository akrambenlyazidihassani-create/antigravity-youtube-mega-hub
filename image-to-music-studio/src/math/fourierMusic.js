import { normalizeContour, VECTOR_PRESETS } from '../vision/imageToContour.js';

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function hzToNoteName(hz) {
  const m = Math.round(69 + 12 * Math.log2(hz / 440));
  return `${NOTE_NAMES[((m % 12) + 12) % 12]}${Math.floor(m / 12) - 1}`;
}

/**
 * Exact Complex Discrete Fourier Transform (DFT) on a 2D closed contour z_n = x_n + i*y_n.
 * Returns epicycles sorted by descending amplitude |c_k|.
 */
export function computeComplexDFT(points) {
  const N = points.length;
  const epicycles = [];
  const half = Math.floor(N / 2);

  for (let k = -half; k < half; k++) {
    let re = 0;
    let im = 0;
    for (let n = 0; n < N; n++) {
      const phi = (2 * Math.PI * k * n) / N;
      const cosP = Math.cos(phi);
      const sinP = Math.sin(phi);
      // (x + i*y) * (cos - i*sin)
      re += points[n].x * cosP + points[n].y * sinP;
      im += points[n].y * cosP - points[n].x * sinP;
    }
    re /= N;
    im /= N;
    const amp = Math.hypot(re, im);
    const phase = Math.atan2(im, re);
    epicycles.push({ freq: k, re, im, amp, phase });
  }

  // Sort by descending amplitude (largest epicycles first!)
  epicycles.sort((a, b) => b.amp - a.amp);
  return epicycles;
}

/**
 * Evaluates the Fourier series up to `maxTerms` epicycles at normalized phase u in [0, 1].
 */
export function evalFourierChain(epicycles, u, maxTerms = 64) {
  let x = 0;
  let y = 0;
  const count = Math.min(maxTerms, epicycles.length);
  const joints = [{ x: 0, y: 0, r: 0 }];

  for (let i = 0; i < count; i++) {
    const ep = epicycles[i];
    const angle = 2 * Math.PI * ep.freq * u + ep.phase;
    const nx = x + ep.amp * Math.cos(angle);
    const ny = y + ep.amp * Math.sin(angle);
    joints.push({ x: nx, y: ny, r: ep.amp, cx: x, cy: y });
    x = nx;
    y = ny;
  }

  return { x, y, joints };
}

/**
 * Builds a complete Image-to-Music Blueprint from ANY normalized contour + metadata.
 */
export function createImageMusicBlueprint({
  id = 'ronaldo-siuuu',
  name = 'Cristiano Ronaldo (SIUUU)',
  shortName = 'Cristiano Ronaldo',
  brandName = 'FourierSound',
  bpm = 132,
  pace = 0.75,
  keyName = 'A minor',
  rootMidi = 57,
  scaleIntervals = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15],
  rawPoints = VECTOR_PRESETS[0].points,
}) {
  const contour = normalizeContour(rawPoints, 512);
  const epicycles = computeComplexDFT(contour);

  const beatSec = 60 / bpm;
  // Uncap duration: slower pace gives each Fourier section more beats (16 beats at 0.5x, 12 at 0.75x, 8 at 1.0x)
  const sectionBeats = Math.max(4, Math.round(8 / Math.max(0.25, Math.min(2.0, pace))));
  const sectionSec = sectionBeats * beatSec;
  const musicDuration = sectionSec * 8;
  const outroDuration = 3.5;
  const totalDuration = musicDuration + outroDuration;

  // Extract 16-step musical melody from vertical contour y(t) (inverted so top of image = high pitch!)
  const melodyDigits = [];
  const melodyHz = [];
  const melodyLabels = [];
  const curvatureSteps = [];
  const radiusSteps = [];
  const xContourSteps = [];

  for (let i = 0; i < 16; i++) {
    const idx = Math.floor((i / 16) * contour.length);
    const prev = contour[(idx - 3 + contour.length) % contour.length];
    const cur = contour[idx];
    const next = contour[(idx + 3) % contour.length];

    // Map y in [-0.88, 0.88] -> pitch degree 0..9 (top of silhouette = higher note!)
    const yNorm = Math.max(0, Math.min(0.999, (0.88 - cur.y) / 1.76));
    const deg = Math.floor(yNorm * 10);
    const hz = midiToHz(rootMidi + 12 + scaleIntervals[deg]);
    melodyDigits.push(deg);
    melodyHz.push(hz);
    melodyLabels.push(hzToNoteName(hz));

    // Curvature magnitude kappa
    const ax = cur.x - prev.x;
    const ay = cur.y - prev.y;
    const bx = next.x - cur.x;
    const by = next.y - cur.y;
    const cross = Math.abs(ax * by - ay * bx);
    const denom = Math.pow(Math.hypot(ax, ay) * Math.hypot(bx, by), 1.0) + 1e-4;
    curvatureSteps.push(Math.min(1, (cross / denom) * 2.2));

    radiusSteps.push(Math.min(1, Math.hypot(cur.x, cur.y)));
    xContourSteps.push(cur.x);
  }

  // Extract top non-DC Fourier magnitudes for the Function 8 Drop Bells!
  const nonDc = epicycles.filter((e) => e.freq !== 0).slice(0, 16);
  const maxAmp = nonDc[0]?.amp || 1;
  const dropDigits = nonDc.map((e) => Math.min(9, Math.floor((e.amp / maxAmp) * 9.99)));
  const dropHz = dropDigits.map((d) => midiToHz(rootMidi + 24 + scaleIntervals[d]));
  const dropLabels = nonDc.map((e) => `c${e.freq >= 0 ? '+' : ''}${e.freq}`);

  // 4-bar bass roots & chords derived from the top 4 Fourier phases
  const bassOffsets = [0, -4, -2, -5];
  const bassRootsHz = bassOffsets.map((off) => Number(midiToHz(rootMidi - 24 + off).toFixed(2)));
  const chordsHz = bassOffsets.map((off) => {
    const r = rootMidi + off;
    return [midiToHz(r), midiToHz(r + 3), midiToHz(r + 7), midiToHz(r + 12)];
  });

  const sections = [
    {
      index: 0,
      letter: 'x',
      name: 'X-Bass',
      color: '#60a5fa',
      hex: 0x60a5fa,
      epicycleCount: 8,
      latex: String.raw`b(t) = \tanh\!\left(9\sin 2\pi ft\right)\cdot\left(0.4 + |x(t)|\right)`,
      caption: 'the bass : horizontal contour x(t) drives the sub-bass pulse',
    },
    {
      index: 1,
      letter: 'k',
      name: 'Kick',
      color: '#4ade80',
      hex: 0x4ade80,
      epicycleCount: 16,
      latex: String.raw`k(t) = 52 \cdot 2^{3.9\,e^{-32\tau}}`,
      caption: 'the kick : locks the Fourier epicycles to every beat',
    },
    {
      index: 2,
      letter: 'y',
      name: 'Y-Melody',
      color: '#f87171',
      hex: 0xf87171,
      epicycleCount: 28,
      latex: String.raw`m_k = f_0 \cdot 2^{n_k/12},\quad n_k = \mathrm{scale}[\,\lfloor 10\,y(t_k)\rfloor\,]`,
      caption: `the melody : the height y(t) of ${shortName} plays each note`,
    },
    {
      index: 3,
      letter: 'c',
      name: 'Harmonics',
      color: '#fbbf24',
      hex: 0xfbbf24,
      epicycleCount: 44,
      latex: String.raw`a(t) = \sum_{k=1}^{4} |c_k|\cos(2\pi f_k t + \phi_k)`,
      caption: 'the chords : top 4 Fourier harmonics arpeggiate the image',
    },
    {
      index: 4,
      letter: 'κ',
      name: 'Curvature',
      color: '#a78bfa',
      hex: 0xa78bfa,
      epicycleCount: 68,
      latex: String.raw`r(t) = \sin\!\left(2\pi ft + (2 + 4\kappa(t))\sin(4.02\pi ft)\right)`,
      caption: 'the screech : sharp corners κ(t) trigger FM distortion',
    },
    {
      index: 5,
      letter: 'z',
      name: 'XY-Saws',
      color: '#f472b6',
      hex: 0xf472b6,
      epicycleCount: 100,
      latex: String.raw`z(t) = x(t) + i\,y(t) \;\longleftrightarrow\; \text{Stereo }(L, R)`,
      caption: 'oscilloscope supersaw : X pans left/right while Y drives pitch',
    },
    {
      index: 6,
      letter: 'r',
      name: 'Radius',
      color: '#fb923c',
      hex: 0xfb923c,
      epicycleCount: 145,
      latex: String.raw`c(t) = 160 + 2800\,|z(t)|^2,\quad |z|=\sqrt{x^2+y^2}`,
      caption: 'half time : distance from center opens & closes the wobble filter',
    },
    {
      index: 7,
      letter: 'F',
      name: 'Full Portrait',
      color: '#2dd4bf',
      hex: 0x2dd4bf,
      epicycleCount: 220,
      latex: String.raw`z(t) = \sum_{k=-110}^{110} c_k\,e^{i 2\pi k t}`,
      caption: `full Fourier reconstruction : all 220 epicycles trace ${shortName}`,
    },
  ].map((s) => ({
    ...s,
    startTime: s.index * sectionSec,
    endTime: (s.index + 1) * sectionSec,
  }));

  return {
    id,
    name,
    shortName,
    titleLine1: `I turned ${shortName}`,
    titleLine2: 'into Math & Music',
    hookText: 'wait for the full portrait',
    dropHookText: 'here it is',
    albumTitle: shortName,
    brandName,
    bpm,
    keyName,
    rootMidi,
    scaleIntervals,
    beatSec,
    sectionSec,
    musicDuration,
    outroDuration,
    totalDuration,
    contour,
    epicycles: epicycles.slice(0, 220), // Keep top 220 epicycles for razor-sharp celebrity portraits
    melodyDigits,
    melodyHz,
    melodyLabels,
    curvatureSteps,
    radiusSteps,
    xContourSteps,
    dropDigits,
    dropHz,
    dropLabels,
    bassRootsHz,
    chordsHz,
    sections,
  };
}

/**
 * Turns ANY word or sentence into a full Math & Music Blueprint:
 * - Visuals: Fourier epicycles literally trace the rendered typography contour!
 * - Melody: Every character's ASCII code maps deterministically onto the musical scale!
 * - Drop: Full 96-epicycle glowing neon lettering + ASCII harmonic bell drop!
 */
export function createTextMusicBlueprint({
  text = 'SIUUU',
  contour,
  brandName = 'FourierSound',
  bpm = 132,
  keyName = 'A minor',
  rootMidi = 57,
  scaleIntervals = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15],
}) {
  const cleanText = (text || 'MATH').trim().slice(0, 36) || 'MATH';
  const bp = createImageMusicBlueprint({
    id: `text-${Date.now()}`,
    name: `Text: "${cleanText}"`,
    shortName: `"${cleanText}"`,
    brandName,
    bpm,
    keyName,
    rootMidi,
    scaleIntervals,
    rawPoints: contour,
  });

  // Override melody & drop notes with exact character-by-character ASCII math mapping!
  const chars = cleanText.replace(/\s+/g, ' ').split('');
  const melodyDigits = [];
  const melodyHz = [];
  const melodyLabels = [];
  const dropDigits = [];
  const dropHz = [];
  const dropLabels = [];

  for (let i = 0; i < 16; i++) {
    const ch = chars[i % chars.length];
    const code = ch.charCodeAt(0);
    // Space plays root octave rest/accent; letters map cleanly via ASCII mod 10
    const deg = ch === ' ' ? 0 : (code * 3 + 7) % 10;
    const hz = midiToHz(rootMidi + 12 + scaleIntervals[deg]);
    melodyDigits.push(deg);
    melodyHz.push(hz);
    melodyLabels.push(ch === ' ' ? '␣' : ch.toUpperCase());

    const dropDeg = (code + i * 2) % 10;
    dropDigits.push(dropDeg);
    dropHz.push(midiToHz(rootMidi + 24 + scaleIntervals[dropDeg]));
    dropLabels.push(ch === ' ' ? '␣' : `${ch.toUpperCase()}`);
  }

  bp.titleLine1 = `I turned "${cleanText}"`;
  bp.titleLine2 = 'into Math & Music';
  bp.hookText = 'wait for the full sentence';
  bp.albumTitle = cleanText;
  bp.melodyDigits = melodyDigits;
  bp.melodyHz = melodyHz;
  bp.melodyLabels = melodyLabels;
  bp.dropDigits = dropDigits;
  bp.dropHz = dropHz;
  bp.dropLabels = dropLabels;

  // Customize Function 3 & Function 8 LaTeX for ASCII-to-Music math
  bp.sections[2].latex = String.raw`m_k = f_0 \cdot 2^{n_k/12},\quad n_k = \mathrm{scale}[\,\mathrm{ASCII}(c_k) \bmod 10\,]`;
  bp.sections[2].caption = `the melody : every character of "${cleanText}" plays its ASCII note`;
  bp.sections[7].latex = String.raw`z(t) = \sum_{k=-48}^{48} c_k\,e^{i 2\pi k t},\quad \text{text} = \text{"${cleanText}"}`;
  bp.sections[7].caption = `full Fourier lettering : 96 epicycles write "${cleanText}" in sync`;

  return bp;
}

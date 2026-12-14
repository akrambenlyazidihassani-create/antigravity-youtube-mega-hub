import { createBlueprint, midiToHz, NOTE_NAMES } from './blueprint.js';

// Real mathematical sequence generators
function collatzSeq(start = 27, count = 16) {
  const out = [];
  let n = start;
  for (let i = 0; i < count; i++) {
    out.push(n);
    n = n % 2 === 0 ? n / 2 : 3 * n + 1;
    if (n <= 1) n = start + i + 4;
  }
  return out;
}

function logisticChaosSeq(r = 3.92, x0 = 0.37, count = 16) {
  const out = [];
  let x = x0;
  for (let i = 0; i < count; i++) {
    x = r * x * (1 - x);
    out.push(Math.floor(x * 10));
  }
  return out;
}

function mandelbrotSeq(cRe = -0.74, cIm = 0.18, count = 16) {
  const out = [];
  let zr = 0;
  let zi = 0;
  for (let i = 0; i < count; i++) {
    const nr = zr * zr - zi * zi + cRe;
    const ni = 2 * zr * zi + cIm;
    zr = nr;
    zi = ni;
    const mag = Math.sqrt(zr * zr + zi * zi);
    if (mag > 4) {
      zr *= 0.25;
      zi *= 0.25;
    }
    out.push(Math.floor(mag * 4.5) % 10);
  }
  return out;
}

const EULER_DIGITS = '27182818284590452353602874713526'.split('').map(Number);
const SQRT2_DIGITS = '14142135623730950488016887242096'.split('').map(Number);
const PRIME_GAPS = [1, 2, 2, 4, 2, 4, 2, 4, 6, 2, 6, 4, 2, 4, 6, 6];
const PASCAL_ROW = [1, 7, 21, 35, 35, 21, 7, 1, 1, 8, 28, 56, 70, 56, 28, 8];

export const MATH_CONCEPTS = [
  {
    id: 'collatz',
    name: 'Collatz (3n+1)',
    titleLine1: 'I turned 3n+1 Chaos',
    albumTitle: 'Collatz Drop',
    melodySymbol: 'C',
    dropSymbol: '3n+1',
    getSequences: (seed) => {
      const start = [27, 31, 41, 47, 55][seed % 5];
      const seq = collatzSeq(start, 16);
      return {
        melodyDigits: seq.map((v) => v % 10),
        melodyLabels: seq.map((v) => String(v)),
        dropDigits: seq.map((v, i) => (v + i * 3) % 10),
        dropLabels: seq.map((v) => String(v)),
        melodyFormulaLatex: String.raw`C_{k+1} = \begin{cases} C_k/2 & \text{even} \\ 3C_k+1 & \text{odd} \end{cases},\; C_0 = ${start}`,
        melodyCaption: `the melody : Collatz hailstone orbit starting at n = ${start}`,
        dropFormulaLatex: String.raw`n_k = C_k \bmod 10,\quad \text{unsolved since 1937}`,
        dropCaption: 'the Collatz hailstone sequence crashes into the final drop',
      };
    },
  },
  {
    id: 'euler',
    name: "Euler's e (2.718)",
    titleLine1: "I turned Euler's e",
    albumTitle: 'Exponential',
    melodySymbol: 'e',
    dropSymbol: 'e^k',
    getSequences: () => ({
      melodyDigits: EULER_DIGITS.slice(0, 16),
      melodyLabels: EULER_DIGITS.slice(0, 16).map(String),
      dropDigits: EULER_DIGITS.slice(16, 32),
      dropLabels: EULER_DIGITS.slice(16, 32).map(String),
      melodyFormulaLatex: String.raw`e = \sum_{k=0}^{\infty}\frac{1}{k!} = 2.71828\ldots`,
      melodyCaption: "the melody : every 8th note plays the next digit of Euler's number e",
      dropFormulaLatex: String.raw`n_k = \text{digit}_{k+16}(e)`,
      dropCaption: 'digits 17–32 of e drive the exponential bell drop',
    }),
  },
  {
    id: 'chaos',
    name: 'Chaos Logistic Map',
    titleLine1: 'I turned Chaos Theory',
    albumTitle: 'Bifurcation',
    melodySymbol: 'x',
    dropSymbol: 'r',
    getSequences: (seed) => {
      const rVal = [3.89, 3.92, 3.96, 3.99][seed % 4];
      const seq = logisticChaosSeq(rVal, 0.31 + (seed % 5) * 0.09, 16);
      const dropSeq = logisticChaosSeq(3.98, 0.23 + (seed % 4) * 0.11, 16);
      return {
        melodyDigits: seq,
        melodyLabels: seq.map((d) => `0.${d}`),
        dropDigits: dropSeq,
        dropLabels: dropSeq.map((d) => `0.${d}`),
        melodyFormulaLatex: String.raw`x_{n+1} = ${rVal}\,x_n(1 - x_n)`,
        melodyCaption: `the melody : deterministic chaos at r = ${rVal}`,
        dropFormulaLatex: String.raw`n_k = \lfloor 10\,x_k \rfloor,\quad r \to 4`,
        dropCaption: 'chaotic bifurcation explodes on the final drop',
      };
    },
  },
  {
    id: 'mandelbrot',
    name: 'Mandelbrot Fractal',
    titleLine1: 'I turned a Fractal',
    albumTitle: 'Mandelbrot',
    melodySymbol: 'z',
    dropSymbol: '|z|',
    getSequences: (seed) => {
      const cRe = [-0.74, -0.52, -0.81, -0.38][seed % 4];
      const cIm = [0.18, 0.54, 0.16, 0.61][seed % 4];
      const seq = mandelbrotSeq(cRe, cIm, 16);
      return {
        melodyDigits: seq,
        melodyLabels: seq.map(String),
        dropDigits: seq.map((d, i) => (d + 2 + (i % 3)) % 10),
        dropLabels: seq.map((d) => `|z|=${d}`),
        melodyFormulaLatex: String.raw`z_{n+1} = z_n^2 + (${cRe} + ${cIm}i)`,
        melodyCaption: 'the melody : complex orbit magnitude on the Mandelbrot boundary',
        dropFormulaLatex: String.raw`n_k = \lfloor 4.5\,|z_k| \rfloor \bmod 10`,
        dropCaption: 'the fractal orbit escapes into the final drop',
      };
    },
  },
  {
    id: 'sqrt2',
    name: '√2 (Pythagoras)',
    titleLine1: 'I turned √2 into',
    albumTitle: 'Pythagoras',
    melodySymbol: String.raw`\sqrt{2}`,
    dropSymbol: 'q',
    getSequences: () => ({
      melodyDigits: SQRT2_DIGITS.slice(0, 16),
      melodyLabels: SQRT2_DIGITS.slice(0, 16).map(String),
      dropDigits: SQRT2_DIGITS.slice(16, 32),
      dropLabels: SQRT2_DIGITS.slice(16, 32).map(String),
      melodyFormulaLatex: String.raw`\sqrt{2} = 1.41421356\ldots,\quad m = f_0\cdot 2^{n/12}`,
      melodyCaption: 'the melody : the first irrational number in history (√2)',
      dropFormulaLatex: String.raw`n_k = \text{digit}_k(\sqrt{2})`,
      dropCaption: 'infinite non-repeating digits of √2 power the drop',
    }),
  },
  {
    id: 'prime-gaps',
    name: 'Prime Gaps',
    titleLine1: 'I turned Prime Gaps',
    albumTitle: 'Riemann',
    melodySymbol: 'g',
    dropSymbol: String.raw`\Delta p`,
    getSequences: () => ({
      melodyDigits: PRIME_GAPS,
      melodyLabels: PRIME_GAPS.map(String),
      dropDigits: PASCAL_ROW.map((v) => v % 10),
      dropLabels: PASCAL_ROW.map(String),
      melodyFormulaLatex: String.raw`g_k = p_{k+1} - p_k`,
      melodyCaption: 'the melody : exact gaps between consecutive prime numbers',
      dropFormulaLatex: String.raw`n_k = \binom{n}{k} \bmod 10`,
      dropCaption: "Pascal's triangle harmonics ignite the final drop",
    }),
  },
];

export const MUSIC_GENRES = [
  {
    id: 'gd-techno',
    name: 'Geometry Dash Techno',
    titleLine2: 'Geometry Dash music',
    bpmRange: [128, 138],
    scaleIntervals: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15], // Natural minor
    scaleType: 'minor',
    bassDrive: 9.0,
    kickSweep: 3.9,
    detuneStep: 0.11,
    wobbleSpanHz: 2600,
  },
  {
    id: 'cyber-phonk',
    name: 'Cyber Phonk',
    titleLine2: 'Cyber Phonk music',
    bpmRange: [136, 146],
    scaleIntervals: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15], // Phrygian
    scaleType: 'Phrygian',
    bassDrive: 12.0,
    kickSweep: 4.3,
    detuneStep: 0.09,
    wobbleSpanHz: 2900,
  },
  {
    id: 'synthwave',
    name: 'Dark Synthwave',
    titleLine2: 'Dark Synthwave',
    bpmRange: [112, 124],
    scaleIntervals: [0, 2, 3, 5, 7, 9, 10, 12, 14, 15], // Dorian
    scaleType: 'Dorian',
    bassDrive: 7.2,
    kickSweep: 3.4,
    detuneStep: 0.15,
    wobbleSpanHz: 3200,
  },
  {
    id: 'dubstep',
    name: 'Melodic Dubstep',
    titleLine2: 'Dubstep music',
    bpmRange: [138, 148],
    scaleIntervals: [0, 2, 3, 5, 7, 8, 11, 12, 14, 15], // Harmonic minor
    scaleType: 'Harmonic minor',
    bassDrive: 10.5,
    kickSweep: 4.1,
    detuneStep: 0.13,
    wobbleSpanHz: 3600,
  },
  {
    id: 'hyperpop',
    name: 'Hyperpop Glitch',
    titleLine2: 'Hyperpop music',
    bpmRange: [150, 162],
    scaleIntervals: [0, 2, 4, 6, 7, 9, 11, 12, 14, 16], // Lydian
    scaleType: 'Lydian',
    bassDrive: 8.5,
    kickSweep: 3.8,
    detuneStep: 0.16,
    wobbleSpanHz: 3000,
  },
];

// Classic EDM chord progressions in scale semitone offsets
const PROGRESSIONS = [
  [0, -4, -2, -5], // i - VI - VII - v
  [0, -4, 3, -2],  // i - VI - III - VII
  [0, 5, 3, 7],    // i - iv - III - v
  [0, 1, 3, 1],    // Phrygian dark tension
];

let genCounter = 1;

/**
 * Generates a brand-new, unique Math → Music Blueprint + Viral YouTube Shorts metadata.
 */
export function generateViralIdeaAndMusic({ conceptId = 'random', genreId = 'random', brandName = 'MathDash' } = {}) {
  const seed = genCounter++ + Math.floor(Math.random() * 997);
  const concept =
    conceptId === 'random'
      ? MATH_CONCEPTS[seed % MATH_CONCEPTS.length]
      : MATH_CONCEPTS.find((c) => c.id === conceptId) || MATH_CONCEPTS[0];

  const genre =
    genreId === 'random'
      ? MUSIC_GENRES[(seed * 3 + 1) % MUSIC_GENRES.length]
      : MUSIC_GENRES.find((g) => g.id === genreId) || MUSIC_GENRES[0];

  const bpm =
    genre.bpmRange[0] + (seed % (genre.bpmRange[1] - genre.bpmRange[0] + 1));

  // Pick a musical root key (D, E, F, F#, G, A, B)
  const rootChoices = [50, 52, 53, 54, 55, 57, 59];
  const rootMidi = rootChoices[(seed * 5) % rootChoices.length];
  const rootName = NOTE_NAMES[rootMidi % 12];
  const keyName = `${rootName} ${genre.scaleType}`;

  const prog = PROGRESSIONS[seed % PROGRESSIONS.length];
  const bassRootsHz = prog.map((off) => Number(midiToHz(rootMidi - 24 + off).toFixed(2)));
  const third = genre.scaleType === 'Lydian' ? 4 : 3;
  const chordsHz = prog.map((off) => {
    const r = rootMidi + off;
    return [midiToHz(r), midiToHz(r + third), midiToHz(r + 7), midiToHz(r + 12)];
  });

  const seqData = concept.getSequences(seed);
  const melodyHz = seqData.melodyDigits.map((d) =>
    midiToHz(rootMidi + 12 + genre.scaleIntervals[Math.abs(d) % genre.scaleIntervals.length])
  );
  const dropHz = seqData.dropDigits.map((d) =>
    midiToHz(rootMidi + 24 + genre.scaleIntervals[Math.abs(d) % genre.scaleIntervals.length])
  );

  // Rhythmic gate pattern with procedural variation
  const gatePattern = Array.from({ length: 16 }, (_, i) =>
    i % 4 === 0 || ((i * 7 + seed) % 5 === 0) ? 1 : 0
  );

  const blueprint = createBlueprint({
    id: `idea-${concept.id}-${genre.id}-${seed}`,
    titleLine1: concept.titleLine1,
    titleLine2: genre.titleLine2,
    albumTitle: concept.albumTitle,
    brandName,
    sourceLabel: `Generated: ${concept.name} × ${genre.name}`,
    bpm,
    keyName,
    rootMidi,
    scaleIntervals: genre.scaleIntervals,
    bassRootsHz,
    chordsHz,
    melodyHz,
    melodyLabels: seqData.melodyLabels,
    melodyDigits: seqData.melodyDigits,
    dropHz,
    dropLabels: seqData.dropLabels,
    dropDigits: seqData.dropDigits,
    gatePattern,
    screechNotesHz: [melodyHz[0], melodyHz[4], melodyHz[8], melodyHz[12]],
    bassDrive: genre.bassDrive,
    kickBaseHz: Math.round(46 + (rootMidi % 7) * 1.5),
    kickSweep: genre.kickSweep,
    detuneStep: genre.detuneStep,
    wobbleSpanHz: genre.wobbleSpanHz,
    melodyFormulaLatex: seqData.melodyFormulaLatex,
    melodyCaption: seqData.melodyCaption,
    dropFormulaLatex: seqData.dropFormulaLatex,
    dropCaption: seqData.dropCaption,
    melodySymbol: concept.melodySymbol,
    dropSymbol: concept.dropSymbol,
  });

  const ytTitle = `${concept.titleLine1} into ${genre.titleLine2} 🎵📐 #math #music #geometrydash`;
  const ytDescription = `${concept.titleLine1} into ${genre.titleLine2} (${bpm} BPM, ${keyName}) 🎵📐
Every single sound is synthesized directly from the 8 math equations on screen, and the 3D level reacts to every note.
Wait for function 8 — the final drop 🔔

The 8 functions:
1. Bass — distorted tanh sub-bass (3 hits between every beat)
2. Kick — falling exponential pitch drop on every beat
3. Melody — ${seqData.melodyCaption}
4. Arpeggio — triangle wave walking the ${keyName} chords
5. Screech — FM sine inside a sine
6. Supersaw — 7 detuned saws with harmony underneath
7. Wobble — sin² resonant filter accelerating in half-time
8. Drop — ${seqData.dropCaption}

Which function sounded the best? Comment 1–8 👇

#math #music #geometrydash #edm #coding #shorts`;

  return { blueprint, ytTitle, ytDescription, concept, genre };
}

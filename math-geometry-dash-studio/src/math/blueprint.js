/**
 * Universal TrackBlueprint schema & built-in musical presets.
 * Any uploaded audio file is analyzed into this exact same blueprint format,
 * driving the DSP synthesizer, 3D Geometry Dash viewport, live graphs, and KaTeX HUD.
 */

export const PI_DIGITS =
  '3141592653589793238462643383279502884197169399375105820974944592'
    .split('')
    .map(Number);

export const FIB_NUMBERS = (() => {
  const arr = [1, 1];
  for (let i = 2; i < 32; i++) arr.push(arr[i - 1] + arr[i - 2]);
  return arr;
})();

export const PRIME_NUMBERS = [
  2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53,
  59, 61, 67, 71, 73, 79, 83, 89, 97, 101, 103, 107, 109, 113, 127, 131,
];

export const GOLDEN_DIGITS =
  '1618033988749894848204586834365638117720309179805762862135448622'
    .split('')
    .map(Number);

export const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export function hzToMidi(hz) {
  if (!hz || hz <= 0) return 69;
  return 69 + 12 * Math.log2(hz / 440);
}

export function hzToNoteName(hz) {
  const m = Math.round(hzToMidi(hz));
  const name = NOTE_NAMES[((m % 12) + 12) % 12];
  const oct = Math.floor(m / 12) - 1;
  return `${name}${oct}`;
}

export function getWobbleRate(sectionLocalBeat) {
  if (sectionLocalBeat < 3) return 2;
  if (sectionLocalBeat < 5.5) return 4 / 3;
  return 1;
}

/**
 * Builds a complete, normalized TrackBlueprint from musical parameters.
 */
export function createBlueprint({
  id = 'custom',
  titleLine1 = 'I turned math into',
  titleLine2 = 'Geometry Dash music',
  hookText = 'wait for the last one',
  dropHookText = 'here it is',
  albumTitle = 'Irrational',
  brandName = 'MathDash',
  sourceLabel = 'Pure Math Preset',
  bpm = 128,
  keyName = 'A minor',
  rootMidi = 57, // A3
  scaleIntervals = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15],
  bassRootsHz = [55.0, 43.65, 65.41, 49.0],
  chordsHz = [
    [220.0, 261.63, 329.63, 440.0],
    [174.61, 220.0, 261.63, 349.23],
    [261.63, 329.63, 392.0, 523.25],
    [196.0, 246.94, 293.66, 392.0],
  ],
  melodyHz = null,
  melodyLabels = null,
  melodyDigits = null,
  dropHz = null,
  dropLabels = null,
  dropDigits = null,
  gatePattern = [1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 1, 0, 1, 1, 0, 0],
  screechNotesHz = [392.0, 440.0, 349.23, 329.63],
  bassDrive = 8.5,
  bassDecay = 0.068,
  kickBaseHz = 52,
  kickSweep = 3.9,
  kickDecay = 32,
  detuneStep = 0.107,
  wobbleMinHz = 150,
  wobbleSpanHz = 2600,
  melodyFormulaLatex = String.raw`m = 440 \cdot 2^{n/12},\quad n = \mathrm{scale}[\,\text{digit of }\pi\,]`,
  melodyCaption = 'the melody : every 8th note plays the next digit of π',
  dropFormulaLatex = String.raw`n_k = F_k \bmod 10`,
  dropCaption = 'the last digit of every Fibonacci number',
  melodySymbol = String.raw`\pi`,
  dropSymbol = 'F',
}) {
  const beatSec = 60 / bpm;
  const sectionBeats = 8;
  const sectionSec = sectionBeats * beatSec;
  const musicDuration = sectionSec * 8;
  const outroDuration = 3.5;
  const totalDuration = musicDuration + outroDuration;

  // Default melody from pi digits if not supplied
  const finalMelodyDigits = melodyDigits || PI_DIGITS.slice(0, 16);
  const finalMelodyHz =
    melodyHz ||
    finalMelodyDigits.map((d) =>
      midiToHz(rootMidi + 12 + scaleIntervals[Math.abs(d) % scaleIntervals.length])
    );
  const finalMelodyLabels = melodyLabels || finalMelodyDigits.map((d) => String(d));

  // Default drop from Fibonacci mod 10 if not supplied
  const finalDropLabels = dropLabels || FIB_NUMBERS.slice(0, 16).map((n) => String(n));
  const finalDropDigits = dropDigits || FIB_NUMBERS.slice(0, 16).map((n) => n % 10);
  const finalDropHz =
    dropHz ||
    finalDropDigits.map((d) =>
      midiToHz(rootMidi + 24 + scaleIntervals[Math.abs(d) % scaleIntervals.length])
    );

  const beatModStr = beatSec.toFixed(4);
  const kickSubLatex = String.raw`y(t) = ${kickSweep.toFixed(1)}\,e^{-${Math.round(kickDecay)}\tau} + 0.26\sin\!\left(213\,(t \bmod ${beatModStr})\right)`;

  const sections = [
    {
      index: 0,
      letter: 'b',
      name: 'Bass',
      color: '#60a5fa',
      hex: 0x60a5fa,
      mode: 'cube',
      latex: String.raw`b(t) = \tanh\!\left(${bassDrive.toFixed(1)}\sin 2\pi(ft + 4(1 - e^{-40t}))\right)e^{-t/${bassDecay.toFixed(3)}}`,
      caption: 'the bass : three hits between every beat',
    },
    {
      index: 1,
      letter: 'k',
      name: 'Kick',
      color: '#4ade80',
      hex: 0x4ade80,
      mode: 'ball',
      latex: String.raw`k(t) = ${Math.round(kickBaseHz)} \cdot 2^{y(t)}`,
      subLatex: kickSubLatex,
      caption: 'the kick : one falling exponential on every beat',
    },
    {
      index: 2,
      letter: 'm',
      name: 'Melody',
      color: '#f87171',
      hex: 0xf87171,
      mode: 'cube',
      latex: melodyFormulaLatex,
      caption: melodyCaption,
    },
    {
      index: 3,
      letter: 'a',
      name: 'Arpeggio',
      color: '#fbbf24',
      hex: 0xfbbf24,
      mode: 'ufo',
      latex: String.raw`a(x) = \mathrm{chord}\!\left[\,3 - \left|\,x \bmod 6 - 3\,\right|\,\right]`,
      caption: 'the arpeggio : a triangle wave walks the chord',
    },
    {
      index: 4,
      letter: 'r',
      name: 'Screech',
      color: '#a78bfa',
      hex: 0xa78bfa,
      mode: 'cube_fast',
      latex: String.raw`r(t) = \sin\!\left(2\pi ft + (3 + 2.5\sin 12\pi t)\sin(4.02\pi ft)\right)`,
      caption: 'the screech : a sine inside a sine',
    },
    {
      index: 5,
      letter: 's',
      name: 'Saws',
      color: '#f472b6',
      hex: 0xf472b6,
      mode: 'cube_orbs',
      latex: String.raw`s(t) = \frac{1}{7}\sum_{k=-3}^{3}\mathrm{saw}\!\left(2^{${detuneStep.toFixed(3)}k/12}\,ft\right)`,
      caption: '7 detuned saws play the melody, with a harmony under it',
    },
    {
      index: 6,
      letter: 'c',
      name: 'Wobble',
      color: '#fb923c',
      hex: 0xfb923c,
      mode: 'wave',
      latex: String.raw`c(x) = ${Math.round(wobbleMinHz)} + ${Math.round(wobbleSpanHz)}\sin^2\!\left(\pi x / r\right),\quad r = 2 \to \tfrac{4}{3} \to 1`,
      caption: 'half time : the wobble bass filter opens and closes, faster and faster',
    },
    {
      index: 7,
      letter: 'F',
      name: 'Drop',
      color: '#2dd4bf',
      hex: 0x2dd4bf,
      mode: 'cube_drop',
      latex: dropFormulaLatex,
      caption: dropCaption,
    },
  ].map((s) => ({
    ...s,
    startTime: s.index * sectionSec,
    endTime: (s.index + 1) * sectionSec,
  }));

  return {
    id,
    titleLine1,
    titleLine2,
    hookText,
    dropHookText,
    albumTitle,
    brandName,
    sourceLabel,
    bpm,
    keyName,
    rootMidi,
    scaleIntervals,
    beatSec,
    sectionBeats,
    sectionSec,
    musicDuration,
    outroDuration,
    totalDuration,
    bassRootsHz,
    chordsHz,
    melodyHz: finalMelodyHz,
    melodyLabels: finalMelodyLabels,
    melodyDigits: finalMelodyDigits,
    dropHz: finalDropHz,
    dropLabels: finalDropLabels,
    dropDigits: finalDropDigits,
    gatePattern,
    screechNotesHz,
    bassDrive,
    bassDecay,
    kickBaseHz,
    kickSweep,
    kickDecay,
    detuneStep,
    wobbleMinHz,
    wobbleSpanHz,
    melodySymbol,
    dropSymbol,
    sections,
  };
}

export const PRESETS = [
  createBlueprint({
    id: 'irrational-pi',
    titleLine1: 'I turned math into',
    titleLine2: 'Geometry Dash music',
    albumTitle: 'Irrational',
    sourceLabel: 'Preset: π & Fibonacci (128 BPM)',
    bpm: 128,
    keyName: 'A minor',
  }),
  createBlueprint({
    id: 'cyber-phonk-primes',
    titleLine1: 'I turned Primes into',
    titleLine2: 'Cyber Phonk music',
    albumTitle: 'Prime Drift',
    sourceLabel: 'Preset: Prime Numbers Phonk (140 BPM)',
    bpm: 140,
    keyName: 'E Phrygian',
    rootMidi: 52, // E3
    scaleIntervals: [0, 1, 3, 5, 7, 8, 10, 12, 13, 15],
    bassRootsHz: [41.2, 43.65, 49.0, 41.2], // E1, F1, G1, E1
    chordsHz: [
      [164.81, 196.0, 246.94, 329.63], // Em
      [174.61, 220.0, 261.63, 349.23], // F
      [196.0, 246.94, 293.66, 392.0],  // G
      [164.81, 196.0, 246.94, 329.63], // Em
    ],
    melodyDigits: PRIME_NUMBERS.slice(0, 16).map((p) => p % 10),
    melodyLabels: PRIME_NUMBERS.slice(0, 16).map((p) => String(p)),
    dropDigits: PRIME_NUMBERS.slice(0, 16).map((p) => (p * p) % 10),
    dropLabels: PRIME_NUMBERS.slice(0, 16).map((p) => `${p}`),
    bassDrive: 11.5,
    kickBaseHz: 46,
    kickSweep: 4.2,
    screechNotesHz: [329.63, 349.23, 392.0, 329.63],
    melodyFormulaLatex: String.raw`m = f_0 \cdot 2^{n/12},\quad n = \mathrm{scale}[\,p_k \bmod 10\,]`,
    melodyCaption: 'the cowbell melody : prime numbers mod 10 in Phrygian',
    dropFormulaLatex: String.raw`n_k = p_k^2 \bmod 10`,
    dropCaption: 'squared primes drive the final Phonk drop',
    melodySymbol: 'p',
    dropSymbol: 'p^2',
  }),
  createBlueprint({
    id: 'golden-ratio-synth',
    titleLine1: 'I turned φ into',
    titleLine2: 'Cinematic Synthwave',
    albumTitle: 'Golden Pulse',
    sourceLabel: 'Preset: Golden Ratio φ (116 BPM)',
    bpm: 116,
    keyName: 'D minor',
    rootMidi: 50, // D3
    scaleIntervals: [0, 2, 3, 5, 7, 8, 10, 12, 14, 15],
    bassRootsHz: [36.71, 46.25, 32.7, 43.65], // D1, Bb1, C1, A1
    chordsHz: [
      [146.83, 174.61, 220.0, 293.66], // Dm
      [233.08, 293.66, 349.23, 466.16], // Bb
      [130.81, 164.81, 196.0, 261.63],  // C
      [220.0, 261.63, 329.63, 440.0],   // Am
    ],
    melodyDigits: GOLDEN_DIGITS.slice(0, 16),
    melodyLabels: GOLDEN_DIGITS.slice(0, 16).map((d) => String(d)),
    detuneStep: 0.145,
    wobbleMinHz: 180,
    wobbleSpanHz: 3100,
    screechNotesHz: [293.66, 349.23, 329.63, 261.63],
    melodyFormulaLatex: String.raw`m = f_0 \cdot 2^{n/12},\quad n = \mathrm{scale}[\,\text{digit of }\varphi\,]`,
    melodyCaption: 'the melody : every 8th note plays the next digit of φ = 1.618...',
    dropFormulaLatex: String.raw`n_k = \lfloor \varphi^k \rfloor \bmod 10`,
    dropCaption: 'powers of the golden ratio ignite the final drop',
    melodySymbol: String.raw`\varphi`,
    dropSymbol: String.raw`\varphi^k`,
  }),
];

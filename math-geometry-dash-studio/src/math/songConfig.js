export const BPM = 128;
export const BEAT_SEC = 60 / BPM; // 0.46875s
export const SECTION_BEATS = 8;   // 2 bars of 4/4 per function
export const SECTION_SEC = SECTION_BEATS * BEAT_SEC; // 3.75s
export const MUSIC_DURATION = SECTION_SEC * 8; // 30.0s
export const OUTRO_DURATION = 3.5;
export const TOTAL_DURATION = MUSIC_DURATION + OUTRO_DURATION; // 33.5s

// First 64 digits of pi
export const PI_DIGITS =
  '3141592653589793238462643383279502884197169399375105820974944592'
    .split('')
    .map(Number);

// First 32 Fibonacci numbers (F_1 = 1, F_2 = 1, F_3 = 2, ...)
export const FIB_NUMBERS = (() => {
  const arr = [1, 1];
  for (let i = 2; i < 32; i++) arr.push(arr[i - 1] + arr[i - 2]);
  return arr;
})();

// A natural minor scale degrees in semitones from A4 (440 Hz)
export const SCALE_SEMITONES = [0, 2, 3, 5, 7, 8, 10, 12, 14, 15];

// Bass root notes per 2-beat half-bar in Hz (A1, F1, C2, G1)
export const BASS_ROOTS_HZ = [55.0, 43.65, 65.41, 49.0];

// Chords (in Hz around A4) for arpeggio [0..3]
export const CHORDS_HZ = [
  [220.0, 261.63, 329.63, 440.0], // Am
  [174.61, 220.0, 261.63, 349.23], // F
  [261.63, 329.63, 392.0, 523.25], // C
  [196.0, 246.94, 293.66, 392.0],  // G
];

export function midiToHz(semitoneFromA4) {
  return 440 * Math.pow(2, semitoneFromA4 / 12);
}

export function piDigitToHz(digit, octaveOffset = 0) {
  const semi = SCALE_SEMITONES[digit % 10] + octaveOffset * 12;
  return midiToHz(semi);
}

export const SECTIONS = [
  {
    index: 0,
    letter: 'b',
    name: 'Bass',
    color: '#60a5fa',
    hex: 0x60a5fa,
    mode: 'cube',
    latex: String.raw`b(t) = \tanh\!\left(10\sin 2\pi(ft + 4(1 - e^{-40t}))\right)e^{-t/0.07}`,
    caption: 'the bass : three hits between every beat',
  },
  {
    index: 1,
    letter: 'k',
    name: 'Kick',
    color: '#4ade80',
    hex: 0x4ade80,
    mode: 'ball',
    latex: String.raw`k(t) = 55 \cdot 2^{y(t)}`,
    subLatex: String.raw`y(t) = 3.9\,e^{-32\tau} + 0.26\sin\!\left(213\,(t \bmod 0.4688)\right)`,
    caption: 'the kick : one falling exponential on every beat',
  },
  {
    index: 2,
    letter: 'm',
    name: 'Melody',
    color: '#f87171',
    hex: 0xf87171,
    mode: 'cube',
    latex: String.raw`m = 440 \cdot 2^{n/12},\quad n = \mathrm{scale}[\,\text{digit of }\pi\,]`,
    caption: 'the melody : every 8th note plays the next digit of π',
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
    latex: String.raw`s(t) = \frac{1}{7}\sum_{k=-3}^{3}\mathrm{saw}\!\left(2^{0.107k/12}\,ft\right)`,
    caption: '7 detuned saws play π, with a harmony under it',
  },
  {
    index: 6,
    letter: 'c',
    name: 'Wobble',
    color: '#fb923c',
    hex: 0xfb923c,
    mode: 'wave',
    latex: String.raw`c(x) = 150 + 2600\sin^2\!\left(\pi x / r\right),\quad r = 2 \to \tfrac{4}{3} \to 1`,
    caption: 'half time : the wobble bass filter opens and closes, faster and faster',
  },
  {
    index: 7,
    letter: 'F',
    name: 'Fibonacci',
    color: '#2dd4bf',
    hex: 0x2dd4bf,
    mode: 'cube_drop',
    latex: String.raw`n_k = F_k \bmod 10`,
    caption: 'the last digit of every Fibonacci number',
  },
].map((s) => ({
  ...s,
  startTime: s.index * SECTION_SEC,
  endTime: (s.index + 1) * SECTION_SEC,
}));

export function getSectionAtTime(t) {
  if (t >= MUSIC_DURATION) return null;
  const idx = Math.min(7, Math.max(0, Math.floor(t / SECTION_SEC)));
  return SECTIONS[idx];
}

export function getWobbleRate(sectionLocalBeat) {
  if (sectionLocalBeat < 3) return 2;
  if (sectionLocalBeat < 5.5) return 4 / 3;
  return 1;
}

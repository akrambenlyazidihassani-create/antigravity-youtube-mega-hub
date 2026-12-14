import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { CHRISTMAS_SONGS, buildChristmasSongNotes } from './christmasSongs.js';

export { CHRISTMAS_SONGS };

const TAU = Math.PI * 2;

export const NOTELY_COVER_SOUNDS = [
  { id: 'cat_meow', label: '🐱 Cat Meow Cover (Auto-Pitch)' },
  { id: 'xmas_bells', label: '🎄 Christmas Bells & Celesta Cover' },
  { id: 'piano', label: '🎹 Notely Piano Cover' },
  { id: 'chiptune', label: '👾 8-Bit Arcade Cover' },
  { id: 'hybrid_meow', label: '🔥 Hybrid: Original + Cat Meow' },
  { id: 'original', label: '🎵 Original Song Audio' },
];

export const NOTELY_CHARACTERS = [
  { id: 'christmas_cat', label: '🎅🐱 Christmas Cat (Santa Hat)' },
  { id: 'cat', label: '🐱 Cute Cat' },
  { id: 'snowman', label: '☃️ Festive Snowman' },
  { id: 'classic_blue', label: '🟦 Classic Blue Square' },
];

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeRng(seed = 77088) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function snapFreqToMidi(hz) {
  if (!Number.isFinite(hz) || hz < 70 || hz > 1400) return 329.63;
  const midi = Math.round(69 + 12 * Math.log2(hz / 440));
  const clamped = clamp(midi, 48, 84); // C3..C6 musical range
  return 440 * Math.pow(2, (clamped - 69) / 12);
}

/**
 * Fast normalized autocorrelation pitch estimator (85 Hz .. 1100 Hz)
 * extracts the dominant melody frequency right after each musical onset.
 */
function estimatePitchHz(samples, startIdx, sampleRate = SAMPLE_RATE) {
  const win = Math.min(2048, samples.length - startIdx);
  if (win < 512) return 329.63;
  const minLag = Math.max(24, Math.floor(sampleRate / 1100));
  const maxLag = Math.min(Math.floor(win * 0.5), Math.floor(sampleRate / 85));

  let mean = 0;
  for (let i = 0; i < win; i++) mean += samples[startIdx + i];
  mean /= win;

  let energy = 0;
  for (let i = 0; i < win; i++) {
    const v = samples[startIdx + i] - mean;
    energy += v * v;
  }
  if (energy < 1e-5) return 329.63;

  let bestLag = minLag;
  let bestCorr = -1;
  const step = 2; // 2x speedup with negligible pitch error before semitone snapping
  for (let lag = minLag; lag <= maxLag; lag++) {
    let sum = 0;
    const limit = win - lag;
    for (let i = 0; i < limit; i += step) {
      sum += (samples[startIdx + i] - mean) * (samples[startIdx + i + lag] - mean);
    }
    const norm = sum / (energy / step);
    if (norm > bestCorr) {
      bestCorr = norm;
      bestLag = lag;
    }
  }
  const rawHz = sampleRate / Math.max(1, bestLag);
  return snapFreqToMidi(rawHz);
}

/**
 * Extracts exact musical note onsets AND dominant pitch frequencies from ANY uploaded song.
 */
export function extractMusicalNotes(left, sampleRate = SAMPLE_RATE, sensitivity = 0.55) {
  const hop = Math.max(128, Math.floor(sampleRate * 0.01)); // 10ms resolution
  const win = hop * 2;
  const nFrames = Math.floor((left.length - win) / hop);
  if (nFrames < 8) {
    return [
      { t: 0.4, dur: 0.35, freq: 261.63, amp: 0.8 },
      { t: 0.8, dur: 0.35, freq: 329.63, amp: 0.85 },
      { t: 1.2, dur: 0.35, freq: 392.0, amp: 0.9 },
    ];
  }

  const energy = new Float32Array(nFrames);
  const hfEnergy = new Float32Array(nFrames);

  for (let f = 0; f < nFrames; f++) {
    const start = f * hop;
    let sum = 0;
    let hfSum = 0;
    let prev = left[start];
    for (let i = 0; i < win; i++) {
      const s = left[start + i];
      sum += s * s;
      const diff = s - prev;
      hfSum += diff * diff;
      prev = s;
    }
    energy[f] = Math.sqrt(sum / win);
    hfEnergy[f] = Math.sqrt(hfSum / win);
  }

  const novelty = new Float32Array(nFrames);
  for (let f = 1; f < nFrames; f++) {
    const dE = Math.max(0, energy[f] - energy[f - 1]);
    const dH = Math.max(0, hfEnergy[f] - hfEnergy[f - 1]);
    novelty[f] = dE * 0.65 + dH * 1.15;
  }

  const rad = 18;
  const mult = 2.45 - clamp(sensitivity, 0.05, 1.0) * 1.35;
  const minGapFrames = Math.max(7, Math.round((0.24 - clamp(sensitivity, 0.05, 1.0) * 0.16) * 100));
  const maxGapFrames = Math.round(0.72 * 100);

  let globalMax = 1e-6;
  for (let f = 0; f < nFrames; f++) if (novelty[f] > globalMax) globalMax = novelty[f];
  const floor = globalMax * 0.045;

  const rawOnsets = [];
  let lastPick = -minGapFrames;

  for (let f = 2; f < nFrames - 2; f++) {
    const val = novelty[f];
    let localSum = 0;
    let cnt = 0;
    const lo = Math.max(0, f - rad);
    const hi = Math.min(nFrames - 1, f + rad);
    for (let k = lo; k <= hi; k++) {
      localSum += novelty[k];
      cnt++;
    }
    const localMean = localSum / Math.max(1, cnt);
    const isPeak = val >= novelty[f - 1] && val >= novelty[f + 1] && val > localMean * mult + floor;

    if (isPeak && f - lastPick >= minGapFrames) {
      const t = (f * hop) / sampleRate;
      if (t >= 0.1) {
        rawOnsets.push({ f, t: Number(t.toFixed(4)), amp: clamp(energy[f] * 3.2, 0.35, 1.0) });
        lastPick = f;
      }
    } else if (f - lastPick >= maxGapFrames && energy[f] > 0.015) {
      const t = (f * hop) / sampleRate;
      rawOnsets.push({ f, t: Number(t.toFixed(4)), amp: clamp(energy[f] * 2.8, 0.3, 0.85) });
      lastPick = f;
    }
  }

  const durTotal = left.length / sampleRate;
  if (rawOnsets.length < 4) {
    const fallback = [];
    const scale = [261.63, 293.66, 329.63, 392.0, 440.0, 523.25];
    let idx = 0;
    for (let t = 0.35; t < durTotal - 0.2; t += 0.35) {
      fallback.push({ t: Number(t.toFixed(3)), dur: 0.32, freq: scale[idx % scale.length], amp: 0.8 });
      idx++;
    }
    return fallback;
  }

  // Extract fundamental pitch ~25ms after each onset (past drum click transient)
  const offsetSamples = Math.floor(0.025 * sampleRate);
  return rawOnsets.map((o, idx) => {
    const nextT = idx + 1 < rawOnsets.length ? rawOnsets[idx + 1].t : durTotal;
    const dur = clamp(nextT - o.t, 0.12, 0.72);
    const samplePos = Math.min(left.length - 512, Math.max(0, o.f * hop + offsetSamples));
    const freq = estimatePitchHz(left, samplePos, sampleRate);
    return { t: o.t, dur, freq, amp: o.amp };
  });
}

// ============================================================================
// COVER SOUND SYNTHESIZERS (Cat Meow, Christmas Bells, Piano, 8-Bit, Sleigh)
// ============================================================================
function mixCatMeow(left, right, t0, dur, freq, amp, pan, sr) {
  // Authentic expressive vocal-formant "Meee-aaa-oow" cat synth!
  const start = Math.max(0, Math.floor(t0 * sr));
  const noteDur = clamp(dur * 1.15, 0.16, 0.58);
  const len = Math.min(left.length - start, Math.floor(noteDur * sr));
  const gL = amp * 0.42 * (0.72 - pan * 0.28);
  const gR = amp * 0.42 * (0.72 + pan * 0.28);
  let phase = 0;
  let f1Phase = 0;
  let f2Phase = 0;
  const baseHz = freq < 240 ? freq * 2 : freq > 780 ? freq * 0.5 : freq;

  for (let i = 0; i < len; i++) {
    const u = i / Math.max(1, len);
    const lt = i / sr;
    // Expressive meow pitch contour: slight scoop up into "ee-aa", then gentle drop on "ow"
    const pitchEnv = 0.9 + 0.18 * Math.sin(u * Math.PI * 0.85) - 0.14 * Math.pow(u, 2.2);
    const vib = 1 + 0.012 * Math.sin(TAU * 6.2 * lt) * Math.min(1, u * 3);
    const f = baseHz * pitchEnv * vib;
    phase += (TAU * f) / sr;

    // Two vowel formants sweeping "ee" (650/2100 Hz) -> "aa" (820/1350 Hz) -> "oo" (450/920 Hz)
    const f1 = 680 + 180 * Math.sin(u * Math.PI) - 240 * u * u;
    const f2 = 2150 - 1150 * Math.pow(u, 1.1);
    f1Phase += (TAU * f1) / sr;
    f2Phase += (TAU * f2) / sr;

    // Nasal harmonics modulated by formant resonance envelopes
    const env = Math.min(1, u * 14) * Math.pow(1 - u, 0.72);
    const carrier = Math.sin(phase) * 0.45 + Math.sin(phase * 2) * 0.28 + Math.sin(phase * 3) * 0.15;
    const nasal = (Math.sin(f1Phase) * 0.22 + Math.sin(f2Phase) * 0.12) * (0.5 + 0.5 * Math.sin(phase));
    const s = (carrier + nasal) * env;
    left[start + i] += s * gL;
    right[start + i] += s * gR;
  }
}

function mixXmasBell(left, right, t0, dur, freq, amp, pan, sr) {
  // Bright festive Christmas Celesta / Sleigh Bell FM timbre
  const start = Math.max(0, Math.floor(t0 * sr));
  const noteDur = clamp(dur * 1.4, 0.28, 0.9);
  const len = Math.min(left.length - start, Math.floor(noteDur * sr));
  const gL = amp * 0.36 * (0.72 - pan * 0.28);
  const gR = amp * 0.36 * (0.72 + pan * 0.28);
  const f = freq < 320 ? freq * 2 : freq;
  let p1 = 0;
  let pMod = 0;

  for (let i = 0; i < len; i++) {
    const lt = i / sr;
    p1 += (TAU * f) / sr;
    pMod += (TAU * f * 2.756) / sr; // Metallic bell ratio
    const attack = Math.min(1, lt / 0.003);
    const env = attack * Math.exp(-lt * 5.2);
    const mod = 1.65 * Math.exp(-lt * 10) * Math.sin(pMod);
    const chime = Math.sin(p1 + mod) * 0.7 + Math.sin(p1 * 2) * 0.3 * Math.exp(-lt * 8);
    left[start + i] += chime * env * gL;
    right[start + i] += chime * env * gR;
  }
}

function mixNotelyPiano(left, right, t0, dur, freq, amp, pan, sr) {
  const start = Math.max(0, Math.floor(t0 * sr));
  const noteDur = clamp(dur * 1.35, 0.24, 0.78);
  const len = Math.min(left.length - start, Math.floor(noteDur * sr));
  const gL = amp * 0.38 * (0.72 - pan * 0.28);
  const gR = amp * 0.38 * (0.72 + pan * 0.28);
  let p = 0;
  for (let i = 0; i < len; i++) {
    const lt = i / sr;
    p += (TAU * freq) / sr;
    const env = Math.min(1, lt / 0.004) * Math.exp(-lt * 4.8);
    const s = (Math.sin(p) * 0.62 + Math.sin(p * 2) * 0.25 * Math.exp(-lt * 7) + Math.sin(p * 3) * 0.13 * Math.exp(-lt * 12)) * env;
    left[start + i] += s * gL;
    right[start + i] += s * gR;
  }
}

function mixChiptune(left, right, t0, dur, freq, amp, pan, sr) {
  const start = Math.max(0, Math.floor(t0 * sr));
  const noteDur = clamp(dur, 0.14, 0.42);
  const len = Math.min(left.length - start, Math.floor(noteDur * sr));
  const gL = amp * 0.3 * (0.72 - pan * 0.28);
  const gR = amp * 0.3 * (0.72 + pan * 0.28);
  let p = 0;
  for (let i = 0; i < len; i++) {
    const lt = i / sr;
    p = (p + freq / sr) % 1;
    const env = Math.min(1, lt / 0.003) * Math.exp(-lt * 7.5);
    const pulse = p < 0.25 ? 0.85 : -0.85;
    left[start + i] += pulse * env * gL;
    right[start + i] += pulse * env * gR;
  }
}

function mixSleighJingle(left, right, t0, gain, sr) {
  const start = Math.max(0, Math.floor(t0 * sr));
  const len = Math.min(left.length - start, Math.floor(0.12 * sr));
  let seed = (start * 2654435761) >>> 0;
  for (let i = 0; i < len; i++) {
    const lt = i / sr;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = (seed / 0xffffffff) * 2 - 1;
    const ring = (Math.sin(TAU * 4280 * lt) + Math.sin(TAU * 5890 * lt) + n * 0.35) * 0.3;
    const v = ring * Math.exp(-lt * 32) * gain;
    left[start + i] += v;
    right[start + i] += v;
  }
}

function mixKick(left, right, t0, gain, sr) {
  const start = Math.max(0, Math.floor(t0 * sr));
  const len = Math.min(left.length - start, Math.floor(0.22 * sr));
  let p = 0;
  for (let i = 0; i < len; i++) {
    const lt = i / sr;
    p += (TAU * (46 + 125 * Math.exp(-lt * 26))) / sr;
    const v = Math.sin(p) * Math.exp(-lt * 11) * gain;
    left[start + i] += v;
    right[start + i] += v;
  }
}

/**
 * Built-in festive Jingle Bells / Viral Melody demo notes (so Christmas Cat works immediately!)
 */
function buildFestiveDemoNotes(durationSec = 24) {
  const bpm = 138;
  const beat = 60 / bpm;
  // Iconic festive Jingle Bells melody (E-E-E, E-E-E, E-G-C-D-E, F-F-F-F-F-E-E-E-E-D-D-E-D-G!)
  const phrase = [
    [329.63, 0.5], [329.63, 0.5], [329.63, 1.0],
    [329.63, 0.5], [329.63, 0.5], [329.63, 1.0],
    [329.63, 0.5], [392.0, 0.5], [261.63, 0.75], [293.66, 0.25], [329.63, 1.5],
    [349.23, 0.5], [349.23, 0.5], [349.23, 0.75], [349.23, 0.25],
    [349.23, 0.5], [329.63, 0.5], [329.63, 0.5], [329.63, 0.25], [329.63, 0.25],
    [329.63, 0.5], [293.66, 0.5], [293.66, 0.5], [329.63, 0.5], [293.66, 1.0], [392.0, 1.0],
  ];
  const notes = [];
  let t = 0.25;
  let idx = 0;
  while (t < durationSec - 0.35) {
    const [freq, beats] = phrase[idx % phrase.length];
    const dur = beats * beat;
    notes.push({ t: Number(t.toFixed(4)), dur, freq, amp: 0.9 });
    t += dur;
    idx++;
  }
  return notes;
}

export function synthesizeCoverFromNotes(notes, durationSec, coverSound = 'cat_meow', baseAudio = null, sampleRate = SAMPLE_RATE) {
  const dur = Math.max(4, Number(durationSec) || 24);
  const total = Math.floor(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);

  if (coverSound === 'original' && baseAudio?.left) {
    return { left: baseAudio.left, right: baseAudio.right || baseAudio.left, sampleRate: baseAudio.sampleRate || sampleRate };
  }

  // Hybrid mode blends 45% original song underneath the cover voice
  if (coverSound === 'hybrid_meow' && baseAudio?.left) {
    const srcL = baseAudio.left;
    const srcR = baseAudio.right || srcL;
    const n = Math.min(total, srcL.length);
    for (let i = 0; i < n; i++) {
      left[i] += srcL[i] * 0.45;
      right[i] += srcR[i] * 0.45;
    }
  }

  notes.forEach((n, idx) => {
    const pan = Math.sin(idx * 0.65) * 0.42;
    if (coverSound === 'cat_meow' || coverSound === 'hybrid_meow') {
      mixCatMeow(left, right, n.t, n.dur, n.freq, n.amp || 0.85, pan, sampleRate);
      if (idx % 2 === 0) mixKick(left, right, n.t, 0.36, sampleRate);
      if (idx % 4 === 2) mixSleighJingle(left, right, n.t, 0.22, sampleRate);
    } else if (coverSound === 'xmas_bells') {
      mixXmasBell(left, right, n.t, n.dur, n.freq, n.amp || 0.85, pan, sampleRate);
      if (idx % 2 === 0) mixSleighJingle(left, right, n.t, 0.24, sampleRate);
      if (idx % 4 === 0) mixKick(left, right, n.t, 0.32, sampleRate);
    } else if (coverSound === 'chiptune') {
      mixChiptune(left, right, n.t, n.dur, n.freq, n.amp || 0.85, pan, sampleRate);
      if (idx % 2 === 0) mixKick(left, right, n.t, 0.42, sampleRate);
    } else {
      // piano
      mixNotelyPiano(left, right, n.t, n.dur, n.freq, n.amp || 0.85, pan, sampleRate);
      if (idx % 2 === 0) mixKick(left, right, n.t, 0.32, sampleRate);
    }
  });

  // Gentle stereo shimmer + soft normalization
  const dSamp = Math.floor(0.11 * sampleRate);
  for (let i = dSamp; i < total; i++) {
    left[i] += right[i - dSamp] * 0.12;
    right[i] += left[i - dSamp] * 0.12;
  }

  let peak = 1e-5;
  for (let i = 0; i < total; i++) {
    if (!Number.isFinite(left[i])) left[i] = 0;
    if (!Number.isFinite(right[i])) right[i] = 0;
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const g = Math.min(2.2, 0.9 / peak);
  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * g);
    right[i] = Math.tanh(right[i] * g);
  }
  return { left, right, sampleRate };
}

const PAD_COLORS = [
  '#ffffff',
  '#f472b6',
  '#38bdf8',
  '#fde047',
  '#4ade80',
  '#ef4444',
  '#c084fc',
];

function buildNotelyMaze(notes, durationSec, speed = 420, squareSize = 72, seed = 77088) {
  const rng = makeRng(seed);
  const half = squareSize * 0.5;
  const onsets = notes.map((n) => n.t).filter((t) => t > 0.05 && t < durationSec - 0.08);
  const times = [0, ...onsets, durationSec];

  let x = 0;
  let y = 0;
  let vx = speed;
  let vy = speed;

  const segments = [];
  const pads = [];
  const corridorRects = [];
  const visited = new Set();
  const cellKey = (px, py) => `${Math.round(px / 140)},${Math.round(py / 140)}`;
  visited.add(cellKey(0, 0));

  for (let i = 0; i < times.length - 1; i++) {
    const t0 = times[i];
    const t1 = times[i + 1];
    const dt = Math.max(0.01, t1 - t0);
    const effDt = Math.min(dt, 1.35);
    const nx = x + vx * effDt;
    const ny = y + vy * effDt;

    segments.push({ t0, t1, x0: x, y0: y, x1: nx, y1: ny, vx, vy });

    const padMargin = half + 12;
    const minX = Math.min(x, nx) - padMargin;
    const maxX = Math.max(x, nx) + padMargin;
    const minY = Math.min(y, ny) - padMargin;
    const maxY = Math.max(y, ny) + padMargin;
    corridorRects.push({ x: minX, y: minY, w: maxX - minX, h: maxY - minY });
    visited.add(cellKey(nx, ny));

    x = nx;
    y = ny;

    if (i < times.length - 2) {
      const nextDt = Math.min(1.2, Math.max(0.05, times[i + 2] - t1));
      const isRapidChute = dt < 0.19 || nextDt < 0.19;

      let flipX;
      if (isRapidChute && i > 0 && pads.length > 0) {
        flipX = pads[pads.length - 1].axis === 'x';
      } else {
        const candX = cellKey(x - vx * nextDt, y + vy * nextDt);
        const candY = cellKey(x + vx * nextDt, y - vy * nextDt);
        const visX = visited.has(candX);
        const visY = visited.has(candY);
        if (visX && !visY) flipX = false;
        else if (!visX && visY) flipX = true;
        else flipX = rng() < 0.5;
      }

      const color = PAD_COLORS[i % PAD_COLORS.length];
      if (flipX) {
        const wallX = vx > 0 ? x + half + 10 : x - half - 10;
        pads.push({ t: t1, axis: 'x', side: vx > 0 ? 'right' : 'left', x: wallX, y, len: squareSize * 1.15, color });
        vx = -vx;
      } else {
        const wallY = vy > 0 ? y + half + 10 : y - half - 10;
        pads.push({ t: t1, axis: 'y', side: vy > 0 ? 'bottom' : 'top', x, y: wallY, len: squareSize * 1.15, color });
        vy = -vy;
      }
    }
  }

  return { segments, pads, corridorRects, squareSize, speed };
}

export function createNotelyBounceBlueprint({
  title = '',
  customAudio = null,
  christmasSongId = 'jingle_bells',
  characterStyle = 'christmas_cat',
  coverSound = 'cat_meow',
  wallStyle = 'painted',
  wallImageUrl = null,
  trailStyle = 'rainbow',
  sensitivity = 0.55,
  speed = 420,
  aspect = '9:16',
  duration = 24,
  seed = 77088,
} = {}) {
  const isLandscape = aspect === '16:9';
  const canvasW = isLandscape ? 1920 : 1080;
  const canvasH = isLandscape ? 1080 : 1920;

  let notes;
  let dur;
  let resolvedTitle = title;
  if (customAudio && customAudio.left && customAudio.left.length > 0) {
    dur = Math.max(4, customAudio.duration || customAudio.left.length / (customAudio.sampleRate || SAMPLE_RATE));
    notes = extractMusicalNotes(customAudio.left, customAudio.sampleRate || SAMPLE_RATE, sensitivity);
    resolvedTitle = title || 'Uploaded Song Cover';
  } else {
    dur = clamp(Number(duration) || 24, 10, 60);
    const built = buildChristmasSongNotes(christmasSongId, dur);
    notes = built.notes;
    resolvedTitle = title || built.song.label;
  }

  const maze = buildNotelyMaze(notes, dur, Number(speed) || 420, 72, Number(seed) || 77088);

  return {
    mode: 'notely_bounce',
    name: `🎅🐱 ${resolvedTitle}`,
    shortName: resolvedTitle.replace(/[^\w\s-]+/g, '').trim() || 'christmas-cat-cover',
    title: resolvedTitle,
    christmasSongId,
    aspect,
    canvasW,
    canvasH,
    duration: dur,
    totalDuration: dur,
    musicDuration: dur,
    characterStyle,
    coverSound,
    wallStyle,
    wallImageUrl,
    trailStyle,
    sensitivity,
    speed: Number(speed) || 420,
    seed: Number(seed) || 77088,
    onsetCount: notes.length,
    notes,
    customAudio,
    maze,
  };
}

export function synthesizeNotelyBounceAudio(blueprint) {
  const sr = blueprint?.customAudio?.sampleRate || SAMPLE_RATE;
  const notes = blueprint?.notes || buildFestiveDemoNotes(blueprint?.duration || 24);
  return synthesizeCoverFromNotes(
    notes,
    blueprint?.duration || 24,
    blueprint?.coverSound || 'cat_meow',
    blueprint?.customAudio || null,
    sr
  );
}

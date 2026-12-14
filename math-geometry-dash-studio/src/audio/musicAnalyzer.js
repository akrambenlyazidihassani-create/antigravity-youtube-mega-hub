import {
  createBlueprint,
  NOTE_NAMES,
  midiToHz,
  hzToMidi,
  hzToNoteName,
} from '../math/blueprint.js';

// Krumhansl-Schmuckler key profiles
const MAJOR_PROFILE = [6.35, 2.23, 3.48, 2.33, 4.38, 4.09, 2.52, 5.19, 2.39, 3.66, 2.29, 2.88];
const MINOR_PROFILE = [6.33, 2.68, 3.52, 5.38, 2.60, 3.53, 2.54, 4.75, 3.98, 2.69, 3.34, 3.17];

/**
 * Goertzel power at a single target frequency (very fast for musical pitch bins).
 */
function goertzelPower(samples, start, len, freq, sampleRate) {
  const k = (len * freq) / sampleRate;
  const omega = (2 * Math.PI * k) / len;
  const coeff = 2 * Math.cos(omega);
  let s0 = 0;
  let s1 = 0;
  let s2 = 0;
  const end = Math.min(samples.length, start + len);
  for (let i = start; i < end; i++) {
    s0 = samples[i] + coeff * s1 - s2;
    s2 = s1;
    s1 = s0;
  }
  return s1 * s1 + s2 * s2 - coeff * s1 * s2;
}

/**
 * Computes 12-bin chroma vector over a slice of mono audio across given MIDI range.
 */
function computeChroma(samples, start, len, sampleRate, minMidi = 36, maxMidi = 84) {
  const chroma = new Float64Array(12);
  for (let m = minMidi; m <= maxMidi; m++) {
    const hz = midiToHz(m);
    if (hz >= sampleRate * 0.45) continue;
    const p = goertzelPower(samples, start, len, hz, sampleRate);
    chroma[m % 12] += Math.sqrt(Math.max(0, p));
  }
  return chroma;
}

/**
 * Detects key (root 0..11, isMinor) via Krumhansl-Schmuckler correlation.
 */
function detectKeyFromChroma(chroma) {
  let bestScore = -Infinity;
  let bestRoot = 9; // A
  let bestMinor = true;

  for (let root = 0; root < 12; root++) {
    let majScore = 0;
    let minScore = 0;
    for (let i = 0; i < 12; i++) {
      const c = chroma[(root + i) % 12];
      majScore += c * MAJOR_PROFILE[i];
      minScore += c * MINOR_PROFILE[i];
    }
    if (majScore > bestScore) {
      bestScore = majScore;
      bestRoot = root;
      bestMinor = false;
    }
    if (minScore > bestScore) {
      bestScore = minScore;
      bestRoot = root;
      bestMinor = true;
    }
  }
  return { rootPc: bestRoot, isMinor: bestMinor };
}

/**
 * Detects BPM (85..175) using onset energy flux autocorrelation.
 */
function detectBPM(mono, sampleRate, windowStart, windowLen) {
  const hop = Math.floor(sampleRate * 0.01); // 10ms hop -> 100 Hz envelope
  const numFrames = Math.floor(windowLen / hop);
  if (numFrames < 200) return 128;

  const env = new Float32Array(numFrames);
  let prevE = 0;
  for (let f = 0; f < numFrames; f++) {
    const idx = windowStart + f * hop;
    let e = 0;
    for (let j = 0; j < hop; j++) {
      const s = mono[idx + j] || 0;
      e += s * s;
    }
    e = Math.sqrt(e / hop);
    env[f] = Math.max(0, e - prevE);
    prevE = e * 0.85 + prevE * 0.15;
  }

  // Autocorrelation over lag corresponding to 85..175 BPM
  const minLag = Math.floor((60 / 175) * 100);
  const maxLag = Math.ceil((60 / 85) * 100);
  let bestLag = Math.round((60 / 128) * 100);
  let bestCorr = -Infinity;

  for (let lag = minLag; lag <= maxLag; lag++) {
    let corr = 0;
    const limit = Math.min(numFrames - lag, 1800);
    for (let i = 0; i < limit; i++) {
      corr += env[i] * env[i + lag];
    }
    // Slight perceptual weighting toward 110–145 BPM EDM/pop range
    const bpmCand = 6000 / lag;
    const weight = 1 - Math.abs(bpmCand - 126) * 0.0025;
    const score = corr * weight;
    if (score > bestCorr) {
      bestCorr = score;
      bestLag = lag;
    }
  }

  let bpm = Math.round(6000 / bestLag);
  if (bpm < 88) bpm *= 2;
  if (bpm > 172) bpm = Math.round(bpm / 2);
  return Math.max(85, Math.min(175, bpm));
}

/**
 * Estimates dominant melody pitch (Hz) in a short slice using Goertzel peak picking
 * constrained to the detected musical scale.
 */
function detectScaleNoteInSlice(samples, start, len, sampleRate, allowedMidis) {
  let bestMidi = allowedMidis[0];
  let bestPower = -1;
  for (const m of allowedMidis) {
    const hz = midiToHz(m);
    if (hz >= sampleRate * 0.45) continue;
    const p = goertzelPower(samples, start, len, hz, sampleRate);
    if (p > bestPower) {
      bestPower = p;
      bestMidi = m;
    }
  }
  return bestMidi;
}

/**
 * Clean song name from uploaded filename.
 */
function cleanFileName(name) {
  return name
    .replace(/\.[^/.]+$/, '')
    .replace(/[_-]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 28) || 'Your Song';
}

/**
 * Analyzes ANY uploaded AudioBuffer and converts it into a complete mathematical TrackBlueprint.
 */
export function analyzeAudioToBlueprint(audioBuffer, fileName = 'Uploaded Track') {
  const origSr = audioBuffer.sampleRate;
  const ch0 = audioBuffer.getChannelData(0);
  const ch1 = audioBuffer.numberOfChannels > 1 ? audioBuffer.getChannelData(1) : ch0;

  // Downsample to ~11025 Hz mono for fast, rock-solid DSP analysis
  const stride = Math.max(1, Math.round(origSr / 11025));
  const sr = origSr / stride;
  const monoLen = Math.floor(ch0.length / stride);
  const mono = new Float32Array(monoLen);
  for (let i = 0; i < monoLen; i++) {
    const idx = i * stride;
    mono[i] = 0.5 * (ch0[idx] + ch1[idx]);
  }

  // 1. Find the highest-energy 28s window (the chorus / drop!)
  const clipSec = Math.min(28, monoLen / sr);
  const clipSamples = Math.floor(clipSec * sr);
  let bestStart = 0;
  if (monoLen > clipSamples + sr) {
    let bestEnergy = -1;
    const step = Math.floor(sr * 1.5);
    for (let s = 0; s <= monoLen - clipSamples; s += step) {
      let e = 0;
      for (let i = s; i < s + clipSamples; i += 8) {
        e += mono[i] * mono[i];
      }
      if (e > bestEnergy) {
        bestEnergy = e;
        bestStart = s;
      }
    }
  }
  const bestStartSec = bestStart / sr;

  // 2. Detect BPM
  const bpm = detectBPM(mono, sr, bestStart, Math.min(clipSamples, Math.floor(sr * 18)));
  const beatSec = 60 / bpm;

  // 3. Detect Musical Key & Scale
  const chromaLen = Math.min(clipSamples, Math.floor(sr * 10));
  const globalChroma = computeChroma(mono, bestStart, chromaLen, sr, 40, 84);
  const { rootPc, isMinor } = detectKeyFromChroma(globalChroma);
  const keyName = `${NOTE_NAMES[rootPc]} ${isMinor ? 'minor' : 'major'}`;
  const scaleIntervals = isMinor
    ? [0, 2, 3, 5, 7, 8, 10, 12, 14, 15]
    : [0, 2, 4, 5, 7, 9, 11, 12, 14, 16];

  const rootMidi = 48 + rootPc; // octave 3 root (C3..B3)
  const melodyAllowedMidis = scaleIntervals.map((iv) => rootMidi + 12 + iv); // octave 4..5
  const dropAllowedMidis = scaleIntervals.map((iv) => rootMidi + 24 + iv);   // octave 5..6
  const bassAllowedMidis = [0, 2, 3, 4, 5, 7, 8, 10].map((iv) => 24 + ((rootPc + iv) % 12)); // octave 1..2

  // 4. Extract 4-bar Bass Roots & Chords
  const halfBarSamples = Math.floor(beatSec * 2 * sr);
  const bassRootsHz = [];
  const chordsHz = [];

  for (let b = 0; b < 4; b++) {
    const sliceStart = bestStart + ((b * halfBarSamples) % Math.max(1, clipSamples - halfBarSamples));
    const sliceLen = Math.min(Math.floor(sr * 0.45), monoLen - sliceStart);
    const bassMidi = detectScaleNoteInSlice(mono, sliceStart, sliceLen, sr, bassAllowedMidis);
    const bassHz = midiToHz(bassMidi);
    bassRootsHz.push(Number(bassHz.toFixed(2)));

    // Build musical 4-note chord on top of detected bass pitch class
    const pc = bassMidi % 12;
    const third = isMinor ? 3 : 4;
    const cRoot = 48 + pc;
    chordsHz.push([
      midiToHz(cRoot),
      midiToHz(cRoot + third),
      midiToHz(cRoot + 7),
      midiToHz(cRoot + 12),
    ]);
  }

  // 5. Extract 16-step Melody (every 8th note) & 16-step Drop Melody
  const eighthSamples = Math.floor((beatSec / 2) * sr);
  const melodyHz = [];
  const melodyLabels = [];
  const melodyDigits = [];
  const dropHz = [];
  const dropLabels = [];
  const dropDigits = [];

  for (let i = 0; i < 16; i++) {
    const mStart = bestStart + ((i * eighthSamples) % Math.max(1, clipSamples - eighthSamples));
    const mLen = Math.min(eighthSamples, Math.floor(sr * 0.22), monoLen - mStart);
    const midi = detectScaleNoteInSlice(mono, mStart, mLen, sr, melodyAllowedMidis);
    const deg = Math.max(0, melodyAllowedMidis.indexOf(midi));
    melodyHz.push(midiToHz(midi));
    melodyLabels.push(hzToNoteName(midiToHz(midi)));
    melodyDigits.push(deg);

    // Drop melody sampled from second half of the drop window
    const dOffset = Math.floor(clipSamples * 0.45);
    const dStart = bestStart + ((dOffset + i * eighthSamples) % Math.max(1, clipSamples - eighthSamples));
    const dLen = Math.min(eighthSamples, Math.floor(sr * 0.22), monoLen - dStart);
    const dMidi = detectScaleNoteInSlice(mono, dStart, dLen, sr, dropAllowedMidis);
    const dDeg = Math.max(0, dropAllowedMidis.indexOf(dMidi));
    dropHz.push(midiToHz(dMidi));
    dropLabels.push(hzToNoteName(midiToHz(dMidi)));
    dropDigits.push(dDeg);
  }

  // 6. Extract 16th-note Rhythmic Gate Pattern for FM Screech
  const sub16Samples = Math.floor((beatSec / 4) * sr);
  const energies = [];
  for (let i = 0; i < 16; i++) {
    const s = bestStart + ((i * sub16Samples) % Math.max(1, clipSamples - sub16Samples));
    let e = 0;
    for (let j = 0; j < sub16Samples; j += 2) {
      const v = mono[s + j] || 0;
      e += v * v;
    }
    energies.push(Math.sqrt(e / Math.max(1, sub16Samples / 2)));
  }
  const avgE = energies.reduce((a, b) => a + b, 0) / energies.length;
  const gatePattern = energies.map((e, idx) => (e >= avgE * 0.92 || idx % 4 === 0 ? 1 : 0));

  // 7. Fit Timbral Parameters (energy -> bass drive, brightness -> supersaw detune & wobble span)
  let rmsSum = 0;
  let zcrSum = 0;
  const statLen = Math.min(clipSamples, Math.floor(sr * 6));
  for (let i = bestStart + 1; i < bestStart + statLen; i++) {
    const v = mono[i];
    rmsSum += v * v;
    if ((v >= 0) !== (mono[i - 1] >= 0)) zcrSum++;
  }
  const rms = Math.sqrt(rmsSum / Math.max(1, statLen));
  const brightness = Math.min(1, (zcrSum / Math.max(1, statLen)) * 4.5);

  const bassDrive = Number((6.5 + Math.min(6, rms * 16)).toFixed(1));
  const kickBaseHz = Math.round(44 + (rootPc % 7) * 2);
  const detuneStep = Number((0.08 + brightness * 0.09).toFixed(3));
  const wobbleSpanHz = Math.round(1800 + brightness * 1800);

  const cleanName = cleanFileName(fileName);
  const rootHzRef = Math.round(midiToHz(rootMidi + 12));

  const blueprint = createBlueprint({
    id: `uploaded-${Date.now()}`,
    titleLine1: `I turned "${cleanName}"`,
    titleLine2: 'into pure Math music',
    albumTitle: cleanName,
    sourceLabel: `Analyzed: ${cleanName} (${bpm} BPM · ${keyName})`,
    bpm,
    keyName,
    rootMidi,
    scaleIntervals,
    bassRootsHz,
    chordsHz,
    melodyHz,
    melodyLabels,
    melodyDigits,
    dropHz,
    dropLabels,
    dropDigits,
    gatePattern,
    screechNotesHz: [melodyHz[0], melodyHz[4], melodyHz[8], melodyHz[12]],
    bassDrive,
    kickBaseHz,
    detuneStep,
    wobbleSpanHz,
    melodyFormulaLatex: String.raw`m_k = ${rootHzRef}\cdot 2^{n_k/12},\quad n_k = \arg\max_f |\mathcal{F}_k(f)|`,
    melodyCaption: `the melody : pitch-tracked ${keyName} contour extracted at ${bpm} BPM`,
    dropFormulaLatex: String.raw`d_k = \arg\max_{f \in \mathcal{S}} |X_k(f)|,\quad \text{Key} = \text{${keyName}}`,
    dropCaption: `the drop : all 8 math functions locked to "${cleanName}"`,
    melodySymbol: 'm',
    dropSymbol: 'd',
  });

  return {
    blueprint,
    analysisMeta: {
      fileName: cleanName,
      bpm,
      keyName,
      bestStartSec,
      durationSec: audioBuffer.duration,
      rms: Number(rms.toFixed(3)),
      brightness: Number(brightness.toFixed(2)),
    },
  };
}

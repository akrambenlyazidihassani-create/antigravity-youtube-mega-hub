import { getWobbleRate, PRESETS } from '../math/blueprint.js';

export const SAMPLE_RATE = 44100;

function frac(x) {
  return x - Math.floor(x);
}

function saw(phase) {
  return 2 * frac(phase) - 1;
}

function tri(phase) {
  return 4 * Math.abs(frac(phase) - 0.5) - 1;
}

/**
 * Deterministically synthesizes a full stereo track from ANY TrackBlueprint.
 */
export function synthesizeTrack(blueprint = PRESETS[0], sampleRate = SAMPLE_RATE) {
  const {
    beatSec,
    sectionSec,
    musicDuration,
    totalDuration,
    bassRootsHz,
    chordsHz,
    melodyHz,
    dropHz,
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
  } = blueprint;

  const numSamples = Math.ceil(totalDuration * sampleRate);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  let kickPhase = 0;
  let wobbleLpL = 0;
  let wobbleLp2L = 0;
  let wobblePhase = 0;
  const sawPhases = new Float64Array(7);
  const harmPhases = new Float64Array(3);

  const delaySamplesL = Math.max(1, Math.floor(beatSec * 0.75 * sampleRate));
  const delaySamplesR = Math.max(1, Math.floor(beatSec * 0.5 * sampleRate));
  const delayBufL = new Float32Array(delaySamplesL);
  const delayBufR = new Float32Array(delaySamplesR);
  let dIdxL = 0;
  let dIdxR = 0;

  const twoPi = Math.PI * 2;
  const dt = 1 / sampleRate;

  for (let i = 0; i < numSamples; i++) {
    const t = i * dt;
    if (t >= musicDuration + 1.8) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }

    const inMusic = t < musicDuration;
    const sectionIdx = inMusic ? Math.min(7, Math.floor(t / sectionSec)) : 8;
    const beat = t / beatSec;
    const sub16 = Math.floor(beat * 4);
    const sub16InBeat = sub16 % 4;
    const tau16 = frac(beat * 4) * (beatSec / 4);
    const eighthIdx = Math.floor(beat * 2);
    const tau8 = frac(beat * 2) * (beatSec / 2);

    const chordIdx = Math.floor(beat / 2) % chordsHz.length;
    const rootHz = bassRootsHz[chordIdx % bassRootsHz.length];

    let sumL = 0;
    let sumR = 0;
    let wetSendL = 0;
    let wetSendR = 0;

    // 1. b(t) — BASS: three offbeat 16th hits between every beat
    if (inMusic && sectionIdx !== 6 && sub16InBeat !== 0) {
      const f = rootHz * 2;
      const env = Math.exp(-tau16 / bassDecay) * Math.min(1, tau16 / 0.003);
      const pitchMod = 4 * (1 - Math.exp(-40 * tau16));
      const bVal = Math.tanh(bassDrive * Math.sin(twoPi * (f * tau16 + pitchMod))) * env;
      const subSin = Math.sin(twoPi * rootHz * t) * env * 0.55;
      const bassOut = bVal * 0.24 + subSin * 0.26;
      sumL += bassOut;
      sumR += bassOut;
    }

    // 2. k(t) — KICK: falling exponential on every beat
    if (inMusic && sectionIdx >= 1) {
      const kickPeriod = sectionIdx === 6 ? beatSec * 2 : beatSec;
      const tauK = t % kickPeriod;
      if (tauK < dt * 1.5) kickPhase = 0;
      const y = kickSweep * Math.exp(-kickDecay * tauK) + 0.26 * Math.sin(213 * tauK) * Math.exp(-12 * tauK);
      const kFreq = kickBaseHz * Math.pow(2, y);
      kickPhase += twoPi * kFreq * dt;
      const kEnv = Math.exp(-tauK / 0.145) * Math.min(1, tauK / 0.0015);
      const click = Math.exp(-tauK / 0.004) * Math.sin(twoPi * 1600 * tauK) * 0.35;
      const kickOut = Math.tanh((Math.sin(kickPhase) * 1.45 + click) * kEnv) * 0.52;
      sumL += kickOut;
      sumR += kickOut;

      if (sectionIdx >= 2 && sectionIdx !== 6 && sub16InBeat === 2) {
        const hatEnv = Math.exp(-tau16 / 0.028);
        const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const hat = noise * hatEnv * 0.09;
        sumL += hat * 0.9;
        sumR += hat * 1.1;
      }
    }

    // 3. m(t) — MELODY: extracted or mathematical pitch sequence
    if (inMusic && (sectionIdx === 2 || sectionIdx === 3 || sectionIdx === 4 || sectionIdx === 7)) {
      const f = melodyHz[eighthIdx % melodyHz.length];
      const env = Math.exp(-tau8 / 0.14) * Math.min(1, tau8 / 0.004);
      const tone =
        (Math.sin(twoPi * f * t) * 0.65 +
          tri(f * t) * 0.35 +
          Math.sin(twoPi * f * 2 * t) * 0.22 * Math.exp(-tau8 / 0.05)) *
        env;
      const gain = sectionIdx === 2 ? 0.28 : 0.16;
      sumL += tone * gain;
      sumR += tone * gain;
      wetSendL += tone * gain * 0.35;
      wetSendR += tone * gain * 0.35;
    }

    // 4. a(x) — ARPEGGIO: triangle wave walks the extracted chords
    if (inMusic && (sectionIdx === 3 || sectionIdx === 4 || sectionIdx === 5 || sectionIdx === 7)) {
      const deg = 3 - Math.abs((sub16 % 6) - 3);
      const chord = chordsHz[chordIdx];
      const f = chord[deg % chord.length];
      const env = Math.exp(-tau16 / 0.09) * Math.min(1, tau16 / 0.003);
      const arp = (tri(f * t) * 0.7 + saw(f * t) * 0.3) * env;
      const gain = sectionIdx === 3 ? 0.22 : 0.11;
      const pan = 0.5 + 0.35 * Math.sin(beat * 1.5);
      sumL += arp * gain * (1 - pan * 0.4);
      sumR += arp * gain * (0.6 + pan * 0.4);
      wetSendL += arp * gain * 0.25;
      wetSendR += arp * gain * 0.25;
    }

    // 5. r(t) — SCREECH: FM sine inside a sine gated by track rhythm
    if (inMusic && (sectionIdx === 4 || sectionIdx === 7)) {
      if (gatePattern[sub16 % gatePattern.length]) {
        const f = screechNotesHz[Math.floor(beat / 2) % screechNotesHz.length];
        const env = Math.exp(-tau16 / 0.11) * Math.min(1, tau16 / 0.004);
        const modIdx = 3 + 2.5 * Math.sin(12 * Math.PI * t);
        const fm = Math.sin(twoPi * f * t + modIdx * Math.sin(4.02 * Math.PI * f * t));
        const screech = Math.tanh(fm * 1.5) * env;
        const gain = sectionIdx === 4 ? 0.20 : 0.10;
        sumL += screech * gain;
        sumR += screech * gain;
        wetSendL += screech * gain * 0.3;
        wetSendR += screech * gain * 0.3;
      }
    }

    // 6. s(t) — SUPERSAW: 7 detuned saws playing melody + lower harmony
    if (inMusic && (sectionIdx === 5 || sectionIdx === 7)) {
      const f = melodyHz[eighthIdx % melodyHz.length];
      const fHarm = f * 0.5 * 1.5; // warm lower-fifth harmony
      const env = Math.min(1, tau8 / 0.006) * (0.45 + 0.55 * Math.exp(-tau8 / 0.22));
      let sL = 0;
      let sR = 0;
      for (let k = -3; k <= 3; k++) {
        const idx = k + 3;
        const detunedF = f * Math.pow(2, (detuneStep * k) / 12);
        sawPhases[idx] = frac(sawPhases[idx] + detunedF * dt);
        const v = saw(sawPhases[idx]);
        const pan = (k + 3) / 6;
        sL += v * (1 - pan * 0.65);
        sR += v * (0.35 + pan * 0.65);
      }
      let hVal = 0;
      for (let k = -1; k <= 1; k++) {
        const idx = k + 1;
        harmPhases[idx] = frac(harmPhases[idx] + fHarm * Math.pow(2, (0.09 * k) / 12) * dt);
        hVal += saw(harmPhases[idx]);
      }
      const gain = sectionIdx === 5 ? 0.25 : 0.16;
      const outL = (sL / 7 + (hVal / 3) * 0.45) * env * gain;
      const outR = (sR / 7 + (hVal / 3) * 0.45) * env * gain;
      sumL += outL;
      sumR += outR;
      wetSendL += outL * 0.4;
      wetSendR += outR * 0.4;
    }

    // 7. c(x) — WOBBLE BASS: sin^2 resonant lowpass filter
    if (inMusic && sectionIdx === 6) {
      const localBeat = (t - 6 * sectionSec) / beatSec;
      const r = getWobbleRate(localBeat);
      const sinTerm = Math.sin((Math.PI * localBeat) / r);
      const cutoff = wobbleMinHz + wobbleSpanHz * sinTerm * sinTerm;

      wobblePhase = frac(wobblePhase + rootHz * dt);
      const rawOsc =
        saw(wobblePhase) * 0.55 +
        saw(wobblePhase * 1.502) * 0.35 +
        Math.sin(twoPi * rootHz * t) * 0.45;

      const alpha = Math.min(0.85, (twoPi * cutoff * dt) / (1 + twoPi * cutoff * dt));
      wobbleLpL += alpha * (rawOsc - wobbleLpL);
      wobbleLp2L += alpha * (wobbleLpL - wobbleLp2L);
      const wobOut = Math.tanh(wobbleLp2L * 2.4) * 0.42;
      sumL += wobOut;
      sumR += wobOut;
    }

    // 8. F — FINAL DROP: shimmering metallic FM bells on extracted/Fibonacci drop sequence
    if (inMusic && sectionIdx === 7) {
      const localEighth = Math.floor((t - 7 * sectionSec) / (beatSec / 2));
      const f = dropHz[localEighth % dropHz.length];
      const env = Math.exp(-tau8 / 0.19) * Math.min(1, tau8 / 0.002);
      const bell =
        (Math.sin(twoPi * f * t + 1.8 * Math.exp(-tau8 / 0.06) * Math.sin(twoPi * f * 2.756 * t)) *
          0.7 +
          Math.sin(twoPi * f * 2 * t) * 0.3 * Math.exp(-tau8 / 0.08)) *
        env;
      const gain = 0.30;
      sumL += bell * gain;
      sumR += bell * gain;
      wetSendL += bell * gain * 0.55;
      wetSendR += bell * gain * 0.55;
    }

    const dOutL = delayBufL[dIdxL];
    const dOutR = delayBufR[dIdxR];
    delayBufL[dIdxL] = wetSendL + dOutR * 0.32;
    delayBufR[dIdxR] = wetSendR + dOutL * 0.32;
    dIdxL = (dIdxL + 1) % delaySamplesL;
    dIdxR = (dIdxR + 1) % delaySamplesR;

    let finalL = sumL + dOutL * 0.45;
    let finalR = sumR + dOutR * 0.45;

    if (!inMusic) {
      const tail = Math.max(0, 1 - (t - musicDuration) / 1.8);
      finalL *= tail;
      finalR *= tail;
    }

    left[i] = Math.tanh(finalL * 1.15) * 0.92;
    right[i] = Math.tanh(finalR * 1.15) * 0.92;
  }

  return { left, right, sampleRate };
}

export function encodeWavBlob(left, right, sampleRate = SAMPLE_RATE) {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buffer = new ArrayBuffer(44 + dataSize);
  const view = new DataView(buffer);

  const writeStr = (offset, str) => {
    for (let i = 0; i < str.length; i++) view.setUint8(offset + i, str.charCodeAt(i));
  };

  writeStr(0, 'RIFF');
  view.setUint32(4, 36 + dataSize, true);
  writeStr(8, 'WAVE');
  writeStr(12, 'fmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true);
  view.setUint16(22, numChannels, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * numChannels * bytesPerSample, true);
  view.setUint16(32, numChannels * bytesPerSample, true);
  view.setUint16(34, 16, true);
  writeStr(36, 'data');
  view.setUint32(40, dataSize, true);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    view.setInt16(offset, l < 0 ? l * 0x8000 : l * 0x7fff, true);
    offset += 2;
    view.setInt16(offset, r < 0 ? r * 0x8000 : r * 0x7fff, true);
    offset += 2;
  }

  return new Blob([buffer], { type: 'audio/wav' });
}

export function getLiveTelemetry(blueprint, t) {
  const {
    beatSec,
    sectionSec,
    musicDuration,
    bassRootsHz,
    chordsHz,
    melodyHz,
    melodyLabels,
    dropHz,
    dropLabels,
    dropDigits,
    screechNotesHz,
    kickBaseHz,
    kickSweep,
    kickDecay,
    wobbleMinHz,
    wobbleSpanHz,
    melodySymbol,
    dropSymbol,
  } = blueprint;

  const clampedT = Math.max(0, Math.min(musicDuration - 0.001, t));
  const sectionIdx = Math.min(7, Math.floor(clampedT / sectionSec));
  const localT = clampedT - sectionIdx * sectionSec;
  const localProgress = Math.min(1, localT / sectionSec);

  const beat = clampedT / beatSec;
  const tauBeat = (beat - Math.floor(beat)) * beatSec;
  const sub16 = Math.floor(beat * 4);
  const eighthIdx = Math.floor(beat * 2);
  const chordIdx = Math.floor(beat / 2) % chordsHz.length;

  switch (sectionIdx) {
    case 0: {
      const f = bassRootsHz[chordIdx % bassRootsHz.length] * 2;
      return { sectionIdx, localProgress, readoutLatex: String.raw`f = ${f.toFixed(1)}\text{ Hz}` };
    }
    case 1: {
      const y = kickSweep * Math.exp(-kickDecay * tauBeat) + 0.26 * Math.sin(213 * tauBeat) * Math.exp(-12 * tauBeat);
      const kHz = Math.round(kickBaseHz * Math.pow(2, y));
      return { sectionIdx, localProgress, readoutLatex: String.raw`k = ${kHz}\text{ Hz}` };
    }
    case 2: {
      const idx = eighthIdx % melodyHz.length;
      const lbl = melodyLabels[idx];
      const f = Math.round(melodyHz[idx]);
      return {
        sectionIdx,
        localProgress,
        readoutLatex: String.raw`${melodySymbol}_{${idx + 1}} = \text{${lbl}} \;\Rightarrow\; f = ${f}\text{ Hz}`,
      };
    }
    case 3: {
      const deg = 3 - Math.abs((sub16 % 6) - 3);
      const chord = chordsHz[chordIdx];
      const f = Math.round(chord[deg % chord.length]);
      return {
        sectionIdx,
        localProgress,
        readoutLatex: String.raw`a(${sub16}) = \mathrm{chord}[${deg}] = ${f}\text{ Hz}`,
      };
    }
    case 4: {
      const f = Math.round(screechNotesHz[Math.floor(beat / 2) % screechNotesHz.length]);
      return { sectionIdx, localProgress, readoutLatex: String.raw`f = ${f}\text{ Hz}` };
    }
    case 5: {
      const idx = eighthIdx % melodyHz.length;
      const lbl = melodyLabels[idx];
      const f = Math.round(melodyHz[idx]);
      return {
        sectionIdx,
        localProgress,
        readoutLatex: String.raw`${melodySymbol}_{${idx + 1}} = \text{${lbl}} \;\Rightarrow\; f = ${f}\text{ Hz}`,
      };
    }
    case 6: {
      const localBeat = localT / beatSec;
      const r = getWobbleRate(localBeat);
      const rLatex = r === 2 ? '2' : r === 1 ? '1' : String.raw`\tfrac{4}{3}`;
      const s = Math.sin((Math.PI * localBeat) / r);
      const c = Math.round(wobbleMinHz + wobbleSpanHz * s * s);
      return {
        sectionIdx,
        localProgress,
        readoutLatex: String.raw`x = ${localBeat.toFixed(1)},\quad r = ${rLatex} \;\Rightarrow\; c = ${c}\text{ Hz}`,
      };
    }
    case 7:
    default: {
      const localEighth = Math.min(dropHz.length - 1, Math.floor(localT / (beatSec / 2)));
      const lbl = dropLabels[localEighth];
      const deg = dropDigits[localEighth];
      const f = Math.round(dropHz[localEighth]);
      return {
        sectionIdx,
        localProgress,
        readoutLatex: String.raw`${dropSymbol}_{${localEighth + 1}} = \text{${lbl}} \;\Rightarrow\; ${deg} \;\Rightarrow\; f = ${f}\text{ Hz}`,
      };
    }
  }
}

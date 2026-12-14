export const SAMPLE_RATE = 44100;

function frac(x) {
  return x - Math.floor(x);
}
function saw(p) {
  return 2 * frac(p) - 1;
}
function tri(p) {
  return 4 * Math.abs(frac(p) - 0.5) - 1;
}

/**
 * Synthesizes a 33.5s stereo EDM/Math track directly from an ImageMusicBlueprint.
 */
export function synthesizeImageTrack(blueprint, sampleRate = SAMPLE_RATE) {
  const {
    beatSec,
    sectionSec,
    musicDuration,
    totalDuration,
    contour,
    melodyHz,
    curvatureSteps,
    radiusSteps,
    dropHz,
    bassRootsHz,
    chordsHz,
  } = blueprint;

  const numSamples = Math.ceil(totalDuration * sampleRate);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  let kickPhase = 0;
  let wobbleLp1 = 0;
  let wobbleLp2 = 0;
  let wobblePhase = 0;
  const sawPhases = new Float64Array(7);

  const delaySamplesL = Math.max(1, Math.floor(beatSec * 0.75 * sampleRate));
  const delaySamplesR = Math.max(1, Math.floor(beatSec * 0.5 * sampleRate));
  const delayBufL = new Float32Array(delaySamplesL);
  const delayBufR = new Float32Array(delaySamplesR);
  let dIdxL = 0;
  let dIdxR = 0;

  const twoPi = Math.PI * 2;
  const dt = 1 / sampleRate;
  const cLen = contour.length;

  for (let i = 0; i < numSamples; i++) {
    const t = i * dt;
    if (t >= musicDuration + 1.8) {
      left[i] = 0;
      right[i] = 0;
      continue;
    }

    const inMusic = t < musicDuration;
    const sectionIdx = inMusic ? Math.min(7, Math.floor(t / sectionSec)) : 8;
    const localT = inMusic ? t - sectionIdx * sectionSec : 0;
    const uContour = frac(localT / sectionSec);
    const cPt = contour[Math.floor(uContour * cLen) % cLen];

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
    let wetL = 0;
    let wetR = 0;

    // 1. x(t) — Horizontal Contour Bass
    if (inMusic && sectionIdx !== 6 && sub16InBeat !== 0) {
      const f = rootHz * 2;
      const env = Math.exp(-tau16 / 0.07) * Math.min(1, tau16 / 0.003);
      const xAmp = 0.45 + Math.abs(cPt.x) * 0.85;
      const bVal = Math.tanh(9.0 * Math.sin(twoPi * (f * tau16 + 3.5 * (1 - Math.exp(-38 * tau16))))) * env * xAmp;
      const sub = Math.sin(twoPi * rootHz * t) * env * 0.55;
      const out = bVal * 0.23 + sub * 0.25;
      sumL += out;
      sumR += out;
    }

    // 2. k(t) — Heartbeat Kick
    if (inMusic && sectionIdx >= 1) {
      const period = sectionIdx === 6 ? beatSec * 2 : beatSec;
      const tauK = t % period;
      if (tauK < dt * 1.5) kickPhase = 0;
      const y = 3.9 * Math.exp(-32 * tauK) + 0.24 * Math.sin(213 * tauK) * Math.exp(-12 * tauK);
      kickPhase += twoPi * (52 * Math.pow(2, y)) * dt;
      const kEnv = Math.exp(-tauK / 0.145) * Math.min(1, tauK / 0.0015);
      const click = Math.exp(-tauK / 0.004) * Math.sin(twoPi * 1550 * tauK) * 0.32;
      const kick = Math.tanh((Math.sin(kickPhase) * 1.45 + click) * kEnv) * 0.50;
      sumL += kick;
      sumR += kick;

      if (sectionIdx >= 2 && sectionIdx !== 6 && sub16InBeat === 2) {
        const hatEnv = Math.exp(-tau16 / 0.026);
        const noise = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        sumL += noise * hatEnv * 0.08;
        sumR += noise * hatEnv * 0.095;
      }
    }

    // 3. y(t) — Vertical Contour Melody (image height -> note pitch!)
    if (inMusic && (sectionIdx === 2 || sectionIdx === 3 || sectionIdx === 4 || sectionIdx === 7)) {
      const f = melodyHz[eighthIdx % melodyHz.length];
      const env = Math.exp(-tau8 / 0.145) * Math.min(1, tau8 / 0.004);
      const tone =
        (Math.sin(twoPi * f * t) * 0.65 +
          tri(f * t) * 0.35 +
          Math.sin(twoPi * f * 2 * t) * 0.2 * Math.exp(-tau8 / 0.05)) *
        env;
      const g = sectionIdx === 2 ? 0.28 : 0.16;
      sumL += tone * g;
      sumR += tone * g;
      wetL += tone * g * 0.36;
      wetR += tone * g * 0.36;
    }

    // 4. c_k — Fourier Harmonic Chords Arpeggio
    if (inMusic && (sectionIdx === 3 || sectionIdx === 4 || sectionIdx === 5 || sectionIdx === 7)) {
      const deg = 3 - Math.abs((sub16 % 6) - 3);
      const f = chordsHz[chordIdx][deg];
      const env = Math.exp(-tau16 / 0.09) * Math.min(1, tau16 / 0.003);
      const arp = (tri(f * t) * 0.7 + saw(f * t) * 0.3) * env;
      const g = sectionIdx === 3 ? 0.22 : 0.11;
      const pan = 0.5 + 0.4 * cPt.x;
      sumL += arp * g * (1 - pan * 0.4);
      sumR += arp * g * (0.6 + pan * 0.4);
      wetL += arp * g * 0.25;
      wetR += arp * g * 0.25;
    }

    // 5. kappa(t) — Curvature FM Screech (sharp corners = high FM index!)
    if (inMusic && (sectionIdx === 4 || sectionIdx === 7)) {
      const kappa = curvatureSteps[sub16 % curvatureSteps.length];
      if (kappa > 0.22 || sub16 % 4 === 0) {
        const f = melodyHz[Math.floor(beat) % melodyHz.length] * 0.5;
        const env = Math.exp(-tau16 / 0.11) * Math.min(1, tau16 / 0.004);
        const modIdx = 2.0 + 4.5 * kappa;
        const fm = Math.sin(twoPi * f * t + modIdx * Math.sin(4.02 * Math.PI * f * t));
        const screech = Math.tanh(fm * 1.45) * env;
        const g = sectionIdx === 4 ? 0.20 : 0.095;
        sumL += screech * g;
        sumR += screech * g;
        wetL += screech * g * 0.3;
        wetR += screech * g * 0.3;
      }
    }

    // 6. z(t) — XY Oscilloscope Supersaw (X pans stereo, Y drives pitch!)
    if (inMusic && (sectionIdx === 5 || sectionIdx === 7)) {
      const f = melodyHz[eighthIdx % melodyHz.length];
      const env = Math.min(1, tau8 / 0.006) * (0.45 + 0.55 * Math.exp(-tau8 / 0.22));
      let sL = 0;
      let sR = 0;
      const xPan = Math.max(0.15, Math.min(0.85, 0.5 + cPt.x * 0.45));
      for (let k = -3; k <= 3; k++) {
        const idx = k + 3;
        const detF = f * Math.pow(2, (0.11 * k) / 12);
        sawPhases[idx] = frac(sawPhases[idx] + detF * dt);
        const v = saw(sawPhases[idx]);
        sL += v * (1 - xPan * 0.55);
        sR += v * (0.45 + xPan * 0.55);
      }
      const g = sectionIdx === 5 ? 0.25 : 0.16;
      sumL += (sL / 7) * env * g;
      sumR += (sR / 7) * env * g;
      wetL += (sL / 7) * env * g * 0.4;
      wetR += (sR / 7) * env * g * 0.4;
    }

    // 7. |z(t)| — Radius Wobble Filter
    if (inMusic && sectionIdx === 6) {
      const rad = Math.min(1, Math.hypot(cPt.x, cPt.y) * 1.12);
      const cutoff = 160 + 2800 * rad * rad;
      wobblePhase = frac(wobblePhase + rootHz * dt);
      const rawOsc =
        saw(wobblePhase) * 0.55 +
        saw(wobblePhase * 1.502) * 0.35 +
        Math.sin(twoPi * rootHz * t) * 0.45;
      const alpha = Math.min(0.85, (twoPi * cutoff * dt) / (1 + twoPi * cutoff * dt));
      wobbleLp1 += alpha * (rawOsc - wobbleLp1);
      wobbleLp2 += alpha * (wobbleLp1 - wobbleLp2);
      const wob = Math.tanh(wobbleLp2 * 2.4) * 0.42;
      sumL += wob;
      sumR += wob;
    }

    // 8. F — Full Fourier Portrait Drop Bells (top Fourier magnitudes |c_k|)
    if (inMusic && sectionIdx === 7) {
      const localEighth = Math.floor(localT / (beatSec / 2));
      const f = dropHz[localEighth % dropHz.length];
      const env = Math.exp(-tau8 / 0.20) * Math.min(1, tau8 / 0.002);
      const bell =
        (Math.sin(twoPi * f * t + 1.8 * Math.exp(-tau8 / 0.06) * Math.sin(twoPi * f * 2.756 * t)) *
          0.7 +
          Math.sin(twoPi * f * 2 * t) * 0.3 * Math.exp(-tau8 / 0.08)) *
        env;
      const g = 0.29;
      sumL += bell * g;
      sumR += bell * g;
      wetL += bell * g * 0.55;
      wetR += bell * g * 0.55;
    }

    const dOutL = delayBufL[dIdxL];
    const dOutR = delayBufR[dIdxR];
    delayBufL[dIdxL] = wetL + dOutR * 0.32;
    delayBufR[dIdxR] = wetR + dOutL * 0.32;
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
  const dataSize = numSamples * 4;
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
  view.setUint16(22, 2, true);
  view.setUint32(24, sampleRate, true);
  view.setUint32(28, sampleRate * 4, true);
  view.setUint16(32, 4, true);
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

export function getImageTelemetry(blueprint, t) {
  const {
    beatSec,
    sectionSec,
    musicDuration,
    contour,
    melodyHz,
    melodyLabels,
    curvatureSteps,
    dropHz,
    dropLabels,
    epicycles,
    chordsHz,
    bassRootsHz,
  } = blueprint;

  const clampedT = Math.max(0, Math.min(musicDuration - 0.001, t));
  const sectionIdx = Math.min(7, Math.floor(clampedT / sectionSec));
  const localT = clampedT - sectionIdx * sectionSec;
  const u = Math.min(0.999, localT / sectionSec);
  const pt = contour[Math.floor(u * contour.length) % contour.length];

  const beat = clampedT / beatSec;
  const tauBeat = (beat - Math.floor(beat)) * beatSec;
  const sub16 = Math.floor(beat * 4);
  const eighthIdx = Math.floor(beat * 2);
  const chordIdx = Math.floor(beat / 2) % chordsHz.length;

  switch (sectionIdx) {
    case 0: {
      const f = bassRootsHz[chordIdx] * 2;
      return {
        sectionIdx,
        readoutLatex: String.raw`x(t) = ${pt.x.toFixed(2)} \;\Rightarrow\; f = ${f.toFixed(1)}\text{ Hz}`,
      };
    }
    case 1: {
      const kHz = Math.round(52 * Math.pow(2, 3.9 * Math.exp(-32 * tauBeat)));
      return { sectionIdx, readoutLatex: String.raw`k = ${kHz}\text{ Hz}` };
    }
    case 2: {
      const idx = eighthIdx % melodyHz.length;
      return {
        sectionIdx,
        readoutLatex: String.raw`y_{${idx + 1}} \;\Rightarrow\; \text{${melodyLabels[idx]}} = ${Math.round(melodyHz[idx])}\text{ Hz}`,
      };
    }
    case 3: {
      const deg = 3 - Math.abs((sub16 % 6) - 3);
      const f = Math.round(chordsHz[chordIdx][deg]);
      const amp = (epicycles[deg + 1]?.amp || 0.25).toFixed(2);
      return {
        sectionIdx,
        readoutLatex: String.raw`|c_${deg + 1}| = ${amp} \;\Rightarrow\; f = ${f}\text{ Hz}`,
      };
    }
    case 4: {
      const k = curvatureSteps[sub16 % curvatureSteps.length];
      return {
        sectionIdx,
        readoutLatex: String.raw`\kappa(t) = ${k.toFixed(2)} \;\Rightarrow\; \text{FM Index} = ${(2 + 4.5 * k).toFixed(1)}`,
      };
    }
    case 5: {
      const idx = eighthIdx % melodyHz.length;
      return {
        sectionIdx,
        readoutLatex: String.raw`z = (${pt.x.toFixed(2)},\,${(-pt.y).toFixed(2)}) \;\Rightarrow\; ${Math.round(melodyHz[idx])}\text{ Hz}`,
      };
    }
    case 6: {
      const rad = Math.min(1, Math.hypot(pt.x, pt.y) * 1.12);
      const c = Math.round(160 + 2800 * rad * rad);
      return {
        sectionIdx,
        readoutLatex: String.raw`|z(t)| = ${rad.toFixed(2)} \;\Rightarrow\; c = ${c}\text{ Hz}`,
      };
    }
    case 7:
    default: {
      const localEighth = Math.min(dropHz.length - 1, Math.floor(localT / (beatSec / 2)));
      return {
        sectionIdx,
        readoutLatex: String.raw`${dropLabels[localEighth]} \;\Rightarrow\; f = ${Math.round(dropHz[localEighth])}\text{ Hz}`,
      };
    }
  }
}

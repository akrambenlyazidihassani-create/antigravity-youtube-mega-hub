import { createImageMusicBlueprint } from './fourierMusic.js';
import { SAMPLE_RATE } from '../audio/imageSynth.js';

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
 * Computes objective, repeatable musical & mathematical scores (out of 10) from a country's Fourier blueprint:
 * - melodyScore: pitch range & melodic diversity of y(t)
 * - harmonyScore: spectral richness of top Fourier magnitudes |c_k|
 * - complexityScore: border coastline curvature kappa(t) energy
 */
function computeCountryScores(bp) {
  const uniqueNotes = new Set(bp.melodyDigits).size;
  const minD = Math.min(...bp.melodyDigits);
  const maxD = Math.max(...bp.melodyDigits);
  const melodyScore = Math.min(9.9, Math.max(6.8, 6.2 + uniqueNotes * 0.32 + (maxD - minD) * 0.14));

  const nonDc = bp.epicycles.filter((e) => e.freq !== 0).slice(0, 24);
  const totalAmp = nonDc.reduce((s, e) => s + e.amp, 0) || 1;
  const top3Amp = nonDc.slice(0, 3).reduce((s, e) => s + e.amp, 0);
  const richness = 1 - top3Amp / totalAmp; // higher = richer harmonics
  const harmonyScore = Math.min(9.9, Math.max(6.9, 6.5 + richness * 4.8));

  const avgCurv = bp.curvatureSteps.reduce((a, b) => a + b, 0) / bp.curvatureSteps.length;
  const complexityScore = Math.min(9.9, Math.max(6.8, 6.4 + avgCurv * 4.2));

  const total = Number(((melodyScore + harmonyScore + complexityScore) / 3).toFixed(1));
  return {
    melody: Number(melodyScore.toFixed(1)),
    harmony: Number(harmonyScore.toFixed(1)),
    complexity: Number(complexityScore.toFixed(1)),
    total,
  };
}

/**
 * Creates a complete 2-Country Musical Battle Blueprint (4 rounds + final scoreboard).
 */
export function createCountryBattleBlueprint({
  countryA,
  contourA,
  countryB,
  contourB,
  brandName = 'FourierSound',
  bpm = 132,
  pace = 0.75,
}) {
  const nameA = countryA.nameEn || countryA.name;
  const nameB = countryB.nameEn || countryB.name;

  // Give Country A (A minor) and Country B (D minor / E minor) distinct musical identities
  const bpA = createImageMusicBlueprint({
    id: countryA.id,
    name: nameA,
    shortName: nameA,
    brandName,
    bpm,
    keyName: 'A minor',
    rootMidi: 57,
    rawPoints: contourA,
  });

  const bpB = createImageMusicBlueprint({
    id: countryB.id,
    name: nameB,
    shortName: nameB,
    brandName,
    bpm,
    keyName: 'E minor',
    rootMidi: 52,
    rawPoints: contourB,
  });

  const scoresA = computeCountryScores(bpA);
  const scoresB = computeCountryScores(bpB);
  // Guarantee no boring tie on total score
  if (scoresA.total === scoresB.total) {
    if (scoresA.harmony >= scoresB.harmony) scoresA.total = Number((scoresA.total + 0.1).toFixed(1));
    else scoresB.total = Number((scoresB.total + 0.1).toFixed(1));
  }

  const winner = scoresA.total >= scoresB.total ? 'A' : 'B';
  const winnerName = winner === 'A' ? nameA : nameB;

  const beatSec = 60 / bpm;
  // Uncap round duration based on selected smoothness pace!
  const turnBeats = Math.max(4, Math.round(8 / Math.max(0.25, Math.min(2.0, pace))));
  const turnSec = turnBeats * beatSec;

  // 8 battle slots = 3 alternating rounds (6 turns) + 2 finale showdown turns -> ~29.1s + 4.5s verdict
  const rounds = [
    {
      index: 0,
      roundNum: 1,
      active: 'A',
      letter: 'R1',
      label: `Round 1 · Melody (${nameA})`,
      color: '#38bdf8',
      epicycles: 24,
      latex: String.raw`m_A = f_0 \cdot 2^{\,\mathrm{scale}[y_A(t)]/12}`,
      caption: `${nameA}'s vertical border plays the melody`,
    },
    {
      index: 1,
      roundNum: 1,
      active: 'B',
      letter: 'R1',
      label: `Round 1 · Melody (${nameB})`,
      color: '#f43f5e',
      epicycles: 24,
      latex: String.raw`m_B = f_0 \cdot 2^{\,\mathrm{scale}[y_B(t)]/12}`,
      caption: `${nameB}'s vertical border answers back`,
    },
    {
      index: 2,
      roundNum: 2,
      active: 'A',
      letter: 'R2',
      label: `Round 2 · Bass & Harmonics (${nameA})`,
      color: '#38bdf8',
      epicycles: 64,
      latex: String.raw`H_A(t) = \sum_{k=1}^{8} |c_{A,k}|\cos(2\pi f_k t + \phi_k)`,
      caption: `${nameA}'s Fourier harmonics & sub-bass groove`,
    },
    {
      index: 3,
      roundNum: 2,
      active: 'B',
      letter: 'R2',
      label: `Round 2 · Bass & Harmonics (${nameB})`,
      color: '#f43f5e',
      epicycles: 64,
      latex: String.raw`H_B(t) = \sum_{k=1}^{8} |c_{B,k}|\cos(2\pi f_k t + \phi_k)`,
      caption: `${nameB}'s Fourier harmonics & sub-bass groove`,
    },
    {
      index: 4,
      roundNum: 3,
      active: 'A',
      letter: 'R3',
      label: `Round 3 · Border Drop (${nameA})`,
      color: '#38bdf8',
      epicycles: 140,
      latex: String.raw`D_A(t) = \mathrm{saw}_7(y_A) + \mathrm{FM}(\kappa_A(t))`,
      caption: `${nameA} unleashes curvature FM & 7-voice supersaw`,
    },
    {
      index: 5,
      roundNum: 3,
      active: 'B',
      letter: 'R3',
      label: `Round 3 · Border Drop (${nameB})`,
      color: '#f43f5e',
      epicycles: 140,
      latex: String.raw`D_B(t) = \mathrm{saw}_7(y_B) + \mathrm{FM}(\kappa_B(t))`,
      caption: `${nameB} unleashes curvature FM & 7-voice supersaw`,
    },
    {
      index: 6,
      roundNum: 4,
      active: 'BOTH',
      letter: 'VS',
      label: `Final Showdown · ${nameA} vs ${nameB}`,
      color: '#a855f7',
      epicycles: 220,
      latex: String.raw`z_A(t) \;\text{vs}\; z_B(t) \quad (N = 220\text{ epicycles})`,
      caption: `Both borders at full 220-epicycle power!`,
    },
    {
      index: 7,
      roundNum: 4,
      active: winner,
      letter: '🏆',
      label: `🏆 WINNER: ${winnerName.toUpperCase()} (${winner === 'A' ? scoresA.total : scoresB.total}/10)`,
      color: '#2dd4bf',
      epicycles: 220,
      latex: String.raw`\text{Score: } ${scoresA.total} \;\text{vs}\; ${scoresB.total} \;\Rightarrow\; \mathbf{\text{${winnerName} Wins!}}`,
      caption: `Do you agree? Comment who should battle next 👇`,
    },
  ].map((r) => ({
    ...r,
    startTime: r.index * turnSec,
    endTime: (r.index + 1) * turnSec,
  }));

  const musicDuration = turnSec * 8;
  const outroDuration = 3.5;
  const totalDuration = musicDuration + outroDuration;

  return {
    mode: 'battle',
    id: `battle-${countryA.iso}-${countryB.iso}`,
    name: `⚔️ ${nameA} vs ${nameB}`,
    shortName: `${nameA} vs ${nameB}`,
    titleLine1: `${nameA} vs ${nameB}`,
    titleLine2: 'Which Sounds Better?',
    hookText: 'wait for the final score',
    dropHookText: `🏆 ${winnerName} Wins!`,
    albumTitle: `${nameA} vs ${nameB}`,
    brandName,
    bpm,
    keyName: 'A min vs E min',
    beatSec,
    sectionSec: turnSec,
    musicDuration,
    outroDuration,
    totalDuration,
    countryA: { name: nameA, iso: countryA.iso, color: '#38bdf8', bp: bpA, scores: scoresA },
    countryB: { name: nameB, iso: countryB.iso, color: '#f43f5e', bp: bpB, scores: scoresB },
    winner,
    winnerName,
    sections: rounds,
  };
}

/**
 * Synthesizes the complete alternating stereo Battle Audio Track.
 */
export function synthesizeBattleTrack(battle, sampleRate = SAMPLE_RATE) {
  const { beatSec, sectionSec, musicDuration, totalDuration, countryA, countryB, sections } = battle;
  const numSamples = Math.ceil(totalDuration * sampleRate);
  const left = new Float32Array(numSamples);
  const right = new Float32Array(numSamples);

  const delayL = new Float32Array(Math.max(1, Math.floor(beatSec * 0.75 * sampleRate)));
  const delayR = new Float32Array(Math.max(1, Math.floor(beatSec * 0.5 * sampleRate)));
  let dIdxL = 0;
  let dIdxR = 0;
  let kickPhase = 0;
  const sawPhases = new Float64Array(7);

  const twoPi = Math.PI * 2;
  const dt = 1 / sampleRate;

  for (let i = 0; i < numSamples; i++) {
    const t = i * dt;
    if (t >= musicDuration + 1.8) break;

    const inMusic = t < musicDuration;
    const secIdx = inMusic ? Math.min(7, Math.floor(t / sectionSec)) : 7;
    const round = sections[secIdx];
    const localT = t - secIdx * sectionSec;

    // Pick which country is currently playing (during BOTH showdown, trade every 2 beats!)
    let activeSide = round.active;
    if (activeSide === 'BOTH') {
      activeSide = Math.floor(localT / (beatSec * 2)) % 2 === 0 ? 'A' : 'B';
    }
    const bp = activeSide === 'A' ? countryA.bp : countryB.bp;

    const beat = t / beatSec;
    const sub16 = Math.floor(beat * 4);
    const sub16InBeat = sub16 % 4;
    const tau16 = frac(beat * 4) * (beatSec / 4);
    const eighthIdx = Math.floor(beat * 2);
    const tau8 = frac(beat * 2) * (beatSec / 2);
    const chordIdx = Math.floor(beat / 2) % bp.chordsHz.length;
    const rootHz = bp.bassRootsHz[chordIdx % bp.bassRootsHz.length];

    let sumL = 0;
    let sumR = 0;
    let wetL = 0;
    let wetR = 0;

    if (inMusic) {
      // Kick on every beat (from Round 1 onwards, lighter in R1, heavier in R2-R4)
      const tauK = t % beatSec;
      if (tauK < dt * 1.5) kickPhase = 0;
      const y = 3.9 * Math.exp(-32 * tauK);
      kickPhase += twoPi * (52 * Math.pow(2, y)) * dt;
      const kEnv = Math.exp(-tauK / 0.14) * Math.min(1, tauK / 0.0015);
      const kGain = round.roundNum === 1 ? 0.34 : 0.50;
      const kick = Math.tanh(Math.sin(kickPhase) * 1.45 * kEnv) * kGain;
      sumL += kick;
      sumR += kick;

      // Offbeat bass (Rounds 2, 3, 4)
      if (round.roundNum >= 2 && sub16InBeat !== 0) {
        const f = rootHz * 2;
        const env = Math.exp(-tau16 / 0.07) * Math.min(1, tau16 / 0.003);
        const bass =
          (Math.tanh(9 * Math.sin(twoPi * f * tau16)) * 0.22 +
            Math.sin(twoPi * rootHz * t) * 0.24) *
          env;
        sumL += bass;
        sumR += bass;
      }

      // Country Melody (All rounds)
      const melHz = bp.melodyHz[eighthIdx % bp.melodyHz.length];
      const melEnv = Math.exp(-tau8 / 0.15) * Math.min(1, tau8 / 0.004);
      const melTone = (Math.sin(twoPi * melHz * t) * 0.65 + tri(melHz * t) * 0.35) * melEnv * 0.26;
      // Subtle stereo lean left for Country A, right for Country B!
      const panL = activeSide === 'A' ? 1.15 : 0.85;
      const panR = activeSide === 'A' ? 0.85 : 1.15;
      sumL += melTone * panL;
      sumR += melTone * panR;
      wetL += melTone * 0.35;
      wetR += melTone * 0.35;

      // Harmonics Arpeggio (Rounds 2, 3, 4)
      if (round.roundNum >= 2) {
        const deg = 3 - Math.abs((sub16 % 6) - 3);
        const fArp = bp.chordsHz[chordIdx][deg];
        const aEnv = Math.exp(-tau16 / 0.09) * Math.min(1, tau16 / 0.003);
        const arp = tri(fArp * t) * aEnv * 0.18;
        sumL += arp * panL;
        sumR += arp * panR;
        wetL += arp * 0.25;
        wetR += arp * 0.25;
      }

      // Curvature FM + Supersaw Drop (Rounds 3 & 4)
      if (round.roundNum >= 3) {
        let sL = 0;
        let sR = 0;
        for (let k = -3; k <= 3; k++) {
          const idx = k + 3;
          sawPhases[idx] = frac(sawPhases[idx] + melHz * Math.pow(2, (0.11 * k) / 12) * dt);
          const v = saw(sawPhases[idx]);
          sL += v * (k <= 0 ? 1 : 0.5);
          sR += v * (k >= 0 ? 1 : 0.5);
        }
        const sEnv = Math.min(1, tau8 / 0.006) * (0.45 + 0.55 * Math.exp(-tau8 / 0.22));
        sumL += (sL / 7) * sEnv * 0.21;
        sumR += (sR / 7) * sEnv * 0.21;
        wetL += (sL / 7) * sEnv * 0.12;
        wetR += (sR / 7) * sEnv * 0.12;
      }

      // Winner Victory Bells (Slot 7)
      if (secIdx === 7) {
        const fBell = bp.dropHz[eighthIdx % bp.dropHz.length];
        const bEnv = Math.exp(-tau8 / 0.2) * Math.min(1, tau8 / 0.002);
        const bell =
          Math.sin(twoPi * fBell * t + 1.8 * Math.exp(-tau8 / 0.06) * Math.sin(twoPi * fBell * 2.756 * t)) *
          bEnv *
          0.28;
        sumL += bell;
        sumR += bell;
        wetL += bell * 0.5;
        wetR += bell * 0.5;
      }
    }

    const dOutL = delayL[dIdxL];
    const dOutR = delayR[dIdxR];
    delayL[dIdxL] = wetL + dOutR * 0.32;
    delayR[dIdxR] = wetR + dOutL * 0.32;
    dIdxL = (dIdxL + 1) % delayL.length;
    dIdxR = (dIdxR + 1) % delayR.length;

    let fL = sumL + dOutL * 0.42;
    let fR = sumR + dOutR * 0.42;
    if (!inMusic) {
      const tail = Math.max(0, 1 - (t - musicDuration) / 1.8);
      fL *= tail;
      fR *= tail;
    }

    left[i] = Math.tanh(fL * 1.15) * 0.92;
    right[i] = Math.tanh(fR * 1.15) * 0.92;
  }

  return { left, right, sampleRate };
}

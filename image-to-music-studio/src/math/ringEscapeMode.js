import { SAMPLE_RATE } from '../audio/imageSynth.js';

/**
 * Ring Escape — rebuilt from a frame-by-frame study of the reference video.
 *
 * Mechanic (matches the reference exactly):
 * - A white ball bounces inside the hole of thousands of concentric rotating rings.
 * - Each ring has ONE gap. When the ball reaches the innermost ring inside its gap,
 *   the ring breaks, the next rings collapse inward, and the ball keeps flying through
 *   consecutive aligned gaps -> a STREAK (counter drops 5,000 -> 4,952, "STREAK x48").
 * - While the ball only bounces inside the circle, the counter is frozen and the song
 *   stays MUFFLED / low. During a streak the song opens UP. Right before the drop there
 *   is a short near-silence, then the FULL ORIGINAL song plays (outro).
 *
 * Everything is parametric: the user places "Sound-UP moments" (time, rings, intensity)
 * and a physics director steers the bounces + gap placement so a REAL streak happens
 * at each moment, while keeping the ball trapped (zero breaks) in between.
 */

// Geometry in design units (short side of the frame = 1080).
// Measured on the reference: hole radius ≈ 0.32·H, ring spacing ≈ 0.0172·H, line ≈ 0.0057·H.
export const RING_GEOM = { R0: 345, spacing: 18.5, lineW: 6.2, ballR: 13 };

export const RING_MELODIES = [
  {
    id: 'stay_with_me',
    name: '🎹 Demo: Emotional Piano',
    notes: [62, 65, 69, 74, 72, 69, 65, 69, 58, 62, 65, 70, 69, 65, 62, 65, 60, 65, 69, 72, 74, 72, 69, 65, 60, 64, 67, 72, 71, 67, 64, 67],
    bass: [38, 34, 41, 36],
  },
  {
    id: 'interstellar',
    name: '🌌 Demo: Cosmic Piano',
    notes: [57, 64, 57, 64, 59, 64, 59, 64, 60, 64, 60, 64, 62, 64, 62, 64, 64, 69, 64, 69, 64, 71, 64, 71, 64, 72, 64, 72, 64, 71, 64, 69],
    bass: [45, 43, 41, 40],
  },
  {
    id: 'phonk',
    name: '🔥 Demo: Phonk Drift',
    notes: [60, 60, 63, 60, 67, 66, 63, 60, 60, 60, 63, 67, 70, 67, 63, 60, 58, 58, 60, 63, 65, 63, 60, 58, 60, 63, 67, 72, 70, 67, 63, 60],
    bass: [36, 36, 34, 31],
  },
];

export const RING_THEMES = [
  { id: 'viral', name: '🎨 Viral Pastel (peach → mint → cyan)' },
  { id: 'ice', name: '❄️ Ice Cyan & Sky' },
  { id: 'sunset', name: '🌅 Sunset Peach & Rose' },
  { id: 'mono', name: '⚪ Mono White' },
  { id: 'neon', name: '🌈 Neon Rainbow' },
];

// Color by absolute ring index (the reference changes color as rings are eaten:
// peach for the first ~45 rings, mint after the first big streak, cyan by ~230).
const PALETTES = {
  viral: [[0, [242, 198, 176]], [45, [214, 232, 178]], [110, [178, 232, 188]], [220, [160, 226, 216]], [330, [170, 208, 242]], [430, [208, 188, 242]], [520, [242, 188, 214]], [600, [242, 198, 176]]],
  ice: [[0, [190, 236, 240]], [150, [160, 214, 246]], [300, [200, 200, 250]], [450, [190, 236, 240]]],
  sunset: [[0, [250, 200, 170]], [120, [250, 176, 176]], [240, [240, 180, 220]], [360, [250, 214, 160]], [480, [250, 200, 170]]],
  mono: [[0, [235, 235, 240]], [100, [235, 235, 240]]],
  neon: [[0, [255, 120, 140]], [60, [255, 200, 90]], [120, [120, 240, 140]], [180, [90, 210, 255]], [240, [180, 130, 255]], [300, [255, 120, 140]]],
};

export function ringColor(theme, k) {
  const stops = PALETTES[theme] || PALETTES.viral;
  const period = stops[stops.length - 1][0];
  const x = ((k % period) + period) % period;
  for (let i = 0; i < stops.length - 1; i++) {
    const [a, ca] = stops[i];
    const [b, cb] = stops[i + 1];
    if (x >= a && x <= b) {
      const f = (x - a) / Math.max(1, b - a);
      return [
        Math.round(ca[0] + (cb[0] - ca[0]) * f),
        Math.round(ca[1] + (cb[1] - ca[1]) * f),
        Math.round(ca[2] + (cb[2] - ca[2]) * f),
      ];
    }
  }
  return stops[0][1];
}

/** Timing measured on the reference video (counter 5,000 -> 4,770 in 7 streaks). */
export const REFERENCE_UP_MOMENTS = [
  { t: 1.6, rings: 48, intensity: 100 },
  { t: 2.6, rings: 41, intensity: 95 },
  { t: 4.1, rings: 24, intensity: 80 },
  { t: 5.4, rings: 28, intensity: 85 },
  { t: 7.3, rings: 22, intensity: 85 },
  { t: 11.2, rings: 6, intensity: 60 },
  { t: 12.2, rings: 47, intensity: 100 },
];
export const REFERENCE_DROP_TIME = 17.8;
export const REFERENCE_PRE_DROP_SILENCE = 0.45;

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function normAngle(a) {
  const tp = Math.PI * 2;
  let r = a % tp;
  if (r < 0) r += tp;
  return r;
}

function angDist(a, b) {
  let d = normAngle(a - b);
  if (d > Math.PI) d = Math.PI * 2 - d;
  return d;
}

function midiToHz(m) {
  return 440 * Math.pow(2, (m - 69) / 12);
}

/**
 * Deterministic physics + director. Returns per-ring gap data (phi/omega/halfW),
 * 60 fps snapshots for rendering, and bounce/break events for audio sync.
 */
export function simulateRingEscape(bp) {
  const G = RING_GEOM;
  const simHz = 240;
  const dt = 1 / simHz;
  const snapEvery = 4; // -> 60 fps snapshots
  const D = Math.max(1, bp.dropTime);
  const steps = Math.ceil(D * simHz);
  const startRings = Math.max(10, bp.startRings | 0);
  const N = startRings + 160;
  const rand = mulberry32((bp.seed ?? 1337) >>> 0);

  // --- Natural ring field: gaps follow a random walk across ring index, so consecutive
  // gaps form the big jagged "eroded" channels seen in the reference.
  const phi = new Float32Array(N);
  const omega = new Float32Array(N);
  const halfW = new Float32Array(N);
  const baseOmega = -1.05 * (bp.ringSpeed ?? 1);
  let p = rand() * Math.PI * 2;
  let w = 0.6;
  for (let k = 0; k < N; k++) {
    if (rand() < 0.07) p += (rand() < 0.5 ? -1 : 1) * (0.7 + rand() * 1.3);
    else p += (rand() - 0.5) * 0.32;
    w += (rand() - 0.5) * 0.16;
    if (rand() < 0.04) w = 0.32 + rand() * 0.68;
    w = Math.max(0.32, Math.min(1.0, w));
    phi[k] = p;
    halfW[k] = w;
    omega[k] = baseOmega * (1 + 0.045 * Math.sin(k * 0.61) + 0.02 * Math.sin(k * 0.173));
  }
  // First ring: gap at the top so the ball (falling first) is trapped at the start.
  phi[0] = -Math.PI / 2;

  const markers = (bp.upMoments || [])
    .map((m) => ({
      t: Number(m.t),
      rings: Math.max(1, Math.round(Number(m.rings) || 1)),
      intensity: Math.max(0.1, Math.min(1, (Number(m.intensity) || 100) / 100)),
    }))
    .filter((m) => m.t > 0.25 && m.t < D - 0.2)
    .sort((a, b) => a.t - b.t);
  let mi = 0;

  const R0 = G.R0;
  const SP = G.spacing;
  const BR = G.ballR;
  const gravity = 1500;
  const vMin = 900;
  const vMax = 1800;
  const collapseRate = 34;

  let bx = 0;
  let by = -70;
  let vx = 360;
  let vy = -180;
  let k = 0;
  let off = 0;
  let t = 0;

  const streak = { active: false, target: 0, count: 0, intensity: 1 };
  let lastBreakT = -10;
  let lastStreakCount = 0;
  let lastBounceEvT = -10;
  let bounceLog = [];
  const events = [];
  let streakTotal = 0;

  const snapCount = Math.floor(steps / snapEvery) + 2;
  const snapBx = new Float32Array(snapCount);
  const snapBy = new Float32Array(snapCount);
  const snapK = new Int32Array(snapCount);
  const snapOff = new Float32Array(snapCount);
  const snapStreak = new Int16Array(snapCount);
  let si = 0;

  const ringR = (j, o) => R0 + (j - o) * SP;
  const gapC = (j, tt) => phi[j] + omega[j] * tt;
  const inGap = (j, a, tt, margin) => angDist(a, gapC(j, tt)) < halfW[j] - margin;

  function predictImpact(x, y, pvx, pvy, o, t0, kk, maxT) {
    let px = x, py = y, qx = pvx, qy = pvy, po = o, tt = t0;
    const n = Math.ceil(maxT * simHz);
    const cr = Math.min(1, dt * collapseRate);
    for (let s = 0; s < n; s++) {
      qy += gravity * dt;
      px += qx * dt;
      py += qy * dt;
      po += (kk - po) * cr;
      tt += dt;
      if (Math.hypot(px, py) + BR >= ringR(kk, po)) return { t: tt, a: Math.atan2(py, px) };
    }
    return null;
  }

  // Can we place ring kk's gap so it covers angle a at time tt without contradicting
  // any bounce that already happened on this ring? (keeps the video physically honest)
  function gapPlacementFor(kk, a, tt) {
    const hw = Math.max(halfW[kk], 0.42);
    for (const jit of [0, 0.3, -0.3, 0.55, -0.55]) {
      const newPhi = a + jit * hw - omega[kk] * tt;
      let ok = true;
      for (const e of bounceLog) {
        if (angDist(e.a, newPhi + omega[kk] * e.t) < hw + 0.04) { ok = false; break; }
      }
      if (ok) return { phi: newPhi, hw };
    }
    return null;
  }

  function clampSpeed(cx, cy) {
    const s = Math.hypot(cx, cy);
    if (s < vMin) return [cx * (vMin / s), cy * (vMin / s)];
    if (s > vMax) return [cx * (vMax / s), cy * (vMax / s)];
    return [cx, cy];
  }

  // Steering: choose the bounce "spin" so the NEXT impact either avoids the gap
  // (stay trapped) or lands right at the next Sound-UP moment.
  function steerAfterBounce(nx, ny) {
    const tx = -ny;
    const ty = nx;
    const pending = mi < markers.length ? markers[mi] : null;
    const organic = (rand() - 0.5) * 300;
    let best = null;
    let bestScore = Infinity;
    let fallback = null;
    let fallbackDist = -1;
    for (let K = -480; K <= 480; K += 40) {
      for (const sc of [0.78, 0.86, 0.93, 1.0, 1.08, 1.16, 1.25]) {
        const [cvx, cvy] = clampSpeed((vx + tx * K) * sc, (vy + ty * K) * sc);
        const imp = predictImpact(bx, by, cvx, cvy, off, t, k, 2.6);
        if (!imp) continue;
        const outDist = angDist(imp.a, gapC(k, imp.t)) - halfW[k];
        if (outDist > fallbackDist) { fallbackDist = outDist; fallback = [cvx, cvy]; }
        let score = Infinity;
        if (pending && imp.t >= pending.t - 0.1 && pending.t - t < 2.6) {
          if (gapPlacementFor(k, imp.a, imp.t)) score = Math.abs(imp.t - pending.t) + Math.abs(K - organic) / 4000;
        } else if (outDist > 0.14) {
          // Stay trapped. If an UP moment is coming, set up the NEXT bounce so it can
          // reach the moment precisely (leave ~0.5 s of flight before it).
          score = pending && pending.t - t < 2.6
            ? 0.3 + Math.abs(pending.t - imp.t - 0.5) + Math.abs(K - organic) / 4000
            : Math.abs(K - organic) / 1000;
        }
        if (score < bestScore) { bestScore = score; best = [cvx, cvy]; }
      }
    }
    const pick = best || fallback;
    if (pick) { vx = pick[0]; vy = pick[1]; }
  }

  function breakRing(a) {
    streak.count++;
    streakTotal++;
    events.push({ t, type: 'break', ring: k, x: bx, y: by, a, streak: streak.count, intensity: streak.intensity });
    lastBreakT = t;
    lastStreakCount = streak.count;
    k++;
    bounceLog = [];
    const remaining = startRings - k;
    if (streak.count < streak.target && remaining > 0) {
      // Next ring's gap opens right where the ball is flying -> streak continues
      halfW[k] = Math.max(halfW[k], 0.42);
      phi[k] = a + (rand() - 0.5) * 0.5 * halfW[k] - omega[k] * t;
      const d = Math.hypot(bx, by) || 1;
      const nx = bx / d;
      const ny = by / d;
      const vr = vx * nx + vy * ny;
      if (vr < 1350) { vx += nx * (1350 - vr); vy += ny * (1350 - vr); }
    } else {
      streak.active = false;
      phi[k] = a + Math.PI + (rand() - 0.5) * 1.2 - omega[k] * t;
    }
  }

  for (let step = 0; step < steps; step++) {
    if (step % snapEvery === 0 && si < snapCount) {
      snapBx[si] = bx;
      snapBy[si] = by;
      snapK[si] = k;
      snapOff[si] = off;
      snapStreak[si] = lastStreakCount >= 2 && t - lastBreakT < 0.9 ? lastStreakCount : 0;
      si++;
    }

    vy += gravity * dt;
    bx += vx * dt;
    by += vy * dt;
    off += (k - off) * Math.min(1, dt * collapseRate);
    t = (step + 1) * dt;

    const d = Math.hypot(bx, by);
    const R = ringR(k, off);
    if (d + BR < R || d < 1e-6) continue;

    const a = Math.atan2(by, bx);
    const nx = bx / d;
    const ny = by / d;
    let pass = false;

    if (streak.active) {
      pass = inGap(k, a, t, 0);
      if (!pass) streak.active = false;
    } else if (mi < markers.length && t >= markers[mi].t - 0.12 && startRings - k > 0) {
      const place = gapPlacementFor(k, a, t);
      if (place) {
        phi[k] = place.phi;
        halfW[k] = place.hw;
        const m = markers[mi++];
        m.actual = t;
        streak.active = true;
        streak.target = Math.min(m.rings, startRings - k);
        streak.count = 0;
        streak.intensity = m.intensity;
        pass = true;
      }
    } else if (inGap(k, a, t, 0.03) && startRings - k > 0) {
      // Natural (unplanned) slip through a gap: a tiny 1-ring break, like 4,849 -> 4,848.
      // It does NOT open the sound: the volume only rises at the user's Sound-UP moments.
      streak.active = true;
      streak.target = 1;
      streak.count = 0;
      streak.intensity = 0;
      pass = true;
    }

    if (pass) {
      breakRing(a);
      continue;
    }

    // Bounce on the solid part of the innermost ring
    const clampR = Math.max(20, R - BR - 0.25);
    bx = nx * clampR;
    by = ny * clampR;
    const vn = vx * nx + vy * ny;
    if (vn > 0) {
      vx -= 2 * vn * nx;
      vy -= 2 * vn * ny;
      bounceLog.push({ t, a });
      steerAfterBounce(nx, ny);
      if (t - lastBounceEvT > 0.06) {
        lastBounceEvT = t;
        events.push({ t, type: 'bounce', ring: k, x: bx, y: by, a });
      }
    }
  }

  // final snapshot
  if (si < snapCount) {
    snapBx[si] = bx;
    snapBy[si] = by;
    snapK[si] = k;
    snapOff[si] = off;
    snapStreak[si] = 0;
    si++;
  }

  const streakCount = events.filter((e) => e.type === 'break' && e.streak === 1).length;
  return {
    simFps: 60,
    snapCount: si,
    N,
    phi,
    omega,
    halfW,
    snapBx,
    snapBy,
    snapK,
    snapOff,
    snapStreak,
    events,
    markerHits: markers.map((m) => ({ t: m.t, actual: m.actual ?? null })),
    stats: { broken: k, streaks: streakCount, finalCount: Math.max(0, startRings - k), totalBreaks: streakTotal },
  };
}

export function createRingEscapeBlueprint({
  demoId = 'stay_with_me',
  songName = null,
  customAudio = null,
  songStart = 0,
  aspect = 'landscape',
  upMoments = REFERENCE_UP_MOMENTS,
  dropTime = REFERENCE_DROP_TIME,
  preDropSilence = REFERENCE_PRE_DROP_SILENCE,
  afterDrop = 8,
  muffledVol = 55,
  muffleHz = 650,
  upVol = 85,
  upRelease = 0.35,
  tickVol = 0,
  dropImpact = true,
  startRings = 5000,
  theme = 'viral',
  ringSpeed = 1.0,
  seed = 1337,
  outroMode = 'auto',
  lyrics = '',
  wordDur = 0.5,
  cutDur = 2.0,
  revealImages = [],
  brandName = '',
} = {}) {
  const melody = RING_MELODIES.find((m) => m.id === demoId) || RING_MELODIES[0];
  const drop = Math.max(2, Number(dropTime) || REFERENCE_DROP_TIME);
  const after = Math.max(1, Number(afterDrop) || 8);
  const total = Number((drop + after).toFixed(2));
  const landscape = aspect !== 'portrait';
  const label = songName ? `🎵 ${songName}` : melody.name;

  const bp = {
    mode: 'rings',
    id: `rings-${songName ? 'custom' : melody.id}-${startRings}`,
    name: `⭕ Ring Escape · ${label}`,
    shortName: `ring-escape-${startRings}`,
    albumTitle: songName || 'Ring Escape',
    demoId: melody.id,
    melody,
    songName,
    customAudio,
    songStart: Math.max(0, Number(songStart) || 0),
    aspect: landscape ? 'landscape' : 'portrait',
    canvasW: landscape ? 1920 : 1080,
    canvasH: landscape ? 1080 : 1920,
    upMoments: (upMoments || []).map((m) => ({ t: Number(m.t), rings: Number(m.rings), intensity: Number(m.intensity) })),
    dropTime: drop,
    preDropSilence: Math.max(0, Math.min(2, Number(preDropSilence) || 0)),
    afterDrop: after,
    muffledVol: Math.max(5, Math.min(100, Number(muffledVol))),
    muffleHz: Math.max(200, Math.min(4000, Number(muffleHz))),
    upVol: Math.max(5, Math.min(100, Number(upVol))),
    upRelease: Math.max(0.08, Math.min(2, Number(upRelease))),
    tickVol: Math.max(0, Math.min(100, Number(tickVol) || 0)),
    dropImpact: Boolean(dropImpact),
    startRings: Math.max(10, Number(startRings) | 0),
    theme,
    ringSpeed: Math.max(0.2, Math.min(3, Number(ringSpeed) || 1)),
    seed: seed | 0,
    outroMode,
    lyrics: lyrics || '',
    wordDur: Math.max(0.1, Number(wordDur) || 0.5),
    cutDur: Math.max(0.3, Number(cutDur) || 2),
    revealImages: Array.isArray(revealImages) ? revealImages : [],
    brandName,
    ringDuration: drop,
    totalDuration: total,
    musicDuration: total,
    bpm: 120,
    keyName: label,
  };
  bp.sim = simulateRingEscape(bp);
  return bp;
}

/** Lyric parser: "Stay@0 with@0.4 me@0.8"  or  "Stay | with | me"  (times relative to the drop). */
export function parseLyrics(text, wordDur = 0.5) {
  const raw = (text || '').trim();
  if (!raw) return [];
  const parts = raw.includes('|') ? raw.split('|') : raw.split(/\s+/);
  const out = [];
  let cursor = 0.15;
  for (const part of parts) {
    const p = part.trim();
    if (!p) continue;
    const m = p.match(/^(.*?)@(-?[\d.]+)$/);
    if (m && m[1].trim()) {
      const tt = Number(m[2]);
      out.push({ word: m[1].trim(), t: tt });
      cursor = tt + wordDur;
    } else {
      out.push({ word: p, t: cursor });
      cursor += wordDur;
    }
  }
  return out.sort((a, b) => a.t - b.t);
}

export function computeWaveformPeaks(rawLeft, sampleRate, startOffsetSec, durationSec, numBars = 160) {
  const peaks = new Float32Array(numBars);
  if (!rawLeft || !rawLeft.length || durationSec <= 0) return peaks;
  const start = Math.floor(Math.max(0, startOffsetSec) * sampleRate);
  const total = Math.max(1, Math.floor(durationSec * sampleRate));
  const step = Math.max(1, Math.floor(total / numBars));
  const stride = Math.max(1, Math.floor(step / 64));
  let maxP = 1e-4;
  for (let b = 0; b < numBars; b++) {
    const a = start + b * step;
    const e = Math.min(rawLeft.length, a + step);
    let pk = 0;
    for (let i = a; i < e; i += stride) {
      const v = Math.abs(rawLeft[i]);
      if (v > pk) pk = v;
    }
    peaks[b] = pk;
    if (pk > maxP) maxP = pk;
  }
  for (let b = 0; b < numBars; b++) peaks[b] /= maxP;
  return peaks;
}

/** Suggest Sound-UP moments from the song's own accents (onset strength peaks). */
export function autoDetectUpMoments(rawLeft, sampleRate, songStart, dropTime) {
  const hop = Math.floor(sampleRate * 0.05);
  const start = Math.floor(songStart * sampleRate);
  const frames = Math.floor((dropTime * sampleRate) / hop);
  const energy = new Float32Array(frames);
  for (let f = 0; f < frames; f++) {
    let s = 0;
    const a = start + f * hop;
    for (let i = a + 1; i < a + hop && i < rawLeft.length; i++) {
      const d = rawLeft[i] - rawLeft[i - 1];
      s += d * d;
    }
    energy[f] = Math.sqrt(s / hop);
  }
  const flux = new Float32Array(frames);
  for (let f = 6; f < frames; f++) {
    let m = 0;
    for (let j = f - 6; j < f; j++) m += energy[j];
    flux[f] = Math.max(0, energy[f] - m / 6);
  }
  const sorted = Array.from(flux).sort((x, y) => x - y);
  const thr = sorted[Math.floor(sorted.length * 0.6)] || 0;
  const peaks = [];
  for (let f = 1; f < frames - 1; f++) {
    const tt = f * 0.05;
    if (tt < 1.0 || tt > dropTime - 1.2) continue;
    if (flux[f] > thr && flux[f] >= flux[f - 1] && flux[f] >= flux[f + 1]) peaks.push({ t: tt, s: flux[f] });
  }
  peaks.sort((x, y) => y.s - x.s);
  const maxCount = Math.max(2, Math.floor(dropTime / 2.3));
  const chosen = [];
  for (const pk of peaks) {
    if (chosen.every((c) => Math.abs(c.t - pk.t) >= 1.5)) chosen.push(pk);
    if (chosen.length >= maxCount) break;
  }
  const maxS = chosen.reduce((m, c) => Math.max(m, c.s), 1e-6);
  return chosen
    .sort((x, y) => x.t - y.t)
    .map((c) => {
      const n = c.s / maxS;
      return { t: Number(c.t.toFixed(2)), rings: Math.round(10 + 38 * n), intensity: Math.round(65 + 35 * n) };
    });
}

/** Suggest the drop: biggest sustained loudness jump in the song. */
export function autoDetectDrop(rawLeft, sampleRate, songStart, minT = 6, maxT = 40) {
  const win = 0.25;
  const hop = Math.floor(sampleRate * win);
  const start = Math.floor(songStart * sampleRate);
  const n = Math.floor((rawLeft.length - start) / hop);
  const rms = new Float32Array(n);
  for (let f = 0; f < n; f++) {
    let s = 0;
    const a = start + f * hop;
    for (let i = a; i < a + hop; i += 4) s += rawLeft[i] * rawLeft[i];
    rms[f] = Math.sqrt(s / (hop / 4));
  }
  let best = null;
  let bestScore = 0;
  const span = 8; // 2 s
  for (let f = Math.ceil(minT / win); f < Math.min(n - span, maxT / win); f++) {
    let pre = 0, post = 0;
    for (let j = 1; j <= span; j++) { pre += rms[f - j]; post += rms[f + j - 1]; }
    const score = post / (pre + 1e-4);
    if (score > bestScore) { bestScore = score; best = f * win; }
  }
  return best;
}

const demoCache = new Map();

/** Raw (unprocessed) source audio for the blueprint: uploaded song or built-in demo. */
export function getRingSourceAudio(bp, sampleRate = SAMPLE_RATE) {
  if (bp.customAudio && bp.customAudio.left) return bp.customAudio;
  const key = `${bp.demoId}-${bp.totalDuration}-${sampleRate}`;
  if (demoCache.has(key)) return demoCache.get(key);
  const demo = generateDemoSongRaw(bp, sampleRate);
  if (demoCache.size > 6) demoCache.clear();
  demoCache.set(key, demo);
  return demo;
}

function generateDemoSongRaw(bp, sampleRate) {
  const dur = bp.totalDuration + 0.5;
  const total = Math.ceil(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const tp = Math.PI * 2;
  const melody = bp.melody || RING_MELODIES[0];
  const notes = melody.notes;
  const bassNotes = melody.bass;
  const stepSec = 0.25;
  const nSteps = Math.ceil(dur / stepSec);
  for (let s = 0; s < nSteps; s++) {
    const i0 = Math.floor(s * stepSec * sampleRate);
    const hz = midiToHz(notes[s % notes.length]);
    const len = Math.floor(0.7 * sampleRate);
    const pan = s % 2 === 0 ? -0.2 : 0.2;
    const pl = Math.cos(((pan + 1) * Math.PI) / 4);
    const pr = Math.sin(((pan + 1) * Math.PI) / 4);
    for (let i = 0; i < len && i0 + i < total; i++) {
      const lt = i / sampleRate;
      const env = Math.min(1, lt / 0.006) * Math.exp(-lt * 3.4);
      const v = (Math.sin(tp * hz * lt) * 0.55 + Math.sin(tp * hz * 2 * lt) * 0.26 * Math.exp(-lt * 5) + Math.sin(tp * hz * 3 * lt) * 0.13 * Math.exp(-lt * 7.5) + Math.sin(tp * hz * 4 * lt) * 0.07 * Math.exp(-lt * 10)) * env * 0.32;
      left[i0 + i] += v * pl;
      right[i0 + i] += v * pr;
    }
    if (s % 2 === 0) {
      for (let i = 0; i < 0.22 * sampleRate && i0 + i < total; i++) {
        const lt = i / sampleRate;
        const kick = Math.sin(tp * (52 + 95 * Math.exp(-lt * 26)) * lt) * Math.exp(-lt * 14) * 0.3;
        left[i0 + i] += kick;
        right[i0 + i] += kick;
      }
    }
    if (s % 8 === 0) {
      const bHz = midiToHz(bassNotes[Math.floor(s / 8) % bassNotes.length]);
      for (let i = 0; i < 1.9 * sampleRate && i0 + i < total; i++) {
        const lt = i / sampleRate;
        const b = (Math.sin(tp * bHz * lt) * 0.72 + Math.sin(tp * bHz * 2 * lt) * 0.28) * Math.min(1, lt / 0.02) * Math.exp(-lt * 1.4) * 0.26;
        left[i0 + i] += b;
        right[i0 + i] += b;
      }
    }
    if (s % 2 === 1) {
      let seed = (s * 7919 + 17) >>> 0;
      for (let i = 0; i < 0.06 * sampleRate && i0 + i < total; i++) {
        seed = (seed * 1664525 + 1013904223) >>> 0;
        const nz = ((seed / 4294967296) * 2 - 1) * Math.exp(-(i / sampleRate) * 48) * 0.09;
        left[i0 + i] += nz;
        right[i0 + i] += nz;
      }
    }
  }
  return { left, right, sampleRate };
}

/**
 * Builds the "Sound-UP" envelope [0..1] at 240 Hz from the REAL streak events.
 * Opens fast when rings break (and more as the streak grows), releases after.
 */
export function buildUpEnvelope(bp, ctrlHz = 240) {
  const n = Math.ceil(bp.totalDuration * ctrlHz) + 2;
  const target = new Float32Array(n);
  const hold = Math.ceil(0.07 * ctrlHz);
  for (const ev of bp.sim?.events || []) {
    if (ev.type !== 'break' || ev.intensity <= 0) continue;
    const lvl = ev.intensity * (0.6 + 0.4 * Math.min(1, ev.streak / 18));
    const i0 = Math.floor(ev.t * ctrlHz);
    for (let i = i0; i < i0 + hold && i < n; i++) if (lvl > target[i]) target[i] = lvl;
  }
  const env = new Float32Array(n);
  const aA = 1 - Math.exp(-1 / (ctrlHz * 0.03));
  const aR = 1 - Math.exp(-1 / (ctrlHz * bp.upRelease));
  let e = 0;
  for (let i = 0; i < n; i++) {
    const tg = target[i];
    e += (tg - e) * (tg > e ? aA : aR);
    env[i] = e;
  }
  return env;
}

export function synthesizeRingEscapeTrack(bp, sampleRate = SAMPLE_RATE) {
  const src = getRingSourceAudio(bp, sampleRate);
  return mixRingEscapeAudio(src.left, src.right || src.left, src.sampleRate || sampleRate, bp);
}

function mixRingEscapeAudio(rawL, rawR, sr, bp) {
  const total = Math.ceil(bp.totalDuration * sr);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const ctrlHz = 240;
  const env = buildUpEnvelope(bp, ctrlHz);

  // 2-pole Butterworth low-pass = the muffled "inside the rings" sound
  const w0 = (2 * Math.PI * bp.muffleHz) / sr;
  const cw = Math.cos(w0);
  const al = Math.sin(w0) / (2 * 0.72);
  const a0 = 1 + al;
  const b0 = (1 - cw) / 2 / a0;
  const b1 = (1 - cw) / a0;
  const b2 = b0;
  const a1 = (-2 * cw) / a0;
  const a2 = (1 - al) / a0;
  let lx1 = 0, lx2 = 0, ly1 = 0, ly2 = 0, rx1 = 0, rx2 = 0, ry1 = 0, ry2 = 0;

  const start = Math.floor(bp.songStart * sr);
  const D = bp.dropTime;
  const dipStart = D - bp.preDropSilence;
  const mV = bp.muffledVol / 100;
  const uV = bp.upVol / 100;
  const dipLevel = 0.03;
  const dipFade = 0.06;
  const inFade = 0.015;

  for (let i = 0; i < total; i++) {
    const si = start + i;
    const xL = si < rawL.length ? rawL[si] : 0;
    const xR = si < rawR.length ? rawR[si] : 0;
    const yL = b0 * xL + b1 * lx1 + b2 * lx2 - a1 * ly1 - a2 * ly2;
    lx2 = lx1; lx1 = xL; ly2 = ly1; ly1 = yL;
    const yR = b0 * xR + b1 * rx1 + b2 * rx2 - a1 * ry1 - a2 * ry2;
    rx2 = rx1; rx1 = xR; ry2 = ry1; ry1 = yR;

    const t = i / sr;
    if (t >= D) {
      const g = t - D < inFade ? (t - D) / inFade : 1;
      left[i] = xL * g;
      right[i] = xR * g;
      continue;
    }
    const f = t * ctrlHz;
    const c0 = Math.min(env.length - 1, Math.floor(f));
    const e = env[c0] + ((env[Math.min(env.length - 1, c0 + 1)] - env[c0]) * (f - c0));
    let oL = yL * mV * (1 - e) + xL * uV * e;
    let oR = yR * mV * (1 - e) + xR * uV * e;
    if (t >= dipStart) {
      const p = Math.min(1, (t - dipStart) / dipFade);
      const g = 1 + (dipLevel - 1) * p;
      oL *= g;
      oR *= g;
    }
    left[i] = oL;
    right[i] = oR;
  }

  const tp = Math.PI * 2;
  // Optional soft bounce ticks
  if (bp.tickVol > 0) {
    const g = (bp.tickVol / 100) * 0.25;
    for (const ev of bp.sim?.events || []) {
      if (ev.type !== 'bounce' || ev.t >= dipStart) continue;
      const i0 = Math.floor(ev.t * sr);
      for (let i = 0; i < 0.05 * sr && i0 + i < total; i++) {
        const lt = i / sr;
        const v = Math.sin(tp * 1250 * lt) * Math.exp(-lt * 60) * g;
        left[i0 + i] += v;
        right[i0 + i] += v;
      }
    }
  }
  // Optional impact at the drop (whoosh-hit + sub boom)
  if (bp.dropImpact) {
    const i0 = Math.floor(D * sr);
    let seed = 99173;
    let lp = 0;
    for (let i = 0; i < 0.6 * sr && i0 + i < total; i++) {
      const lt = i / sr;
      seed = (seed * 1664525 + 1013904223) >>> 0;
      const nz = (seed / 4294967296) * 2 - 1;
      lp += (nz - lp) * 0.35;
      const hit = (nz - lp) * Math.exp(-lt * 9) * 0.22 + Math.sin(tp * (48 + 70 * Math.exp(-lt * 18)) * lt) * Math.exp(-lt * 6) * 0.35;
      left[i0 + i] += hit;
      right[i0 + i] += hit;
    }
  }

  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * 0.98);
    right[i] = Math.tanh(right[i] * 0.98);
  }
  return { left, right, sampleRate: sr };
}

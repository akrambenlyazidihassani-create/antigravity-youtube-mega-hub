import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { FIGHTER_ROSTER, MELODY_PRESETS } from './originalIdeasMode.js';

export const BATCH3_MODES = [
  {
    id: 'pendulum_sculptor',
    label: '🌀 11. Harmonic Pendulum Song Sculptor',
    defaultTitle: 'Every Song Draws a Sacred Mandala',
    hook: 'Watch the harmonic arms carve pure geometry...',
  },
  {
    id: 'laser_chamber',
    label: '🔦 12. Optical Mirror-Laser Chamber',
    defaultTitle: '1 Laser Beam Bounces 120 Times',
    hook: 'Every reflection plays the next harmonic note...',
  },
  {
    id: 'audio_canyon',
    label: '🌊 13. 3D Audio Canyon Flyover',
    defaultTitle: 'Flying Inside a Mathematical Song',
    hook: 'Bass kicks sculpt 3D neon peaks in real time',
  },
  {
    id: 'cellular_synth',
    label: '🧬 14. Living Name Cellular Synth',
    defaultTitle: 'Your Name Evolves Into a Techno Beat',
    hook: 'Conway’s Game of Life drives live music',
  },
  {
    id: 'leaderboard_race',
    label: '📊 15. Cinematic Overtake Leaderboard',
    defaultTitle: 'Who Takes #1 Before The Final Drop?',
    hook: 'Wait for the insane final overtake...',
  },
];

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeRng(seed = 777) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function softClip(x) {
  return Math.tanh(x * 0.92);
}

// ============================================================================
// 11. HARMONIC PENDULUM SONG SCULPTOR (Linked Rotating Mechanical Arms)
// ============================================================================
function simulatePendulumSculptor(durationSec, opts) {
  const armCount = clamp(Number(opts.armCount) || 4, 3, 6);
  const ratioPreset = opts.pendulumRatio || 'sacred';
  const melodyKey = opts.melody || 'interstellar';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.interstellar;
  const inkMode = opts.inkMode || 'gold';

  const ratioTable = {
    sacred: [1, -3, 5, -7, 9, -11],
    rose: [1, 4, -6, 9, -12, 15],
    fibonacci: [1, -2, 3, -5, 8, -13],
    star: [2, -5, 7, -10, 13, -17],
  };
  const freqs = (ratioTable[ratioPreset] || ratioTable.sacred).slice(0, armCount);
  const rawLens = [0.42, 0.28, 0.17, 0.11, 0.075, 0.055].slice(0, armCount);
  const sumL = rawLens.reduce((a, b) => a + b, 0);
  const arms = freqs.map((f, i) => ({
    freq: f,
    len: (rawLens[i] / sumL) * 0.86,
    phase0: i * 0.45,
  }));

  // Pre-compute high-resolution luminous mandala path
  const totalPts = 1800;
  const path = new Array(totalPts);
  for (let i = 0; i < totalPts; i++) {
    const u = i / (totalPts - 1);
    const theta = u * TAU * 3.0;
    let x = 0;
    let y = 0;
    for (const a of arms) {
      x += Math.cos(theta * a.freq + a.phase0) * a.len;
      y += Math.sin(theta * a.freq + a.phase0) * a.len;
    }
    path[i] = { x, y, u };
  }

  const events = [];
  const step = 0.25;
  let k = 0;
  for (let t = 0.2; t < durationSec - 0.15; t += step) {
    events.push({
      t,
      freq: melody.notes[k % melody.notes.length],
      timbre: melody.timbre,
      pan: Math.sin(k * 0.5) * 0.7,
      kick: k % 4 === 0,
    });
    k++;
  }

  return { arms, path, inkMode, ratioPreset, events };
}

// ============================================================================
// 12. OPTICAL MIRROR-LASER CHAMBER (Exact Ray-Polygon Reflections)
// ============================================================================
function simulateLaserChamber(durationSec, opts) {
  const maxBounces = clamp(Number(opts.maxBounces) || 96, 30, 180);
  const chamberShape = opts.chamberShape || 'octagon';
  const beamMode = opts.beamMode || 'prism';
  const melodyKey = opts.melody || 'canon';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.canon;
  const seed = Number(opts.seed) || 42;

  const sides = chamberShape === 'hexagon' ? 6 : chamberShape === 'circle' ? 36 : chamberShape === 'pentagon' ? 5 : 8;
  const verts = [];
  for (let k = 0; k < sides; k++) {
    const a = (k / sides) * TAU - Math.PI / 2;
    verts.push({ x: Math.cos(a) * 0.84, y: Math.sin(a) * 0.84 });
  }

  // Deterministic ray tracing with exact segment intersection
  let rx = 0;
  let ry = 0.12;
  const startAng = 0.41 + ((seed % 37) * 0.017);
  let dx = Math.cos(startAng);
  let dy = Math.sin(startAng);

  const points = [{ x: rx, y: ry, t: 0, hue: 190 }];
  const events = [];

  for (let b = 0; b < maxBounces; b++) {
    let bestT = 1e9;
    let bestNx = 0;
    let bestNy = 0;
    let hitX = rx;
    let hitY = ry;

    for (let k = 0; k < sides; k++) {
      const p1 = verts[k];
      const p2 = verts[(k + 1) % sides];
      const ex = p2.x - p1.x;
      const ey = p2.y - p1.y;
      const denom = dx * ey - dy * ex;
      if (Math.abs(denom) < 1e-9) continue;
      const qx = p1.x - rx;
      const qy = p1.y - ry;
      const tRay = (qx * ey - qy * ex) / denom;
      const uEdge = (qx * dy - qy * dx) / denom;
      if (tRay > 0.002 && uEdge >= -0.001 && uEdge <= 1.001 && tRay < bestT) {
        bestT = tRay;
        hitX = rx + dx * tRay;
        hitY = ry + dy * tRay;
        const elen = Math.hypot(ex, ey);
        bestNx = -ey / elen;
        bestNy = ex / elen;
      }
    }

    if (bestT > 1e8) break;
    const dot = dx * bestNx + dy * bestNy;
    dx -= 2 * dot * bestNx;
    dy -= 2 * dot * bestNy;
    const dlen = Math.hypot(dx, dy) || 1;
    dx /= dlen;
    dy /= dlen;
    rx = hitX + dx * 0.002;
    ry = hitY + dy * 0.002;

    // Slight acceleration curve so ending feels thrilling
    const u = (b + 1) / maxBounces;
    const tHit = Math.pow(u, 0.85) * (durationSec * 0.92);
    const hue = beamMode === 'prism' ? (185 + b * 11) % 360 : 350;
    points.push({ x: hitX, y: hitY, t: tHit, hue });
    events.push({
      t: tHit,
      freq: melody.notes[b % melody.notes.length] * (b > maxBounces * 0.7 ? 1.5 : 1),
      pan: clamp(hitX, -0.8, 0.8),
      timbre: melody.timbre,
      kick: b % 6 === 0,
    });
  }

  return { verts, points, beamMode, chamberShape, events };
}

// ============================================================================
// 13. 3D AUDIO CANYON FLYOVER (Perspective 3D Terrain Driven by Beat + Melody)
// ============================================================================
function simulateAudioCanyon(durationSec, opts) {
  const melodyKey = opts.melody || 'phonk';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.phonk;
  const terrainHeight = clamp(Number(opts.terrainHeight) || 1.1, 0.6, 1.8);
  const cameraMode = opts.cameraMode || 'jet';

  const events = [];
  const step = 0.25;
  let k = 0;
  for (let t = 0.15; t < durationSec - 0.15; t += step) {
    events.push({
      t,
      freq: melody.notes[k % melody.notes.length],
      timbre: melody.timbre,
      kick: k % 2 === 0,
      bassDrop: k % 16 === 0,
    });
    k++;
  }

  return { melodyKey, terrainHeight, cameraMode, events };
}

// ============================================================================
// 14. LIVING NAME / LOGO CELLULAR SYNTH (Real Conway's Game of Life Music)
// ============================================================================
const PIXEL_FONT_3X5 = {
  A: ['010', '101', '111', '101', '101'],
  B: ['110', '101', '110', '101', '110'],
  C: ['011', '100', '100', '100', '011'],
  D: ['110', '101', '101', '101', '110'],
  E: ['111', '100', '110', '100', '111'],
  F: ['111', '100', '110', '100', '100'],
  G: ['011', '100', '101', '101', '011'],
  H: ['101', '101', '111', '101', '101'],
  I: ['111', '010', '010', '010', '111'],
  J: ['001', '001', '001', '101', '010'],
  K: ['101', '101', '110', '101', '101'],
  L: ['100', '100', '100', '100', '111'],
  M: ['101', '111', '111', '101', '101'],
  N: ['110', '101', '101', '101', '101'],
  O: ['010', '101', '101', '101', '010'],
  P: ['110', '101', '110', '100', '100'],
  Q: ['010', '101', '101', '011', '001'],
  R: ['110', '101', '110', '101', '101'],
  S: ['011', '100', '010', '001', '110'],
  T: ['111', '010', '010', '010', '010'],
  U: ['101', '101', '101', '101', '111'],
  V: ['101', '101', '101', '101', '010'],
  W: ['101', '101', '111', '111', '101'],
  X: ['101', '101', '010', '101', '101'],
  Y: ['101', '101', '010', '010', '010'],
  Z: ['111', '001', '010', '100', '111'],
};

function simulateCellularSynth(durationSec, opts) {
  const seedWord = (opts.seedWord || 'MOROCCO').toUpperCase().replace(/[^A-Z]/g, '').slice(0, 8) || 'MATH';
  const ruleSet = opts.ruleSet || 'life';
  const melodyKey = opts.melody || 'arabic';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.arabic;

  const cols = 36;
  const rows = 36;
  let grid = new Uint8Array(cols * rows);

  // Stamp word right in center of grid
  const wordW = seedWord.length * 4 - 1;
  const ox = Math.max(1, Math.floor((cols - wordW) * 0.5));
  const oy = Math.floor((rows - 5) * 0.5);
  for (let c = 0; c < seedWord.length; c++) {
    const glyph = PIXEL_FONT_3X5[seedWord[c]] || PIXEL_FONT_3X5.M;
    for (let gy = 0; gy < 5; gy++) {
      for (let gx = 0; gx < 3; gx++) {
        if (glyph[gy][gx] === '1') {
          const px = ox + c * 4 + gx;
          const py = oy + gy;
          if (px >= 0 && px < cols && py >= 0 && py < rows) {
            grid[py * cols + px] = 1;
          }
        }
      }
    }
  }

  const genRate = 4; // 4 generations per second (16th/8th groove)
  const totalGens = Math.max(8, Math.ceil(durationSec * genRate));
  const generations = [];
  const events = [];

  for (let g = 0; g < totalGens; g++) {
    generations.push(new Uint8Array(grid));
    let alive = 0;
    let centroidX = 0;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        if (grid[y * cols + x]) {
          alive++;
          centroidX += x;
        }
      }
    }
    const t = g / genRate;
    const note = melody.notes[(alive + g) % melody.notes.length];
    const pan = alive > 0 ? clamp(((centroidX / alive) / cols) * 2 - 1, -0.8, 0.8) : 0;
    events.push({
      t,
      alive,
      freq: note,
      pan,
      timbre: melody.timbre,
      kick: g % 2 === 0,
    });

    // Step cellular automaton
    const next = new Uint8Array(cols * rows);
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        let n = 0;
        for (let dy = -1; dy <= 1; dy++) {
          for (let dx = -1; dx <= 1; dx++) {
            if (dx === 0 && dy === 0) continue;
            const nx = (x + dx + cols) % cols;
            const ny = (y + dy + rows) % rows;
            n += grid[ny * cols + nx];
          }
        }
        const cur = grid[y * cols + x];
        if (ruleSet === 'highlife') {
          next[y * cols + x] = cur ? (n === 2 || n === 3 ? 1 : 0) : (n === 3 || n === 6 ? 1 : 0);
        } else if (ruleSet === 'seeds') {
          next[y * cols + x] = !cur && n === 2 ? 1 : 0;
        } else {
          next[y * cols + x] = cur ? (n === 2 || n === 3 ? 1 : 0) : (n === 3 ? 1 : 0);
        }
      }
    }
    // Keep colony alive if it dies out completely
    let nextAlive = 0;
    for (let i = 0; i < next.length; i++) nextAlive += next[i];
    if (nextAlive < 6) {
      next[Math.floor(rows / 2) * cols + Math.floor(cols / 2)] = 1;
      next[Math.floor(rows / 2) * cols + Math.floor(cols / 2) + 1] = 1;
      next[(Math.floor(rows / 2) + 1) * cols + Math.floor(cols / 2)] = 1;
      next[(Math.floor(rows / 2) - 1) * cols + Math.floor(cols / 2) - 1] = 1;
    }
    grid = next;
  }

  return { cols, rows, generations, genRate, seedWord, ruleSet, events };
}

// ============================================================================
// 15. CINEMATIC OVERTAKE LEADERBOARD RACE (Animated Bar Race + Tension Audio)
// ============================================================================
function simulateLeaderboardRace(durationSec, opts) {
  const dataset = opts.raceDataset || 'football';
  const rng = makeRng((Number(opts.seed) || 99) + dataset.length * 37);

  const items = FIGHTER_ROSTER.slice(0, 7).map((f, idx) => ({
    ...f,
    base: 25 + idx * 8 + rng() * 20,
    growth: 28 + rng() * 55,
    surgeAt: 0.35 + rng() * 0.5,
    surgeAmt: 35 + rng() * 75,
  }));

  const steps = 60;
  const timeline = [];
  const overtakes = [];
  let prevLeader = '';

  for (let s = 0; s <= steps; s++) {
    const u = s / steps;
    const year = Math.round(2010 + u * 16);
    const vals = items.map((it) => {
      const surge = u > it.surgeAt ? Math.pow((u - it.surgeAt) / (1 - it.surgeAt + 0.01), 1.35) * it.surgeAmt : 0;
      const val = it.base + u * it.growth + surge;
      return { id: it.id, name: it.name, flag: it.flag, color: it.color, val: Math.round(val) };
    });
    vals.sort((a, b) => b.val - a.val);
    if (prevLeader && vals[0].id !== prevLeader) {
      overtakes.push({ t: u * durationSec, leader: vals[0].name, color: vals[0].color });
    }
    prevLeader = vals[0].id;
    timeline.push({ u, year, vals });
  }

  return { dataset, timeline, overtakes };
}

export function simulateBatch3Idea(ideaId, durationSec, config) {
  if (ideaId === 'pendulum_sculptor') return simulatePendulumSculptor(durationSec, config);
  if (ideaId === 'laser_chamber') return simulateLaserChamber(durationSec, config);
  if (ideaId === 'audio_canyon') return simulateAudioCanyon(durationSec, config);
  if (ideaId === 'cellular_synth') return simulateCellularSynth(durationSec, config);
  return simulateLeaderboardRace(durationSec, config);
}

// ============================================================================
// BATCH 3 STUDIO AUDIO ENGINE
// ============================================================================
function mixWarmSynth(left, right, tSec, durSec, freq, timbre, gain, pan, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const gL = gain * (0.72 - pan * 0.28);
  const gR = gain * (0.72 + pan * 0.28);
  let p1 = 0;
  let p2 = 0;
  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    p1 += (TAU * freq) / sr;
    p2 += (TAU * freq * 1.0035) / sr;
    const attack = Math.min(1, lt / 0.005);
    const decay = timbre === 'cowbell' ? 10 : 4.8;
    const env = attack * Math.exp(-lt * decay);
    left[i] += (Math.sin(p1) * 0.62 + Math.sin(p1 * 2) * 0.25 + Math.sin(p1 * 0.5) * 0.13) * env * gL;
    right[i] += (Math.sin(p2) * 0.62 + Math.sin(p2 * 2) * 0.25 + Math.sin(p2 * 0.5) * 0.13) * env * gR;
  }
}

function mixKick(left, right, tSec, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.floor(0.28 * sr);
  const end = Math.min(left.length, start + len);
  let p = 0;
  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    const f = 43 + 128 * Math.exp(-lt * 25);
    p += (TAU * f) / sr;
    const v = (Math.sin(p) * Math.exp(-lt * 10) + Math.exp(-lt * 145) * 0.28) * gain;
    left[i] += v;
    right[i] += v;
  }
}

function mixPad(left, right, tSec, durSec, freqs, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const ph = freqs.map(() => 0);
  for (let i = start; i < end; i++) {
    const u = (i - start) / len;
    const env = Math.min(1, u * 5) * Math.pow(1 - u, 1.1);
    let l = 0;
    let r = 0;
    for (let k = 0; k < freqs.length; k++) {
      ph[k] += (TAU * freqs[k]) / sr;
      const v = Math.sin(ph[k]) * 0.68 + Math.sin(ph[k] * 2) * 0.2;
      if (k % 2 === 0) l += v;
      else r += v;
    }
    const n = 1 / Math.max(1, freqs.length * 0.65);
    left[i] += (l * 0.72 + r * 0.28) * n * env * gain;
    right[i] += (r * 0.72 + l * 0.28) * n * env * gain;
  }
}

export function synthesizeBatch3Track(blueprint, sampleRate = SAMPLE_RATE) {
  const dur = Math.max(6, Number(blueprint?.duration) || 16);
  const total = Math.floor(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const id = blueprint?.ideaId;
  const data = blueprint?.data || {};

  if (id === 'pendulum_sculptor') {
    mixPad(left, right, 0, dur, [110, 164.81, 220, 329.63], 0.22, sampleRate);
    for (const ev of data.events || []) {
      mixWarmSynth(left, right, ev.t, 0.55, ev.freq, ev.timbre || 'harp', 0.26, ev.pan || 0, sampleRate);
      if (ev.kick) mixKick(left, right, ev.t, 0.34, sampleRate);
    }
  } else if (id === 'laser_chamber') {
    for (const ev of data.events || []) {
      mixWarmSynth(left, right, ev.t, 0.28, ev.freq, ev.timbre || 'harp', 0.24, ev.pan || 0, sampleRate);
      if (ev.kick) mixKick(left, right, ev.t, 0.36, sampleRate);
    }
  } else if (id === 'audio_canyon') {
    mixPad(left, right, 0, dur, [73.42, 110, 146.83, 220], 0.25, sampleRate);
    for (const ev of data.events || []) {
      mixWarmSynth(left, right, ev.t, 0.36, ev.freq, ev.timbre || 'cowbell', 0.32, 0, sampleRate);
      if (ev.kick) mixKick(left, right, ev.t, ev.bassDrop ? 0.85 : 0.48, sampleRate);
    }
  } else if (id === 'cellular_synth') {
    for (const ev of data.events || []) {
      mixWarmSynth(left, right, ev.t, 0.32, ev.freq, ev.timbre || 'oud', 0.3, ev.pan || 0, sampleRate);
      if (ev.kick) mixKick(left, right, ev.t, 0.44, sampleRate);
    }
  } else {
    // leaderboard_race
    for (let t = 0.25; t < dur - 0.25; t += 0.375) {
      const u = t / dur;
      mixKick(left, right, t, 0.36 + u * 0.25, sampleRate);
      mixWarmSynth(left, right, t, 0.26, 220 * Math.pow(2, (Math.floor(u * 12) * 2) / 12), 'piano', 0.24, 0, sampleRate);
    }
    for (const ov of data.overtakes || []) {
      mixKick(left, right, ov.t, 0.82, sampleRate);
      mixPad(left, right, ov.t, 1.2, [261.63, 329.63, 392, 523.25], 0.4, sampleRate);
    }
  }

  // Stereo shimmer tail
  const dSamp = Math.floor(0.13 * sampleRate);
  for (let i = dSamp; i < total; i++) {
    left[i] += right[i - dSamp] * 0.15;
    right[i] += left[i - dSamp] * 0.15;
  }

  let peak = 1e-5;
  for (let i = 0; i < total; i++) {
    if (!Number.isFinite(left[i])) left[i] = 0;
    if (!Number.isFinite(right[i])) right[i] = 0;
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const gain = Math.min(2.2, 0.9 / peak);
  for (let i = 0; i < total; i++) {
    left[i] = softClip(left[i] * gain);
    right[i] = softClip(right[i] * gain);
  }
  return { left, right, sampleRate };
}

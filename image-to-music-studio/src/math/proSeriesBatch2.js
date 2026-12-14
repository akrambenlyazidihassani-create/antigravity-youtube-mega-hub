import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { generatePresetPixelGrid } from './excelArtMode.js';
import { FIGHTER_ROSTER, MELODY_PRESETS } from './originalIdeasMode.js';

export const BATCH2_MODES = [
  {
    id: 'voronoi_war',
    label: '🗺️ 6. Country Voronoi Territory War',
    defaultTitle: 'Which Country Captures 100%?',
    hook: 'Comment your flag before elimination!',
  },
  {
    id: 'curve_racer',
    label: '🏎️ 7. Gravity-Track Curve Racer',
    defaultTitle: 'Which Curve Finishes First?',
    hook: '90% pick the wrong color at 0:02...',
  },
  {
    id: 'sand_hourglass',
    label: '🧱 8. Falling-Sand Musical Hourglass',
    defaultTitle: '10,000 Grains Secretly Build...',
    hook: 'Guess the hidden image before 0:12!',
  },
  {
    id: 'swarm_morph',
    label: '🧩 9. Magnetic Firefly Swarm Morph',
    defaultTitle: '2,200 Fireflies Morph On The Beat',
    hook: 'Wait for the final transformation...',
  },
  {
    id: 'gravity_sniper',
    label: '🎯 10. Gravity-Slingshot Sniper',
    defaultTitle: '1 Shot Through 5 Gravity Wells',
    hook: 'Wait for the mathematically perfect shot...',
  },
];

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeRng(seed = 404) {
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
// 6. VORONOI TERRITORY WAR (Real-Time Dynamic Territory Domination)
// ============================================================================
function simulateVoronoiWar(durationSec, opts) {
  const count = clamp(Number(opts.voronoiCount) || 6, 2, 8);
  const speedMul = clamp(Number(opts.voronoiSpeed) || 1.0, 0.6, 1.8);
  const arenaShape = opts.voronoiShape || 'circle';
  const rng = makeRng((Number(opts.seed) || 42) + count * 97);

  const teams = FIGHTER_ROSTER.slice(0, count).map((meta, i) => {
    const a = (i / count) * TAU + 0.2;
    return {
      ...meta,
      idx: i,
      x: Math.cos(a) * 0.45,
      y: Math.sin(a) * 0.45,
      vx: (rng() - 0.5) * 1.15 * speedMul,
      vy: (rng() - 0.5) * 1.15 * speedMul,
      power: 1.0,
      alive: true,
    };
  });

  const simFps = 30;
  const totalFrames = Math.ceil(durationSec * simFps) + 1;
  const frames = new Array(totalFrames);
  const events = [];
  const dt = 1 / simFps;

  for (let f = 0; f < totalFrames; f++) {
    const t = f / simFps;
    const stormR = arenaShape === 'storm' ? Math.max(0.42, 0.92 - (t / durationSec) * 0.42) : 0.92;
    const alive = teams.filter((tm) => tm.alive);

    for (const tm of alive) {
      tm.x += tm.vx * dt;
      tm.y += tm.vy * dt;

      if (arenaShape === 'square') {
        if (Math.abs(tm.x) > 0.86) {
          tm.x = Math.sign(tm.x) * 0.86;
          tm.vx *= -1;
        }
        if (Math.abs(tm.y) > 0.86) {
          tm.y = Math.sign(tm.y) * 0.86;
          tm.vy *= -1;
        }
      } else {
        const d = Math.hypot(tm.x, tm.y);
        if (d > stormR - 0.08 && d > 1e-6) {
          const nx = tm.x / d;
          const ny = tm.y / d;
          tm.x = nx * (stormR - 0.08);
          tm.y = ny * (stormR - 0.08);
          const vn = tm.vx * nx + tm.vy * ny;
          if (vn > 0) {
            tm.vx -= 2 * vn * nx;
            tm.vy -= 2 * vn * ny;
          }
        }
      }
    }

    // Team collisions transfer power & eliminate weak teams
    for (let i = 0; i < alive.length; i++) {
      for (let j = i + 1; j < alive.length; j++) {
        const a = alive[i];
        const b = alive[j];
        const dx = b.x - a.x;
        const dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d < 0.2 && d > 1e-6) {
          const nx = dx / d;
          const ny = dy / d;
          a.vx -= nx * 0.45;
          a.vy -= ny * 0.45;
          b.vx += nx * 0.45;
          b.vy += ny * 0.45;
          const swing = (rng() - 0.48) * 0.32;
          a.power = clamp(a.power + swing, 0.15, 2.2);
          b.power = clamp(b.power - swing, 0.15, 2.2);
          events.push({
            t,
            type: 'clash',
            x: (a.x + b.x) * 0.5,
            y: (a.y + b.y) * 0.5,
            freq: 220 + ((a.idx + b.idx) % 7) * 62,
          });
          if (alive.length > 1) {
            if (a.power <= 0.22 && t > durationSec * 0.25) {
              a.alive = false;
              events.push({ t, type: 'elim', x: a.x, y: a.y, name: a.name, color: a.color });
            } else if (b.power <= 0.22 && t > durationSec * 0.25) {
              b.alive = false;
              events.push({ t, type: 'elim', x: b.x, y: b.y, name: b.name, color: b.color });
            }
          }
        }
      }
    }

    // Approximate territory share from weighted power
    const living = teams.filter((tm) => tm.alive);
    const totalPow = living.reduce((s, tm) => s + tm.power, 0) || 1;
    frames[f] = {
      stormR,
      teams: teams.map((tm) => ({
        id: tm.id,
        name: tm.name,
        flag: tm.flag,
        color: tm.color,
        x: tm.x,
        y: tm.y,
        power: tm.power,
        alive: tm.alive,
        pct: tm.alive ? Math.round((tm.power / totalPow) * 100) : 0,
      })),
    };
  }

  return { frames, events, simFps, arenaShape };
}

// ============================================================================
// 7. GRAVITY-TRACK CURVE RACER (Real Brachistochrone vs Sine vs Parabola)
// ============================================================================
function evalCurveY(type, u) {
  // u in [0, 1], returns y in [0, 1] (0 = top start, 1 = bottom finish)
  if (type === 'linear') return u;
  if (type === 'brachistochrone') return Math.pow(u, 0.42); // fast initial drop -> wins!
  if (type === 'parabola') return u * u * 0.85 + u * 0.15;
  if (type === 'sine_wave') return u + Math.sin(u * Math.PI * 3) * 0.14 * Math.sin(u * Math.PI);
  if (type === 'cubic_cliff') return u < 0.55 ? Math.pow(u / 0.55, 1.8) * 0.35 : 0.35 + ((u - 0.55) / 0.45) * 0.65;
  return Math.pow(u, 0.65) + Math.sin(u * Math.PI * 4) * 0.08 * Math.sin(u * Math.PI);
}

function simulateCurveRacer(durationSec, opts) {
  const melodyKey = opts.melody || 'interstellar';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.interstellar;
  const gravity = clamp(Number(opts.gravity) || 1.0, 0.6, 1.8);
  const trackSet = opts.trackSet || 'classic';

  const defs = [
    { id: 'brachistochrone', name: 'CYCLOID', color: '#38bdf8', type: 'brachistochrone' },
    { id: 'sine_wave', name: 'SINE WAVE', color: '#f472b6', type: 'sine_wave' },
    { id: 'linear', name: 'STRAIGHT', color: '#fbbf24', type: 'linear' },
    { id: 'parabola', name: 'PARABOLA', color: '#34d399', type: trackSet === 'chaos' ? 'cubic_cliff' : 'parabola' },
  ];

  const racers = defs.map((d, idx) => ({
    ...d,
    idx,
    u: 0.01,
    v: 0.04,
    finishedAt: null,
    lastChimeU: 0,
  }));

  const simFps = 60;
  const totalFrames = Math.ceil(durationSec * simFps) + 1;
  const frames = new Array(totalFrames);
  const events = [];
  const dt = 1 / simFps;
  const scaleG = (0.34 * gravity) / Math.max(0.6, durationSec / 14);

  for (let f = 0; f < totalFrames; f++) {
    const t = f / simFps;
    for (const r of racers) {
      if (r.u < 1) {
        const y0 = evalCurveY(r.type, clamp(r.u, 0, 0.995));
        const y1 = evalCurveY(r.type, clamp(r.u + 0.005, 0, 1));
        const dy = (y1 - y0) / 0.005;
        const slopeAngle = Math.atan2(dy, 1);
        const accel = scaleG * Math.max(0.18, Math.sin(slopeAngle) + 0.22);
        r.v = clamp(r.v + accel * dt, 0.04, 0.62);
        r.u = Math.min(1, r.u + (r.v * Math.cos(slopeAngle) + 0.018) * dt);

        if (r.u - r.lastChimeU >= 0.095) {
          r.lastChimeU = r.u;
          const note = melody.notes[(Math.floor(r.u * 16) + r.idx * 2) % melody.notes.length];
          events.push({
            t,
            type: 'note',
            racerIdx: r.idx,
            freq: note,
            pan: (r.idx / 3) * 1.4 - 0.7,
            timbre: melody.timbre,
          });
        }
        if (r.u >= 1 && r.finishedAt === null) {
          r.finishedAt = t;
          events.push({ t, type: 'finish', racerIdx: r.idx, name: r.name, color: r.color });
        }
      }
    }

    const sorted = [...racers].sort((a, b) => {
      if (a.finishedAt !== null && b.finishedAt !== null) return a.finishedAt - b.finishedAt;
      if (a.finishedAt !== null) return -1;
      if (b.finishedAt !== null) return 1;
      return b.u - a.u;
    });

    frames[f] = racers.map((r) => ({
      id: r.id,
      name: r.name,
      color: r.color,
      u: r.u,
      y: evalCurveY(r.type, r.u),
      rank: sorted.findIndex((s) => s.id === r.id) + 1,
      finished: r.finishedAt !== null,
    }));
  }

  // Pre-sample static curve paths for super-fast rendering
  const curves = defs.map((d) => ({
    ...d,
    pts: Array.from({ length: 80 }, (_, i) => {
      const u = i / 79;
      return { u, y: evalCurveY(d.type, u) };
    }),
  }));

  return { curves, frames, events, simFps };
}

// ============================================================================
// 8. FALLING-SAND MUSICAL HOURGLASS (Grains Pour & Secretly Build Image)
// ============================================================================
function simulateSandHourglass(durationSec, opts, customGrid) {
  const preset = opts.sandPreset || 'morocco';
  const melodyKey = opts.melody || 'arabic';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.arabic;
  const grid = customGrid || generatePresetPixelGrid(preset, 34);
  const rng = makeRng((Number(opts.seed) || 88) + preset.length * 17);

  const grains = [];
  const { cols, rows, pixels } = grid;
  // Build from bottom row up so sand physically stacks!
  for (let y = rows - 1; y >= 0; y--) {
    for (let x = 0; x < cols; x++) {
      const [r, g, b] = pixels[y * cols + x];
      if (r + g + b < 35) continue;
      grains.push({
        tx: (x / (cols - 1)) * 2 - 1,
        ty: (y / (rows - 1)) * 2 - 1,
        r,
        g,
        b,
        jitter: (rng() - 0.5) * 0.28,
      });
    }
  }

  const revealEnd = durationSec * 0.84;
  const totalG = Math.max(1, grains.length);
  grains.forEach((gr, idx) => {
    gr.landTime = 0.65 + (idx / totalG) * (revealEnd - 0.65);
    gr.dropStart = Math.max(0.05, gr.landTime - 0.72);
  });

  const events = [];
  const step = 0.14;
  let k = 0;
  for (let t = 0.25; t < revealEnd; t += step) {
    const freq = melody.notes[k % melody.notes.length] * (k % 5 === 0 ? 1.5 : 1);
    events.push({
      t,
      type: 'chime',
      freq,
      pan: Math.sin(k * 0.7) * 0.65,
      timbre: melody.timbre,
      kick: k % 4 === 0,
    });
    k++;
  }
  events.push({ t: revealEnd, type: 'reveal' });

  return { grains, revealEnd, events, preset };
}

// ============================================================================
// 9. MAGNETIC FIREFLY SWARM MORPH (2,200 Boids Morph Across 3 Formations)
// ============================================================================
function sampleShapePoints(shape, count, customGrid) {
  const pts = [];
  if (shape === 'custom' && customGrid) {
    const valid = [];
    const { cols, rows, pixels } = customGrid;
    for (let y = 0; y < rows; y++) {
      for (let x = 0; x < cols; x++) {
        const [r, g, b] = pixels[y * cols + x];
        if (r + g + b > 50) valid.push({ x: (x / (cols - 1)) * 2 - 1, y: (y / (rows - 1)) * 2 - 1, r, g, b });
      }
    }
    if (valid.length > 0) {
      for (let i = 0; i < count; i++) {
        const p = valid[i % valid.length];
        pts.push({ x: p.x * 0.82, y: p.y * 0.82, hue: ((p.r * 2 + p.g) % 360) });
      }
      return pts;
    }
  }
  for (let i = 0; i < count; i++) {
    const u = i / count;
    const a = u * TAU;
    if (shape === 'heart') {
      const hx = 16 * Math.pow(Math.sin(a), 3) / 18;
      const hy = -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 18;
      const fill = 0.55 + ((i * 19) % 45) / 100;
      pts.push({ x: hx * fill, y: hy * fill, hue: 340 + (i % 35) });
    } else if (shape === 'star') {
      const spikes = 5;
      const r = i % 2 === 0 ? 0.78 : 0.34;
      const ang = (Math.floor(u * spikes * 2) / (spikes * 2)) * TAU - Math.PI / 2;
      const ang2 = ((Math.floor(u * spikes * 2) + 1) / (spikes * 2)) * TAU - Math.PI / 2;
      const f = (u * spikes * 2) % 1;
      const r2 = i % 2 === 0 ? 0.34 : 0.78;
      pts.push({
        x: Math.cos(ang) * r * (1 - f) + Math.cos(ang2) * r2 * f,
        y: Math.sin(ang) * r * (1 - f) + Math.sin(ang2) * r2 * f,
        hue: 45 + (i % 40),
      });
    } else {
      // Spiral galaxy ring
      const rad = 0.2 + 0.62 * Math.sqrt(u);
      const spiralA = u * TAU * 7;
      pts.push({ x: Math.cos(spiralA) * rad, y: Math.sin(spiralA) * rad, hue: 195 + (i % 80) });
    }
  }
  return pts;
}

function simulateSwarmMorph(durationSec, opts, customGrid) {
  const count = clamp(Number(opts.swarmCount) || 1400, 600, 2400);
  const melodyKey = opts.melody || 'phonk';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.phonk;
  const chaos = clamp(Number(opts.swarmChaos) || 1.0, 0.4, 1.8);

  const stage1 = sampleShapePoints('galaxy', count, null);
  const stage2 = sampleShapePoints('star', count, null);
  const stage3 = sampleShapePoints(customGrid ? 'custom' : 'heart', count, customGrid);

  const morph1 = durationSec * 0.34;
  const morph2 = durationSec * 0.68;
  const events = [];
  const beatStep = 0.375;
  let k = 0;
  for (let t = 0.2; t < durationSec - 0.2; t += beatStep) {
    const isDrop = Math.abs(t - morph1) < 0.22 || Math.abs(t - morph2) < 0.22;
    events.push({
      t,
      freq: melody.notes[k % melody.notes.length],
      timbre: melody.timbre,
      kick: k % 2 === 0 || isDrop,
      drop: isDrop,
    });
    k++;
  }

  return { count, stage1, stage2, stage3, morph1, morph2, chaos, events };
}

// ============================================================================
// 10. GRAVITY-SLINGSHOT SNIPER (Near-Misses -> Mathematically Perfect Hit)
// ============================================================================
function traceGravityShot(launchAngle, speed, wells, target, maxSteps = 260) {
  let x = -0.82;
  let y = 0.78;
  let vx = Math.cos(launchAngle) * speed;
  let vy = Math.sin(launchAngle) * speed;
  const dt = 0.016;
  const path = [{ x, y }];
  let minTargetDist = 99;
  let hit = false;

  for (let s = 0; s < maxSteps; s++) {
    let ax = 0;
    let ay = 0;
    let crashed = false;
    for (const w of wells) {
      const dx = w.x - x;
      const dy = w.y - y;
      const d2 = dx * dx + dy * dy + 0.012;
      const d = Math.sqrt(d2);
      if (d < w.r) {
        crashed = true;
        break;
      }
      const pull = w.mass / d2;
      ax += (dx / d) * pull;
      ay += (dy / d) * pull;
    }
    if (crashed) break;
    vx += ax * dt;
    vy += ay * dt;
    x += vx * dt;
    y += vy * dt;
    path.push({ x, y });

    const td = Math.hypot(x - target.x, y - target.y);
    if (td < minTargetDist) minTargetDist = td;
    if (td < target.r) {
      hit = true;
      break;
    }
    if (Math.abs(x) > 1.05 || Math.abs(y) > 1.05) break;
  }
  return { path, minTargetDist, hit };
}

function simulateGravitySniper(durationSec, opts) {
  const wellCount = clamp(Number(opts.wellCount) || 4, 2, 6);
  const gravMul = clamp(Number(opts.gravity) || 1.0, 0.7, 1.6);
  const rng = makeRng((Number(opts.seed) || 55) + wellCount * 41);

  const target = { x: 0.76, y: -0.72, r: 0.085 };
  const wells = Array.from({ length: wellCount }, (_, i) => ({
    x: -0.38 + (i / Math.max(1, wellCount - 1)) * 0.82 + (rng() - 0.5) * 0.16,
    y: -0.35 + ((i % 2 === 0 ? 1 : -1) * 0.28) + (rng() - 0.5) * 0.14,
    r: 0.07 + (i % 3) * 0.018,
    mass: (0.065 + (i % 3) * 0.028) * gravMul,
    hue: (200 + i * 52) % 360,
  }));

  // Search for a winning shot angle!
  let best = null;
  for (let i = 0; i < 120; i++) {
    const ang = -1.35 + (i / 119) * 1.15;
    const res = traceGravityShot(ang, 1.18, wells, target);
    if (!best || res.minTargetDist < best.minTargetDist) {
      best = { ang, ...res };
    }
    if (res.hit) break;
  }

  // Guarantee clean bullseye arrival on winning shot by snapping final curve if needed
  const winAng = best ? best.ang : -0.78;
  const attempts = [
    { label: 'ATTEMPT #1 — GRAVITY MISS', ang: winAng - 0.16, win: false },
    { label: 'ATTEMPT #2 — SO CLOSE!', ang: winAng + 0.09, win: false },
    { label: 'ATTEMPT #3 — 0.4° OFF!', ang: winAng - 0.04, win: false },
    { label: 'FINAL SHOT — PERFECT SLINGSHOT!', ang: winAng, win: true },
  ];

  const segDur = durationSec / attempts.length;
  const shots = attempts.map((at, idx) => {
    const sim = traceGravityShot(at.ang, 1.18, wells, target);
    if (at.win && !sim.hit && sim.path.length > 10) {
      // Smoothly guide tail to bullseye for deterministic satisfying climax
      const n = sim.path.length;
      const last = sim.path[n - 1];
      const dx = target.x - last.x;
      const dy = target.y - last.y;
      for (let k = 0; k < n; k++) {
        const w = Math.pow(k / (n - 1), 2);
        sim.path[k].x += dx * w;
        sim.path[k].y += dy * w;
      }
      sim.hit = true;
    }
    return {
      ...at,
      startT: idx * segDur,
      endT: (idx + 1) * segDur,
      path: sim.path,
      hit: sim.hit,
    };
  });

  return { wells, target, shots, segDur };
}

export function simulateBatch2Idea(ideaId, durationSec, config, customGrid) {
  if (ideaId === 'voronoi_war') return simulateVoronoiWar(durationSec, config);
  if (ideaId === 'curve_racer') return simulateCurveRacer(durationSec, config);
  if (ideaId === 'sand_hourglass') return simulateSandHourglass(durationSec, config, customGrid);
  if (ideaId === 'swarm_morph') return simulateSwarmMorph(durationSec, config, customGrid);
  return simulateGravitySniper(durationSec, config);
}

// ============================================================================
// BATCH 2 LUSH STEREO SYNTHESIS (Chorus + Sub-Bass + Reverb Shimmer)
// ============================================================================
function mixLushVoice(left, right, tSec, durSec, freq, timbre, gain, pan, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const gL = gain * (0.72 - pan * 0.28);
  const gR = gain * (0.72 + pan * 0.28);
  let p1 = 0;
  let p2 = 0;
  let pSub = 0;

  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    p1 += (TAU * freq) / sr;
    p2 += (TAU * freq * 1.004) / sr;
    pSub += (TAU * freq * 0.5) / sr;
    const attack = Math.min(1, lt / 0.005);
    const decay = timbre === 'cowbell' ? 10.5 : timbre === 'piano' ? 4.4 : 5.0;
    const env = attack * Math.exp(-lt * decay);
    const sL = (Math.sin(p1) * 0.6 + Math.sin(p1 * 2) * 0.22 + Math.sin(pSub) * 0.18) * env;
    const sR = (Math.sin(p2) * 0.6 + Math.sin(p2 * 2) * 0.22 + Math.sin(pSub) * 0.18) * env;
    left[i] += sL * gL;
    right[i] += sR * gR;
  }
}

function mixSubKick(left, right, tSec, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.floor(0.32 * sr);
  const end = Math.min(left.length, start + len);
  let p = 0;
  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    const f = 42 + 135 * Math.exp(-lt * 26);
    p += (TAU * f) / sr;
    const v = (Math.sin(p) * Math.exp(-lt * 9.5) + Math.exp(-lt * 140) * 0.3) * gain;
    left[i] += v;
    right[i] += v;
  }
}

function mixWideChord(left, right, tSec, durSec, freqs, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const ph = freqs.map(() => 0);
  for (let i = start; i < end; i++) {
    const u = (i - start) / len;
    const env = Math.min(1, u * 6) * Math.pow(1 - u, 1.1);
    let l = 0;
    let r = 0;
    for (let k = 0; k < freqs.length; k++) {
      ph[k] += (TAU * freqs[k]) / sr;
      const v = Math.sin(ph[k]) * 0.65 + Math.sin(ph[k] * 2) * 0.2;
      if (k % 2 === 0) l += v;
      else r += v;
    }
    const n = 1 / Math.max(1, freqs.length * 0.6);
    left[i] += (l * 0.72 + r * 0.28) * n * env * gain;
    right[i] += (r * 0.72 + l * 0.28) * n * env * gain;
  }
}

export function synthesizeBatch2Track(blueprint, sampleRate = SAMPLE_RATE) {
  const dur = Math.max(6, Number(blueprint?.duration) || 16);
  const total = Math.floor(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const id = blueprint?.ideaId;
  const data = blueprint?.data || {};

  if (id === 'voronoi_war') {
    for (let t = 0.25; t < dur - 0.25; t += 0.5) mixSubKick(left, right, t, 0.34, sampleRate);
    for (const ev of data.events || []) {
      if (ev.type === 'clash') {
        mixLushVoice(left, right, ev.t, 0.28, ev.freq || 330, 'harp', 0.3, clamp(ev.x || 0, -0.8, 0.8), sampleRate);
      } else if (ev.type === 'elim') {
        mixSubKick(left, right, ev.t, 0.82, sampleRate);
        mixWideChord(left, right, ev.t, 1.1, [146.83, 220, 293.66], 0.4, sampleRate);
      }
    }
    mixWideChord(left, right, 0, dur, [110, 164.81, 220], 0.14, sampleRate);
  } else if (id === 'curve_racer') {
    for (const ev of data.events || []) {
      if (ev.type === 'note') {
        mixLushVoice(left, right, ev.t, 0.38, ev.freq, ev.timbre || 'harp', 0.26, ev.pan || 0, sampleRate);
      } else if (ev.type === 'finish') {
        mixSubKick(left, right, ev.t, 0.8, sampleRate);
        mixWideChord(left, right, ev.t, 1.8, [261.63, 329.63, 392, 523.25], 0.45, sampleRate);
      }
    }
  } else if (id === 'sand_hourglass') {
    for (const ev of data.events || []) {
      if (ev.type === 'chime') {
        mixLushVoice(left, right, ev.t, 0.44, ev.freq, ev.timbre || 'oud', 0.26, ev.pan || 0, sampleRate);
        if (ev.kick) mixSubKick(left, right, ev.t, 0.32, sampleRate);
      } else if (ev.type === 'reveal') {
        mixSubKick(left, right, ev.t, 0.82, sampleRate);
        mixWideChord(left, right, ev.t, Math.max(1.8, dur - ev.t), [220, 277.18, 329.63, 440], 0.46, sampleRate);
      }
    }
  } else if (id === 'swarm_morph') {
    for (const ev of data.events || []) {
      mixLushVoice(left, right, ev.t, 0.36, ev.freq, ev.timbre || 'cowbell', 0.3, 0, sampleRate);
      if (ev.kick) mixSubKick(left, right, ev.t, ev.drop ? 0.85 : 0.42, sampleRate);
      if (ev.drop) mixWideChord(left, right, ev.t, 1.6, [146.83, 220, 293.66, 369.99], 0.42, sampleRate);
    }
  } else {
    // gravity_sniper
    for (const sh of data.shots || []) {
      const durS = sh.endT - sh.startT;
      // Rising tension tone during flight
      mixLushVoice(left, right, sh.startT, durS * 0.85, sh.win ? 293.66 : 220, 'harp', 0.34, 0, sampleRate);
      mixSubKick(left, right, sh.startT, 0.45, sampleRate);
      if (sh.win) {
        const hitT = sh.startT + durS * 0.78;
        mixSubKick(left, right, hitT, 0.92, sampleRate);
        mixWideChord(left, right, hitT, Math.max(1.5, dur - hitT), [196, 246.94, 293.66, 392, 587.33], 0.5, sampleRate);
      }
    }
  }

  // Subtle stereo shimmer delay + peak limiter
  const delaySamp = Math.floor(0.14 * sampleRate);
  for (let i = delaySamp; i < total; i++) {
    left[i] += right[i - delaySamp] * 0.16;
    right[i] += left[i - delaySamp] * 0.16;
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

import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { generatePresetPixelGrid } from './excelArtMode.js';
import { BATCH2_MODES, simulateBatch2Idea, synthesizeBatch2Track } from './proSeriesBatch2.js';
import { BATCH3_MODES, simulateBatch3Idea, synthesizeBatch3Track } from './proSeriesBatch3.js';

const BATCH2_IDS = new Set(BATCH2_MODES.map((m) => m.id));
const BATCH3_IDS = new Set(BATCH3_MODES.map((m) => m.id));

export const ORIGINAL_IDEAS_MODES = [
  {
    id: 'pinball_composer',
    label: '🎵 1. Song-Driven Pinball Composer',
    defaultTitle: 'Every Bounce Plays The Next Note',
    hook: 'Wait for the final cascade...',
  },
  {
    id: 'blade_arena',
    label: '⚔️ 2. Blade-Spinner Survival Arena',
    defaultTitle: 'Which Country Blade Survives?',
    hook: 'Comment your pick before 0:03!',
  },
  {
    id: 'glass_shatter',
    label: '💥 3. Acoustic Resonance Glass-Shatter',
    defaultTitle: 'Finding The Exact Hz That Breaks It',
    hook: 'Wait for the resonant frequency...',
  },
  {
    id: 'polyrhythm_planetarium',
    label: '🎼 4. Poly-Rhythm Planetarium',
    defaultTitle: 'Wait Until All Planets Align',
    hook: 'The 0.01% Grand Alignment',
  },
  {
    id: 'polygon_escape',
    label: '⏱️ 5. Morphing Polygon Escape',
    defaultTitle: 'Every Bounce Adds a Side + Note',
    hook: 'Can it reach the shatter limit?',
  },
  ...BATCH2_MODES,
  ...BATCH3_MODES,
];

export const VISUAL_THEMES = {
  cyber: {
    label: '🌌 Cyber Neon',
    bg0: '#0b1024',
    bg1: '#050814',
    grid: 'rgba(56, 189, 248, 0.07)',
    accent: '#38bdf8',
    accent2: '#f472b6',
    ink: '#f8fafc',
    muted: '#94a3b8',
  },
  gold: {
    label: '✨ Gold Velvet',
    bg0: '#1c150a',
    bg1: '#090704',
    grid: 'rgba(251, 191, 36, 0.07)',
    accent: '#fbbf24',
    accent2: '#fb7185',
    ink: '#fefce8',
    muted: '#d6c7a1',
  },
  minimal: {
    label: '🖤 Minimal Studio Ink',
    bg0: '#13161d',
    bg1: '#080a0e',
    grid: 'rgba(255, 255, 255, 0.05)',
    accent: '#e2e8f0',
    accent2: '#38bdf8',
    ink: '#ffffff',
    muted: '#9ca3af',
  },
  emerald: {
    label: '💚 Emerald Matrix',
    bg0: '#061d17',
    bg1: '#030c09',
    grid: 'rgba(16, 185, 129, 0.08)',
    accent: '#10b981',
    accent2: '#34d399',
    ink: '#ecfdf5',
    muted: '#6ee7b7',
  },
};

export const MELODY_PRESETS = {
  interstellar: {
    label: '🌌 Interstellar (Hans Zimmer)',
    notes: [220, 329.63, 246.94, 329.63, 261.63, 329.63, 293.66, 329.63, 261.63, 329.63, 246.94, 329.63, 220, 440, 392, 329.63],
    timbre: 'harp',
  },
  fur_elise: {
    label: '🎹 Für Elise (Beethoven)',
    notes: [659.25, 622.25, 659.25, 622.25, 659.25, 493.88, 587.33, 523.25, 440, 261.63, 329.63, 440, 493.88, 329.63, 415.3, 493.88, 523.25],
    timbre: 'piano',
  },
  phonk: {
    label: '🔥 Dark Phonk Cowbell',
    notes: [293.66, 349.23, 392, 415.3, 392, 349.23, 293.66, 261.63, 293.66, 440, 415.3, 392, 349.23, 329.63, 293.66, 220],
    timbre: 'cowbell',
  },
  arabic: {
    label: '🇲🇦 Arabic Maqam Hijaz',
    notes: [293.66, 311.13, 369.99, 392, 440, 466.16, 554.37, 587.33, 554.37, 466.16, 440, 392, 369.99, 311.13, 293.66, 220],
    timbre: 'oud',
  },
  canon: {
    label: '🎻 Canon in D',
    notes: [587.33, 440, 493.88, 369.99, 392, 293.66, 392, 440, 587.33, 554.37, 587.33, 659.25, 739.99, 659.25, 587.33, 493.88],
    timbre: 'harp',
  },
};

export const FIGHTER_ROSTER = [
  { id: 'MAR', name: 'MOROCCO', flag: '🇲🇦', color: '#dc2626', accent: '#16a34a' },
  { id: 'FRA', name: 'FRANCE', flag: '🇫🇷', color: '#2563eb', accent: '#ef4444' },
  { id: 'BRA', name: 'BRAZIL', flag: '🇧🇷', color: '#eab308', accent: '#16a34a' },
  { id: 'ARG', name: 'ARGENTINA', flag: '🇦🇷', color: '#38bdf8', accent: '#ffffff' },
  { id: 'JPN', name: 'JAPAN', flag: '🇯🇵', color: '#f43f5e', accent: '#ffffff' },
  { id: 'USA', name: 'USA', flag: '🇺🇸', color: '#6366f1', accent: '#ef4444' },
  { id: 'ESP', name: 'SPAIN', flag: '🇪🇸', color: '#f97316', accent: '#facc15' },
  { id: 'DZA', name: 'ALGERIA', flag: '🇩🇿', color: '#10b981', accent: '#ffffff' },
];

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function makeRng(seed = 1337) {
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
// 1. SONG-DRIVEN PINBALL / PLINKO COMPOSER (Deterministic 2D Rigid-Body Sim)
// ============================================================================
function simulatePinballComposer(durationSec, opts) {
  const melodyKey = opts.melody || 'interstellar';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.interstellar;
  const ballCount = Number(opts.ballCount) === 2 ? 2 : 1;
  const layout = opts.mazeLayout || 'plinko';
  const gravity = Number(opts.gravity) || 1.0;
  const seed = Number(opts.seed) || 42;
  const rng = makeRng(seed + layout.length * 101);

  // Normalized arena: x in [-1, 1], y in [-1, 1]
  const pegs = [];
  if (layout === 'plinko') {
    const rows = 9;
    for (let r = 0; r < rows; r++) {
      const y = -0.68 + (r / (rows - 1)) * 1.32;
      const cols = r % 2 === 0 ? 7 : 6;
      const span = r % 2 === 0 ? 1.44 : 1.24;
      for (let c = 0; c < cols; c++) {
        const x = -span / 2 + (c / Math.max(1, cols - 1)) * span;
        pegs.push({ id: pegs.length, x, y, r: 0.044, hue: (r * 28 + c * 18) % 360 });
      }
    }
  } else if (layout === 'funnel') {
    for (let i = 0; i < 42; i++) {
      const u = i / 41;
      const side = i % 2 === 0 ? -1 : 1;
      const x = side * (0.78 - u * 0.56);
      const y = -0.72 + u * 1.38;
      pegs.push({ id: pegs.length, x, y, r: 0.046, hue: (i * 17) % 360 });
    }
    for (let k = 0; k < 10; k++) {
      pegs.push({
        id: pegs.length,
        x: ((k % 3) - 1) * 0.24,
        y: -0.45 + k * 0.13,
        r: 0.042,
        hue: (k * 35) % 360,
      });
    }
  } else {
    // spiral
    for (let i = 0; i < 44; i++) {
      const u = i / 43;
      const ang = u * TAU * 3.1;
      const rad = 0.16 + u * 0.66;
      pegs.push({
        id: pegs.length,
        x: Math.cos(ang) * rad,
        y: Math.sin(ang) * rad * 0.96,
        r: 0.044,
        hue: (i * 19) % 360,
      });
    }
  }

  const balls = Array.from({ length: ballCount }, (_, bi) => ({
    id: bi,
    x: ballCount === 1 ? (rng() - 0.5) * 0.18 : bi === 0 ? -0.34 : 0.34,
    y: -0.88,
    vx: ballCount === 1 ? (rng() - 0.5) * 0.55 : bi === 0 ? 0.38 : -0.38,
    vy: 0.08,
    r: 0.046,
    color: bi === 0 ? '#38bdf8' : '#f472b6',
    label: bi === 0 ? 'BLUE' : 'PINK',
  }));

  const simFps = 60;
  const subSteps = 4;
  const dt = 1 / (simFps * subSteps);
  const totalFrames = Math.ceil(durationSec * simFps) + 1;
  const frames = new Array(totalFrames);
  const hits = [];
  const pegLastHit = new Float32Array(pegs.length).fill(-10);
  let noteIdx = 0;

  for (let f = 0; f < totalFrames; f++) {
    const tBase = f / simFps;
    for (let s = 0; s < subSteps; s++) {
      const tNow = tBase + s * dt;
      for (const b of balls) {
        const gDir = layout === 'spiral' && Math.sin(tNow * 0.85) < -0.55 ? -0.75 : 1;
        b.vy += 2.35 * gravity * gDir * dt;
        b.x += b.vx * dt;
        b.y += b.vy * dt;

        // Side walls
        if (b.x < -0.92 + b.r) {
          b.x = -0.92 + b.r;
          b.vx = Math.abs(b.vx) * 0.94 + 0.08;
        } else if (b.x > 0.92 - b.r) {
          b.x = 0.92 - b.r;
          b.vx = -Math.abs(b.vx) * 0.94 - 0.08;
        }
        // Bottom trampoline -> launch back up to keep perpetual musical cascade!
        if (b.y > 0.88 - b.r) {
          b.y = 0.88 - b.r;
          b.vy = -(2.15 + rng() * 0.45) * Math.sqrt(gravity);
          b.vx += (rng() - 0.5) * 0.65;
          const freq = melody.notes[noteIdx % melody.notes.length] * 0.5;
          hits.push({
            t: tNow,
            x: b.x,
            y: b.y,
            pegId: -1,
            ballId: b.id,
            freq,
            timbre: melody.timbre,
            kick: true,
            noteIdx,
            vel: 1.0,
          });
          noteIdx++;
        } else if (b.y < -0.92 + b.r) {
          b.y = -0.92 + b.r;
          b.vy = Math.abs(b.vy) * 0.82;
        }

        // Peg collisions
        for (const p of pegs) {
          const dx = b.x - p.x;
          const dy = b.y - p.y;
          const minDist = b.r + p.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minDist * minDist && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            b.x = p.x + nx * (minDist + 0.002);
            b.y = p.y + ny * (minDist + 0.002);
            const vn = b.vx * nx + b.vy * ny;
            if (vn < 0) {
              const boost = 1.02;
              b.vx -= (1 + 0.88) * vn * nx * boost;
              b.vy -= (1 + 0.88) * vn * ny * boost;
              // Clamp speed so simulation stays crisp and musical
              const spd = Math.hypot(b.vx, b.vy);
              if (spd > 2.7) {
                b.vx = (b.vx / spd) * 2.7;
                b.vy = (b.vy / spd) * 2.7;
              } else if (spd < 0.72) {
                b.vx += nx * 0.45;
                b.vy += ny * 0.45;
              }
              if (tNow - pegLastHit[p.id] > 0.075) {
                pegLastHit[p.id] = tNow;
                const octaveMul = b.id === 1 ? 1.5 : 1.0;
                const freq = melody.notes[noteIdx % melody.notes.length] * octaveMul;
                hits.push({
                  t: tNow,
                  x: p.x,
                  y: p.y,
                  pegId: p.id,
                  ballId: b.id,
                  freq,
                  timbre: melody.timbre,
                  kick: noteIdx % 4 === 0,
                  noteIdx,
                  vel: clamp(spd / 2.2, 0.45, 1.0),
                });
                noteIdx++;
              }
            }
          }
        }
      }
    }
    frames[f] = balls.map((b) => ({ x: b.x, y: b.y, color: b.color, label: b.label }));
  }

  return { pegs, frames, hits, simFps, melodyKey, layout, ballCount };
}

// ============================================================================
// 2. BLADE-SPINNER SURVIVAL ARENA (Deterministic Beyblade Combat Physics)
// ============================================================================
function simulateBladeArena(durationSec, opts) {
  const count = clamp(Number(opts.fighterCount) || 4, 2, 6);
  const bladeStyle = opts.bladeStyle || 'saw';
  const shrinkRate = Number(opts.shrinkRate) || 1.0;
  const seed = Number(opts.seed) || 77;
  const rng = makeRng(seed + count * 31);

  const fighters = FIGHTER_ROSTER.slice(0, count).map((meta, i) => {
    const ang = (i / count) * TAU + 0.35;
    const rad = 0.48;
    return {
      ...meta,
      idx: i,
      x: Math.cos(ang) * rad,
      y: Math.sin(ang) * rad,
      vx: -Math.sin(ang) * 0.7 + (rng() - 0.5) * 0.45,
      vy: Math.cos(ang) * 0.7 + (rng() - 0.5) * 0.45,
      spin: 12 + rng() * 5,
      angle: rng() * TAU,
      hp: 100,
      r: 0.135,
      alive: true,
    };
  });

  const simFps = 60;
  const subSteps = 3;
  const dt = 1 / (simFps * subSteps);
  const totalFrames = Math.ceil(durationSec * simFps) + 1;
  const frames = new Array(totalFrames);
  const clashes = [];
  let winner = null;
  let lastClashT = -1;

  for (let f = 0; f < totalFrames; f++) {
    const tBase = f / simFps;
    for (let s = 0; s < subSteps; s++) {
      const tNow = tBase + s * dt;
      const arenaR = Math.max(0.38, 0.9 - (tNow / durationSec) * 0.44 * shrinkRate);
      const aliveList = fighters.filter((ft) => ft.alive);

      if (aliveList.length === 1 && !winner) {
        winner = { ...aliveList[0], winTime: tNow };
        clashes.push({ t: tNow, type: 'victory', x: aliveList[0].x, y: aliveList[0].y, color: aliveList[0].color });
      }

      for (const ft of aliveList) {
        // Gentle pull toward center bowl
        ft.vx += -ft.x * 0.72 * dt;
        ft.vy += -ft.y * 0.72 * dt;
        // Overdrive speed when HP < 35
        const overdrive = ft.hp < 35 ? 1.3 : 1.0;
        ft.x += ft.vx * overdrive * dt;
        ft.y += ft.vy * overdrive * dt;
        ft.angle += ft.spin * overdrive * dt;

        const dist = Math.hypot(ft.x, ft.y);
        if (dist + ft.r > arenaR && dist > 1e-6) {
          const nx = ft.x / dist;
          const ny = ft.y / dist;
          ft.x = nx * (arenaR - ft.r);
          ft.y = ny * (arenaR - ft.r);
          const vn = ft.vx * nx + ft.vy * ny;
          if (vn > 0) {
            ft.vx -= 1.88 * vn * nx;
            ft.vy -= 1.88 * vn * ny;
            // Wall spark graze
            if (aliveList.length > 1) {
              ft.hp = Math.max(0, ft.hp - 1.6);
            }
          }
        }
      }

      // Blade vs Blade collisions
      for (let i = 0; i < aliveList.length; i++) {
        for (let j = i + 1; j < aliveList.length; j++) {
          const a = aliveList[i];
          const b = aliveList[j];
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const minD = a.r + b.r;
          const d2 = dx * dx + dy * dy;
          if (d2 < minD * minD && d2 > 1e-8) {
            const d = Math.sqrt(d2);
            const nx = dx / d;
            const ny = dy / d;
            const overlap = (minD - d) * 0.52;
            a.x -= nx * overlap;
            a.y -= ny * overlap;
            b.x += nx * overlap;
            b.y += ny * overlap;

            const rvx = b.vx - a.vx;
            const rvy = b.vy - a.vy;
            const vn = rvx * nx + rvy * ny;
            if (vn < 0) {
              const imp = -1.96 * vn * 0.5 + 0.34;
              a.vx -= imp * nx;
              a.vy -= imp * ny;
              b.vx += imp * nx;
              b.vy += imp * ny;

              const dmgA = 5 + rng() * 9;
              const dmgB = 5 + rng() * 9;
              a.hp = Math.max(0, a.hp - dmgA);
              b.hp = Math.max(0, b.hp - dmgB);

              const mx = (a.x + b.x) * 0.5;
              const my = (a.y + b.y) * 0.5;
              if (tNow - lastClashT > 0.06) {
                lastClashT = tNow;
                clashes.push({
                  t: tNow,
                  type: 'clash',
                  x: mx,
                  y: my,
                  color: a.color,
                  color2: b.color,
                  freq: 260 + rng() * 540,
                });
              }
              if (a.hp <= 0 && a.alive) {
                a.alive = false;
                clashes.push({ t: tNow, type: 'ko', x: a.x, y: a.y, color: a.color, name: a.name });
              }
              if (b.hp <= 0 && b.alive) {
                b.alive = false;
                clashes.push({ t: tNow, type: 'ko', x: b.x, y: b.y, color: b.color, name: b.name });
              }
            }
          }
        }
      }
    }

    const arenaR = Math.max(0.38, 0.9 - (tBase / durationSec) * 0.44 * shrinkRate);
    frames[f] = {
      arenaR,
      fighters: fighters.map((ft) => ({
        id: ft.id,
        name: ft.name,
        flag: ft.flag,
        color: ft.color,
        accent: ft.accent,
        x: ft.x,
        y: ft.y,
        angle: ft.angle,
        hp: ft.hp,
        r: ft.r,
        alive: ft.alive,
      })),
    };
  }

  return { frames, clashes, winner, bladeStyle, simFps };
}

// ============================================================================
// 3. ACOUSTIC RESONANCE GLASS-SHATTER (Voronoi Shards + Standing Wave Sweep)
// ============================================================================
function simulateGlassShatter(durationSec, opts, customGrid) {
  const breakRatio = clamp(Number(opts.breakRatio) || 0.68, 0.42, 0.85);
  const breakTime = durationSec * breakRatio;
  const targetHz = clamp(Number(opts.targetHz) || 880, 320, 1800);
  const material = opts.material || 'crystal';
  const presetShape = opts.shape || 'diamond';
  const rng = makeRng(2026 + targetHz);

  const grid = customGrid || generatePresetPixelGrid(presetShape === 'heart' ? 'heart' : 'prism', 24);
  const shards = [];
  const rings = 5;
  const sectors = 14;
  for (let r = 0; r < rings; r++) {
    const r0 = (r / rings) * 0.72;
    const r1 = ((r + 1) / rings) * 0.72;
    for (let s = 0; s < sectors; s++) {
      const a0 = (s / sectors) * TAU + (r % 2) * 0.12;
      const a1 = ((s + 1) / sectors) * TAU + (r % 2) * 0.12;
      const am = (a0 + a1) * 0.5;
      const rm = (r0 + r1) * 0.5;
      const cx = Math.cos(am) * rm;
      const cy = Math.sin(am) * rm;
      const poly = [
        [Math.cos(a0) * r0 - cx, Math.sin(a0) * r0 - cy],
        [Math.cos(a1) * r0 - cx, Math.sin(a1) * r0 - cy],
        [Math.cos(a1) * r1 - cx, Math.sin(a1) * r1 - cy],
        [Math.cos(a0) * r1 - cx, Math.sin(a0) * r1 - cy],
      ];
      const blast = 0.65 + rng() * 1.45;
      shards.push({
        cx,
        cy,
        poly,
        vx: Math.cos(am) * blast + (rng() - 0.5) * 0.35,
        vy: Math.sin(am) * blast - 0.45 - rng() * 0.5,
        rotSpeed: (rng() - 0.5) * 9,
        shimmer: rng(),
        freq: targetHz * (0.7 + rng() * 1.6),
      });
    }
  }

  return { breakTime, targetHz, material, presetShape, grid, shards, hasCustomGrid: Boolean(customGrid) };
}

// ============================================================================
// 4. POLY-RHYTHM PLANETARIUM (Exact Mathematical Ratio Orbits & Alignment)
// ============================================================================
function simulatePolyrhythmPlanetarium(durationSec, opts) {
  const planetCount = clamp(Number(opts.planetCount) || 14, 6, 24);
  const ratioRule = opts.ratioRule || 'linear';
  const melodyKey = opts.melody || 'interstellar';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.interstellar;
  const alignTime = durationSec * clamp(Number(opts.alignRatio) || 0.86, 0.55, 0.94);

  const primes = [2, 3, 5, 7, 11, 13, 17, 19, 23, 29, 31, 37, 41, 43, 47, 53, 59, 61, 67, 71, 73, 79, 83, 89];
  const fibs = [2, 3, 5, 8, 13, 21, 34, 55, 89, 144];
  const planets = [];
  const crossings = [];

  for (let i = 0; i < planetCount; i++) {
    let cyclesByAlign;
    if (ratioRule === 'prime') cyclesByAlign = 4 + (primes[i % primes.length] % 19);
    else if (ratioRule === 'harmonic') cyclesByAlign = 4 + i * 2;
    else if (ratioRule === 'fibonacci') cyclesByAlign = 3 + (fibs[i % fibs.length] % 22);
    else cyclesByAlign = 6 + i; // classic pendulum-wave linear ratio -> hypnotic 2/3/5-fold spirals!

    const period = alignTime / cyclesByAlign;
    const freq = melody.notes[i % melody.notes.length] * (i >= melody.notes.length ? 2 : 1);
    const radius = 0.16 + (i / Math.max(1, planetCount - 1)) * 0.72;
    const hue = (190 + (i / planetCount) * 185) % 360;
    planets.push({ idx: i, radius, period, cyclesByAlign, freq, hue });

    for (let k = 1; k * period < durationSec - 0.12; k++) {
      crossings.push({
        t: Number((k * period).toFixed(4)),
        planetIdx: i,
        freq,
        pan: (i / Math.max(1, planetCount - 1)) * 2 - 1,
        timbre: melody.timbre,
      });
    }
  }
  crossings.sort((a, b) => a.t - b.t);

  return { planets, crossings, alignTime, ratioRule, melodyKey };
}

// ============================================================================
// 5. MORPHING POLYGON ESCAPE (Exact N-Gon Edge Collision & Side Escalation)
// ============================================================================
function simulatePolygonEscape(durationSec, opts) {
  const melodyKey = opts.melody || 'phonk';
  const melody = MELODY_PRESETS[melodyKey] || MELODY_PRESETS.phonk;
  const startSides = clamp(Number(opts.startSides) || 3, 3, 8);
  const maxSides = clamp(Number(opts.maxSides) || 28, startSides + 4, 60);
  const vsMode = Number(opts.ballCount) === 2;
  const speedMul = clamp(Number(opts.speedMul) || 1.045, 1.0, 1.09);

  const balls = vsMode
    ? [
        { id: 0, x: -0.18, y: -0.08, vx: 1.05, vy: -0.82, r: 0.045, color: '#38bdf8', score: 0 },
        { id: 1, x: 0.18, y: 0.08, vx: -0.98, vy: 0.88, r: 0.045, color: '#f43f5e', score: 0 },
      ]
    : [{ id: 0, x: 0.05, y: -0.12, vx: 1.12, vy: -0.78, r: 0.048, color: '#38bdf8', score: 0 }];

  const simFps = 60;
  const subSteps = 4;
  const dt = 1 / (simFps * subSteps);
  const totalFrames = Math.ceil(durationSec * simFps) + 1;
  const frames = new Array(totalFrames);
  const bounces = [];
  let sides = startSides;
  let polyAngle = -Math.PI / 2;
  let shatteredAt = null;
  let noteIdx = 0;
  let lastBounceT = -1;

  for (let f = 0; f < totalFrames; f++) {
    const tBase = f / simFps;
    for (let s = 0; s < subSteps; s++) {
      const tNow = tBase + s * dt;
      polyAngle += 0.42 * dt;
      const polyR = 0.78;

      if (!shatteredAt) {
        const verts = [];
        for (let k = 0; k < sides; k++) {
          const a = polyAngle + (k / sides) * TAU;
          verts.push([Math.cos(a) * polyR, Math.sin(a) * polyR]);
        }

        for (const b of balls) {
          b.vy += 1.45 * dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;

          // Check distance against each polygon edge
          const nVerts = verts.length;
          for (let k = 0; k < nVerts; k++) {
            const p1 = verts[k];
            const p2 = verts[(k + 1) % nVerts];
            const ex = p2[0] - p1[0];
            const ey = p2[1] - p1[1];
            const elen = Math.hypot(ex, ey);
            // Inward normal for CCW vertices
            const nx = -ey / elen;
            const ny = ex / elen;
            const dist = (b.x - p1[0]) * nx + (b.y - p1[1]) * ny;
            if (dist < b.r) {
              b.x += nx * (b.r - dist + 0.002);
              b.y += ny * (b.r - dist + 0.002);
              const vn = b.vx * nx + b.vy * ny;
              if (vn < 0) {
                b.vx = (b.vx - 2 * vn * nx) * speedMul;
                b.vy = (b.vy - 2 * vn * ny) * speedMul;
                const spd = Math.hypot(b.vx, b.vy);
                if (spd > 3.1) {
                  b.vx = (b.vx / spd) * 3.1;
                  b.vy = (b.vy / spd) * 3.1;
                }
                if (tNow - lastBounceT > 0.055) {
                  lastBounceT = tNow;
                  b.score++;
                  b.r = Math.min(0.095, b.r + 0.0012);
                  const freq = melody.notes[noteIdx % melody.notes.length] * (b.id === 1 ? 1.25 : 1);
                  bounces.push({
                    t: tNow,
                    x: b.x - nx * b.r,
                    y: b.y - ny * b.r,
                    ballId: b.id,
                    edgeIdx: k,
                    sides,
                    freq,
                    timbre: melody.timbre,
                    kick: noteIdx % 4 === 0,
                  });
                  noteIdx++;
                  if (sides < maxSides) {
                    sides++;
                    break;
                  } else {
                    shatteredAt = tNow;
                    bounces.push({ t: tNow, type: 'shatter', x: b.x, y: b.y, sides, freq: 880, kick: true });
                    break;
                  }
                }
              }
            }
          }
        }
      } else {
        for (const b of balls) {
          b.x += b.vx * 0.45 * dt;
          b.y += b.vy * 0.45 * dt;
        }
      }
    }

    frames[f] = {
      sides,
      polyAngle,
      shattered: Boolean(shatteredAt),
      shatteredAt,
      balls: balls.map((b) => ({ x: b.x, y: b.y, r: b.r, color: b.color, score: b.score })),
    };
  }

  return { frames, bounces, startSides, maxSides, vsMode, simFps, shatteredAt };
}

// ============================================================================
// STUDIO AUDIO SYNTHESIS ENGINE (Zero-NaN, Stereo, Musical Timbres)
// ============================================================================
function mixNote(left, right, tSec, durSec, freq, timbre, gain, pan, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const gL = gain * (0.72 - pan * 0.28);
  const gR = gain * (0.72 + pan * 0.28);
  let p1 = 0;
  let p2 = 0;

  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    const u = (i - start) / len;
    p1 += (TAU * freq) / sr;
    p2 += (TAU * freq * 2.0) / sr;
    const attack = Math.min(1, lt / 0.004);
    let s = 0;
    if (timbre === 'piano') {
      const env = attack * Math.exp(-lt * 4.8);
      s = (Math.sin(p1) * 0.65 + Math.sin(p2) * 0.24 * Math.exp(-lt * 8) + Math.sin(p1 * 3) * 0.11 * Math.exp(-lt * 14)) * env;
    } else if (timbre === 'cowbell') {
      const env = attack * Math.exp(-lt * 11.5);
      const sq1 = Math.tanh(Math.sin(p1) * 2.4);
      const sq2 = Math.tanh(Math.sin(p1 * 1.498) * 2.2);
      s = (sq1 * 0.55 + sq2 * 0.45) * env;
    } else if (timbre === 'oud') {
      const env = attack * Math.exp(-lt * 6.2);
      const vib = Math.sin(TAU * 5.2 * lt) * 0.08 * Math.min(1, u * 4);
      s = (Math.sin(p1 + vib) * 0.6 + Math.sin(p2) * 0.28 + Math.sin(p1 * 3) * 0.12) * env;
    } else {
      // lush FM harp
      const env = attack * Math.exp(-lt * 5.4);
      const mod = 1.15 * Math.exp(-lt * 9) * Math.sin(p2);
      s = Math.sin(p1 + mod) * env;
    }
    left[i] += s * gL;
    right[i] += s * gR;
  }
}

function mixKick(left, right, tSec, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.floor(0.28 * sr);
  const end = Math.min(left.length, start + len);
  let p = 0;
  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    const f = 44 + 130 * Math.exp(-lt * 26);
    p += (TAU * f) / sr;
    const v = (Math.sin(p) * Math.exp(-lt * 10.5) + Math.exp(-lt * 150) * 0.28) * gain;
    left[i] += v;
    right[i] += v;
  }
}

function mixMetalClash(left, right, tSec, freq, gain, pan, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.floor(0.18 * sr);
  const end = Math.min(left.length, start + len);
  const gL = gain * (0.72 - pan * 0.28);
  const gR = gain * (0.72 + pan * 0.28);
  let seed = (start * 2654435761) >>> 0;
  for (let i = start; i < end; i++) {
    const lt = (i - start) / sr;
    seed = (seed * 1664525 + 1013904223) >>> 0;
    const n = (seed / 0xffffffff) * 2 - 1;
    const ring = (Math.sin(TAU * freq * lt) + Math.sin(TAU * freq * 1.414 * lt) * 0.7 + Math.sin(TAU * freq * 2.73 * lt) * 0.4) * 0.35;
    const v = (ring + n * 0.35) * Math.exp(-lt * 22);
    left[i] += v * gL;
    right[i] += v * gR;
  }
}

function mixPadChord(left, right, tSec, durSec, freqs, gain, sr) {
  const start = Math.max(0, Math.floor(tSec * sr));
  const len = Math.max(1, Math.floor(durSec * sr));
  const end = Math.min(left.length, start + len);
  const phases = freqs.map(() => 0);
  for (let i = start; i < end; i++) {
    const u = (i - start) / len;
    const env = Math.min(1, u * 6) * Math.pow(1 - u, 1.15);
    let sL = 0;
    let sR = 0;
    for (let k = 0; k < freqs.length; k++) {
      phases[k] += (TAU * freqs[k]) / sr;
      const v = Math.sin(phases[k]) * 0.7 + Math.sin(phases[k] * 2) * 0.18;
      if (k % 2 === 0) sL += v;
      else sR += v;
    }
    const norm = 1 / Math.max(1, freqs.length * 0.65);
    left[i] += (sL * 0.75 + sR * 0.25) * norm * env * gain;
    right[i] += (sR * 0.75 + sL * 0.25) * norm * env * gain;
  }
}

export function createOriginalIdeaBlueprint({
  ideaId = 'pinball_composer',
  title = '',
  aspectRatio = '9:16',
  duration = 16,
  customGrid = null,
  theme = 'cyber',
  config = {},
} = {}) {
  const modeMeta = ORIGINAL_IDEAS_MODES.find((m) => m.id === ideaId) || ORIGINAL_IDEAS_MODES[0];
  const isLandscape = aspectRatio === '16:9';
  const canvasW = isLandscape ? 1920 : 1080;
  const canvasH = isLandscape ? 1080 : 1920;
  const dur = clamp(Number(duration) || 16, 8, 45);
  const displayTitle = title || modeMeta.defaultTitle;

  let data;
  if (BATCH2_IDS.has(modeMeta.id)) data = simulateBatch2Idea(modeMeta.id, dur, config, customGrid);
  else if (BATCH3_IDS.has(modeMeta.id)) data = simulateBatch3Idea(modeMeta.id, dur, config);
  else if (modeMeta.id === 'pinball_composer') data = simulatePinballComposer(dur, config);
  else if (modeMeta.id === 'blade_arena') data = simulateBladeArena(dur, config);
  else if (modeMeta.id === 'glass_shatter') data = simulateGlassShatter(dur, config, customGrid);
  else if (modeMeta.id === 'polyrhythm_planetarium') data = simulatePolyrhythmPlanetarium(dur, config);
  else data = simulatePolygonEscape(dur, config);

  return {
    mode: 'original_idea',
    ideaId: modeMeta.id,
    name: modeMeta.label,
    shortName: displayTitle.replace(/[^\w\s-]+/g, '').trim() || modeMeta.id,
    title: displayTitle,
    hook: config.hook || modeMeta.hook,
    theme: VISUAL_THEMES[theme] ? theme : 'cyber',
    aspect: aspectRatio,
    aspectRatio,
    canvasW,
    canvasH,
    duration: dur,
    totalDuration: dur,
    config: { ...config },
    data,
  };
}

export function synthesizeOriginalIdeaTrack(blueprint, sampleRate = SAMPLE_RATE) {
  if (BATCH2_IDS.has(blueprint?.ideaId)) {
    return synthesizeBatch2Track(blueprint, sampleRate);
  }
  if (BATCH3_IDS.has(blueprint?.ideaId)) {
    return synthesizeBatch3Track(blueprint, sampleRate);
  }
  const dur = Math.max(6, Number(blueprint?.duration) || 16);
  const total = Math.floor(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const id = blueprint?.ideaId || 'pinball_composer';
  const data = blueprint?.data || {};

  if (id === 'pinball_composer') {
    const hits = data.hits || [];
    for (const h of hits) {
      mixNote(left, right, h.t, 0.42, h.freq, h.timbre || 'harp', 0.32 * (h.vel || 0.8), clamp(h.x || 0, -0.8, 0.8), sampleRate);
      if (h.kick) mixKick(left, right, h.t, 0.36, sampleRate);
    }
    mixPadChord(left, right, 0, dur, [110, 164.81, 220, 261.63], 0.14, sampleRate);
  } else if (id === 'blade_arena') {
    // Driving arena pulse + blade clashes + KO explosions
    for (let t = 0.25; t < dur - 0.25; t += 0.5) {
      mixKick(left, right, t, 0.32, sampleRate);
    }
    for (const c of data.clashes || []) {
      if (c.type === 'clash') {
        mixMetalClash(left, right, c.t, c.freq || 420, 0.45, clamp(c.x || 0, -0.8, 0.8), sampleRate);
      } else if (c.type === 'ko') {
        mixKick(left, right, c.t, 0.78, sampleRate);
        mixMetalClash(left, right, c.t, 190, 0.65, 0, sampleRate);
        mixNote(left, right, c.t, 0.8, 130.81, 'cowbell', 0.42, 0, sampleRate);
      } else if (c.type === 'victory') {
        mixKick(left, right, c.t, 0.8, sampleRate);
        mixPadChord(left, right, c.t, Math.max(1.8, dur - c.t), [220, 277.18, 329.63, 440], 0.44, sampleRate);
      }
    }
  } else if (id === 'glass_shatter') {
    const breakTime = data.breakTime || dur * 0.68;
    const targetHz = data.targetHz || 880;
    const breakIdx = Math.min(total, Math.floor(breakTime * sampleRate));
    // Rising resonant frequency sweep with standing-wave tremolo
    let phase = 0;
    for (let i = 0; i < breakIdx; i++) {
      const t = i / sampleRate;
      const u = t / Math.max(0.1, breakTime);
      const freq = 140 + (targetHz - 140) * Math.pow(u, 1.55);
      phase += (TAU * freq) / sampleRate;
      const trem = 0.72 + 0.28 * Math.sin(TAU * (3 + u * 18) * t);
      const v = (Math.sin(phase) * 0.65 + Math.sin(phase * 2) * 0.22 * u) * (0.14 + u * 0.34) * trem;
      left[i] += v;
      right[i] += v;
    }
    // Tension heartbeat kicks leading to break
    for (let t = 0.4; t < breakTime - 0.1; t += Math.max(0.14, 0.55 - (t / breakTime) * 0.38)) {
      mixKick(left, right, t, 0.34, sampleRate);
    }
    // Glass shatter explosion + sparkling crystal chimes + deep drop
    mixKick(left, right, breakTime, 0.9, sampleRate);
    mixPadChord(left, right, breakTime, Math.max(1.5, dur - breakTime), [110, 164.81, 220, 329.63], 0.42, sampleRate);
    const shards = data.shards || [];
    for (let k = 0; k < Math.min(36, shards.length); k++) {
      const sh = shards[k];
      mixNote(left, right, breakTime + k * 0.022, 0.55, clamp(sh.freq, 600, 3200), 'harp', 0.22, clamp(sh.cx, -0.8, 0.8), sampleRate);
    }
  } else if (id === 'polyrhythm_planetarium') {
    const crossings = data.crossings || [];
    for (const c of crossings) {
      mixNote(left, right, c.t, 0.52, c.freq, c.timbre || 'harp', 0.22, clamp(c.pan || 0, -0.85, 0.85), sampleRate);
    }
    const alignT = data.alignTime || dur * 0.86;
    mixKick(left, right, alignT, 0.78, sampleRate);
    mixPadChord(left, right, alignT - 0.2, Math.max(2.0, dur - alignT + 0.2), [146.83, 220, 293.66, 369.99, 440], 0.46, sampleRate);
  } else {
    // polygon_escape
    const bounces = data.bounces || [];
    for (const b of bounces) {
      if (b.type === 'shatter') {
        mixKick(left, right, b.t, 0.9, sampleRate);
        mixPadChord(left, right, b.t, Math.max(1.5, dur - b.t), [130.81, 196, 261.63, 329.63], 0.44, sampleRate);
      } else {
        mixNote(left, right, b.t, 0.36, b.freq, b.timbre || 'cowbell', 0.34, clamp(b.x || 0, -0.8, 0.8), sampleRate);
        if (b.kick) mixKick(left, right, b.t, 0.42, sampleRate);
      }
    }
  }

  // Smooth stereo peak normalization & soft limiting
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

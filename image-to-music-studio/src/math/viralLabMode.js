import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { generatePresetPixelGrid } from './excelArtMode.js';

export const VIRAL_LAB_MODES = [
  { id: 'pendulum_wave', label: '🕰️ 1. Pendulum Wave Orchestra', needsImage: false },
  { id: 'marble_piano', label: '🔮 2. Gravity Marble Piano', needsImage: false },
  { id: 'google_calendar', label: '📅 3. Google Calendar Music', needsImage: false },
  { id: 'sorting_music', label: '🌈 4. Musical Sorting (QuickSort)', needsImage: false },
  { id: 'string_art', label: '🧵 5. String Art Loom (1 Thread)', needsImage: true },
  { id: 'flag_territory', label: '🏳️ 6. Country Flag Territory War', needsImage: false },
  { id: 'rubiks_mosaic', label: '🧊 7. Rubik\'s Cube Mosaic', needsImage: true },
  { id: 'windows_icons', label: '💻 8. Windows Icons Art', needsImage: true },
  { id: 'css_code', label: '👨‍💻 9. Live CSS Code Portrait', needsImage: true },
  { id: 'matrix_ascii', label: '🟩 10. Matrix ASCII Terminal', needsImage: true },
];

const PENTA_SEMI = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24, 26, 28];
const semiToHz = (s) => 261.6256 * Math.pow(2, s / 12);

// Catchy 32-note Interstellar/Arpeggio melody (semitone offsets from C4)
const MELODY_32 = [
  9, 16, 12, 16, 9, 16, 12, 16,
  11, 16, 14, 16, 11, 16, 14, 16,
  12, 19, 16, 19, 12, 19, 16, 19,
  14, 21, 19, 16, 14, 12, 11, 9,
];

const RUBIK_PALETTE = [
  [213, 43, 30],   // Red
  [255, 109, 0],   // Orange
  [255, 213, 0],   // Yellow
  [0, 155, 72],    // Green
  [0, 70, 173],    // Blue
  [245, 245, 245], // White
];

function nearestRubikColor(r, g, b) {
  let best = RUBIK_PALETTE[0];
  let bestD = 1e9;
  for (const p of RUBIK_PALETTE) {
    const d = (r - p[0]) ** 2 + (g - p[1]) ** 2 + (b - p[2]) ** 2;
    if (d < bestD) { bestD = d; best = p; }
  }
  return best;
}

/**
 * Exact QuickSort swap history + final green verification sweep.
 */
function buildSortingData(dur, count = 42) {
  const arr = Array.from({ length: count }, (_, i) => i + 1);
  let seed = 42197;
  const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  for (let i = count - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const frames = [{ arr: arr.slice(), a: -1, b: -1, verifyIdx: -1 }];

  function quicksort(lo, hi) {
    if (lo >= hi) return;
    const pivot = arr[hi];
    let i = lo;
    for (let j = lo; j < hi; j++) {
      if (arr[j] < pivot) {
        [arr[i], arr[j]] = [arr[j], arr[i]];
        frames.push({ arr: arr.slice(), a: i, b: j, verifyIdx: -1 });
        i++;
      }
    }
    [arr[i], arr[hi]] = [arr[hi], arr[i]];
    frames.push({ arr: arr.slice(), a: i, b: hi, verifyIdx: -1 });
    quicksort(lo, i - 1);
    quicksort(i + 1, hi);
  }
  quicksort(0, count - 1);

  // Final emerald verification sweep across all sorted bars!
  for (let k = 0; k < count; k++) {
    frames.push({ arr: arr.slice(), a: k, b: -1, verifyIdx: k });
  }

  const audioEvents = [];
  const dt = dur / Math.max(1, frames.length);
  for (let f = 1; f < frames.length; f++) {
    const fr = frames[f];
    const barVal = fr.a >= 0 ? fr.arr[fr.a] : 1;
    const norm = (barVal - 1) / Math.max(1, count - 1);
    const freq = 220 * Math.pow(2, norm * 2.2);
    audioEvents.push({
      t: f * dt,
      freq,
      dur: fr.verifyIdx >= 0 ? 0.14 : 0.085,
      amp: fr.verifyIdx >= 0 ? 0.24 : 0.19,
      pan: norm * 1.2 - 0.6,
      timbre: fr.verifyIdx >= 0 ? 'bell' : 'blip',
    });
  }
  return { sortFrames: frames, audioEvents };
}

/**
 * Exact Pendulum Wave crossing event generator (18 tuned pendulums).
 */
function buildPendulumData(dur) {
  const N = 18;
  const freqs = [];
  const audioEvents = [];
  for (let n = 0; n < N; n++) {
    const fPend = 0.36 + n * 0.036; // Cycles per second
    freqs.push(fPend);
    const noteHz = semiToHz(PENTA_SEMI[n % PENTA_SEMI.length]) * (n >= 12 ? 2 : 1);
    const halfPeriod = 0.5 / fPend;
    // Crossings of center line occur at t = (0.25 + 0.5*k) / fPend
    for (let tCross = 0.25 / fPend; tCross < dur; tCross += halfPeriod) {
      audioEvents.push({
        t: tCross,
        freq: noteHz,
        dur: 0.36,
        amp: 0.14,
        pan: (n / (N - 1)) * 1.2 - 0.6,
        timbre: 'harp',
      });
    }
  }
  audioEvents.sort((a, b) => a.t - b.t);
  return { pendulumFreqs: freqs, audioEvents };
}

/**
 * Exact Gravity Marble Run staircase (camera follows marble downward continuously!).
 */
function buildMarblePianoData(dur) {
  const bounceSec = 0.36;
  const count = Math.ceil(dur / bounceSec) + 2;
  const platforms = [];
  const audioEvents = [];

  let x = 0.5;
  let dir = 1;
  for (let i = 0; i < count; i++) {
    const semi = MELODY_32[i % MELODY_32.length];
    const freq = semiToHz(semi);
    const tHit = i * bounceSec;
    platforms.push({
      i,
      tHit,
      xNorm: x,
      yWorld: i * 195,
      tilt: dir * 0.14,
      semi,
      freq,
      color: `hsl(${(semi * 14 + 190) % 360}, 90%, 60%)`,
    });
    if (tHit < dur) {
      audioEvents.push({
        t: tHit,
        freq,
        dur: 0.42,
        amp: 0.26,
        pan: (x - 0.5) * 1.4,
        timbre: 'bell',
        kick: i % 4 === 0,
      });
    }
    x += dir * (0.14 + (i % 3) * 0.055);
    if (x > 0.78) { x = 0.76; dir = -1; }
    if (x < 0.22) { x = 0.24; dir = 1; }
  }
  return { marbleData: { bounceSec, platforms }, audioEvents };
}

/**
 * Exact Google Calendar 32-note playable melody blocks across Mon–Sun.
 */
function buildCalendarData(dur) {
  const colors = ['#ea4335', '#fbbc04', '#34a853', '#4285f4', '#a855f7', '#ec4899', '#14b8a6'];
  const noteNames = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];
  const blocks = [];
  const audioEvents = [];
  const N = MELODY_32.length;
  const stepSec = dur / N;

  for (let i = 0; i < N; i++) {
    const semi = MELODY_32[i];
    const freq = semiToHz(semi);
    const t0 = i * stepSec;
    const u0 = i / N;
    const uW = 0.88 / N;
    const rowNorm = 1 - Math.max(0, Math.min(1, (semi - 8) / 14));
    const nm = `${noteNames[semi % 12]}${4 + Math.floor(semi / 12)}`;
    blocks.push({
      u0,
      uW,
      rowNorm,
      label: `${nm} · ${Math.round(freq)}Hz`,
      color: colors[i % colors.length],
    });
    audioEvents.push({
      t: t0,
      freq,
      dur: stepSec * 1.35,
      amp: 0.25,
      pan: (u0 - 0.5) * 0.9,
      timbre: 'fm',
      kick: i % 4 === 0,
    });
  }
  return { calendarBlocks: blocks, audioEvents };
}

/**
 * High-contrast 800-chord String Art Loom + harp pluck events synced to chord length.
 */
function buildStringArtData(grid, dur, numNails = 96, maxChords = 780) {
  const { cols, rows, pixels } = grid;
  const nails = [];
  for (let i = 0; i < numNails; i++) {
    const a = (i / numNails) * Math.PI * 2 - Math.PI / 2;
    nails.push({ x: 0.5 + Math.cos(a) * 0.48, y: 0.5 + Math.sin(a) * 0.48 });
  }
  const dark = new Float32Array(cols * rows);
  for (let i = 0; i < cols * rows; i++) {
    const [r, g, b] = pixels[i];
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const sat = (Math.max(r, g, b) - Math.min(r, g, b)) / 255;
    dark[i] = Math.min(1, (1 - luma) * 0.85 + sat * 0.55);
  }

  const chords = [];
  let cur = 0;
  for (let step = 0; step < maxChords; step++) {
    let bestNext = (cur + 19) % numNails;
    let bestScore = -1;
    const n0 = nails[cur];

    for (let cand = 0; cand < numNails; cand++) {
      const diff = Math.abs(cand - cur);
      if (diff < 9 || diff > numNails - 9) continue;
      const n1 = nails[cand];
      let score = 0;
      for (let s = 1; s < 20; s++) {
        const u = s / 20;
        const gx = Math.min(cols - 1, Math.max(0, Math.floor((n0.x + (n1.x - n0.x) * u) * cols)));
        const gy = Math.min(rows - 1, Math.max(0, Math.floor((n0.y + (n1.y - n0.y) * u) * rows)));
        score += dark[gy * cols + gx];
      }
      if (score > bestScore) { bestScore = score; bestNext = cand; }
    }

    const n1 = nails[bestNext];
    for (let s = 1; s < 24; s++) {
      const u = s / 24;
      const gx = Math.min(cols - 1, Math.max(0, Math.floor((n0.x + (n1.x - n0.x) * u) * cols)));
      const gy = Math.min(rows - 1, Math.max(0, Math.floor((n0.y + (n1.y - n0.y) * u) * rows)));
      dark[gy * cols + gx] = Math.max(0, dark[gy * cols + gx] - 0.13);
    }
    chords.push([cur, bestNext]);
    cur = bestNext;
  }

  const audioEvents = [];
  const noteSteps = Math.floor(dur / 0.12);
  for (let i = 0; i < noteSteps; i++) {
    const cIdx = Math.min(chords.length - 1, Math.floor((i / Math.max(1, noteSteps)) * chords.length));
    const [a, b] = chords[cIdx];
    const span = Math.min(Math.abs(a - b), numNails - Math.abs(a - b)) / (numNails * 0.5);
    const deg = Math.min(PENTA_SEMI.length - 1, Math.floor((1 - span) * PENTA_SEMI.length));
    audioEvents.push({
      t: i * 0.12,
      freq: semiToHz(PENTA_SEMI[deg]),
      dur: 0.34,
      amp: 0.22,
      pan: ((b / numNails) - 0.5) * 1.1,
      timbre: 'harp',
      kick: i % 8 === 0,
    });
  }
  return { stringArt: { numNails, chords }, audioEvents };
}

/**
 * 32x32 Country Flag Territory War with collision sparks & battle audio synced to steals.
 */
function buildTerritoryWarData(dur, steps = 360) {
  const G = 32;
  const teams = [
    { id: 0, iso: 'MAR', name: 'Morocco', color: '#c1272d', accent: '#006233', x: 7, y: 7, vx: 0.56, vy: 0.43 },
    { id: 1, iso: 'FRA', name: 'France', color: '#002395', accent: '#ed2939', x: 24, y: 7, vx: -0.49, vy: 0.54 },
    { id: 2, iso: 'BRA', name: 'Brazil', color: '#009c3b', accent: '#ffdf00', x: 7, y: 24, vx: 0.51, vy: -0.58 },
    { id: 3, iso: 'ARG', name: 'Argentina', color: '#38bdf8', accent: '#f6b40e', x: 24, y: 24, vx: -0.55, vy: -0.46 },
  ];

  const board = new Uint8Array(G * G);
  for (let y = 0; y < G; y++) {
    for (let x = 0; x < G; x++) {
      board[y * G + x] = (y < G / 2 ? 0 : 2) + (x < G / 2 ? 0 : 1);
    }
  }

  const snapshots = [];
  const audioEvents = [];
  const stepSec = dur / steps;

  for (let s = 0; s < steps; s++) {
    const balls = [];
    let stealTeam = -1;
    for (const tm of teams) {
      tm.x += tm.vx;
      tm.y += tm.vy;
      if (tm.x < 1.5) { tm.x = 1.5; tm.vx = Math.abs(tm.vx); }
      if (tm.x > G - 2.5) { tm.x = G - 2.5; tm.vx = -Math.abs(tm.vx); }
      if (tm.y < 1.5) { tm.y = 1.5; tm.vy = Math.abs(tm.vy); }
      if (tm.y > G - 2.5) { tm.y = G - 2.5; tm.vy = -Math.abs(tm.vy); }

      const cx = Math.floor(tm.x);
      const cy = Math.floor(tm.y);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && nx < G && ny >= 0 && ny < G && board[ny * G + nx] !== tm.id) {
            board[ny * G + nx] = tm.id;
            stealTeam = tm.id;
          }
        }
      }
      balls.push({ x: tm.x, y: tm.y, id: tm.id });
    }
    if (stealTeam >= 0 && s % 3 === 0) {
      audioEvents.push({
        t: s * stepSec,
        freq: semiToHz(PENTA_SEMI[(stealTeam * 2 + (s % 5)) % PENTA_SEMI.length]),
        dur: 0.16,
        amp: 0.21,
        pan: (stealTeam % 2 === 0 ? -0.45 : 0.45),
        timbre: 'fm',
        kick: s % 12 === 0,
      });
    }
    const counts = [0, 0, 0, 0];
    for (let i = 0; i < board.length; i++) counts[board[i]]++;
    snapshots.push({ board: Array.from(board), balls, counts });
  }
  return {
    territory: { G, teams: teams.map(({ id, iso, name, color, accent }) => ({ id, iso, name, color, accent })), snapshots },
    audioEvents,
  };
}

/**
 * Pixel-reveal arpeggio events synced to the exact pixel brightness & reveal sweep.
 */
function buildPixelRevealEvents(grid, dur) {
  const { pixels } = grid;
  const audioEvents = [];
  const paintEnd = dur * 0.78;
  const stepSec = 0.095;
  const steps = Math.floor(paintEnd / stepSec);
  for (let s = 0; s < steps; s++) {
    const idx = Math.min(pixels.length - 1, Math.floor((s / Math.max(1, steps)) * pixels.length));
    const [r, g, b] = pixels[idx] || [128, 128, 128];
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const deg = Math.min(PENTA_SEMI.length - 1, Math.floor(luma * PENTA_SEMI.length));
    audioEvents.push({
      t: s * stepSec,
      freq: semiToHz(PENTA_SEMI[deg]),
      dur: 0.18,
      amp: 0.21,
      pan: ((idx % grid.cols) / Math.max(1, grid.cols)) * 1.2 - 0.6,
      timbre: 'fm',
      kick: s % 4 === 0,
    });
  }
  // Reveal chord at paintEnd
  [0, 4, 7, 12, 16].forEach((semi, idx) => {
    audioEvents.push({
      t: paintEnd + idx * 0.04,
      freq: semiToHz(semi),
      dur: Math.max(1.5, dur - paintEnd),
      amp: 0.18,
      pan: (idx - 2) * 0.25,
      timbre: 'harp',
    });
  });
  return audioEvents;
}

export function createViralLabBlueprint({
  modeId = 'pendulum_wave',
  title = 'Morocco',
  presetId = 'morocco',
  customGrid = null,
  aspect = '9:16',
  duration = 16,
} = {}) {
  const isVertical = aspect !== '16:9';
  const dur = Math.max(8, Math.min(45, Number(duration) || 16));
  const def = VIRAL_LAB_MODES.find((m) => m.id === modeId) || VIRAL_LAB_MODES[0];

  const baseGrid = customGrid || generatePresetPixelGrid(presetId, modeId === 'rubiks_mosaic' ? 36 : 32);
  let extra = {};

  if (modeId === 'pendulum_wave') {
    extra = buildPendulumData(dur);
  } else if (modeId === 'marble_piano') {
    extra = buildMarblePianoData(dur);
  } else if (modeId === 'google_calendar') {
    extra = buildCalendarData(dur);
  } else if (modeId === 'sorting_music') {
    extra = buildSortingData(dur, 42);
  } else if (modeId === 'string_art') {
    extra = buildStringArtData(baseGrid, dur, 96, 780);
  } else if (modeId === 'flag_territory') {
    extra = buildTerritoryWarData(dur, 360);
  } else {
    if (modeId === 'rubiks_mosaic') {
      extra.rubikPixels = baseGrid.pixels.map(([r, g, b]) => nearestRubikColor(r, g, b));
    }
    extra.audioEvents = buildPixelRevealEvents(baseGrid, dur);
  }

  return {
    mode: 'viral_lab',
    subMode: def.id,
    id: `viral-${def.id}-${Date.now()}`,
    name: `${def.label} — ${title}`,
    shortName: `${def.id}-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: (title || 'Morocco').trim(),
    cols: baseGrid.cols,
    rows: baseGrid.rows,
    pixels: baseGrid.pixels,
    aspect: isVertical ? '9:16' : '16:9',
    canvasW: isVertical ? 1080 : 1920,
    canvasH: isVertical ? 1920 : 1080,
    totalDuration: Number(dur.toFixed(2)),
    musicDuration: Number(dur.toFixed(2)),
    ...extra,
  };
}

/**
 * Exact Event-Synchronized Audio Synthesizer for ALL 10 Viral Lab modes!
 * Renders every event in `bp.audioEvents` at its exact sample timestamp with warm FM/harp/bell synthesis.
 */
export function synthesizeViralLabTrack(bp, sampleRate = SAMPLE_RATE) {
  const dur = bp.totalDuration || 16;
  const total = Math.ceil(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const twoPi = Math.PI * 2;
  const events = bp.audioEvents || [];

  for (const ev of events) {
    const i0 = Math.floor(ev.t * sampleRate);
    if (i0 < 0 || i0 >= total) continue;
    const len = Math.min(total - i0, Math.floor((ev.dur || 0.25) * sampleRate));
    const freq = ev.freq || 440;
    const amp = ev.amp || 0.2;
    const pan = ev.pan || 0;
    const gL = 0.74 - pan * 0.26;
    const gR = 0.74 + pan * 0.26;
    const timbre = ev.timbre || 'fm';
    const decay = timbre === 'harp' ? 5.5 : timbre === 'bell' ? 7.5 : timbre === 'blip' ? 24 : 11;

    for (let i = 0; i < len; i++) {
      const lt = i / sampleRate;
      const env = Math.min(1, lt / 0.005) * Math.exp(-lt * decay);
      let s = 0;
      if (timbre === 'bell') {
        const mod = 1.6 * Math.exp(-lt * 10) * Math.sin(twoPi * freq * 2.0 * lt);
        s = Math.sin(twoPi * freq * lt + mod);
      } else if (timbre === 'harp') {
        s = Math.sin(twoPi * freq * lt) * 0.65 + Math.sin(twoPi * freq * 2 * lt) * 0.25 + Math.sin(twoPi * freq * 3 * lt) * 0.1;
      } else if (timbre === 'blip') {
        s = Math.sin(twoPi * freq * lt) * 0.78 + Math.sin(twoPi * freq * 2 * lt) * 0.22;
      } else {
        const mod = 1.1 * Math.exp(-lt * 12) * Math.sin(twoPi * freq * 2 * lt);
        s = Math.sin(twoPi * freq * lt + mod);
      }
      left[i0 + i] += s * env * amp * gL;
      right[i0 + i] += s * env * amp * gR;
    }

    if (ev.kick) {
      const kLen = Math.min(total - i0, Math.floor(0.18 * sampleRate));
      for (let i = 0; i < kLen; i++) {
        const lt = i / sampleRate;
        const k = Math.sin(twoPi * (46 + 100 * Math.exp(-lt * 25)) * lt) * Math.exp(-lt * 11) * 0.28;
        left[i0 + i] += k;
        right[i0 + i] += k;
      }
    }
  }

  // Smooth studio normalization + soft limiter
  let peak = 0.001;
  for (let i = 0; i < total; i++) {
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const gain = Math.min(1.6, 0.92 / peak);
  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * gain);
    right[i] = Math.tanh(right[i] * gain);
  }
  return { left, right, sampleRate };
}

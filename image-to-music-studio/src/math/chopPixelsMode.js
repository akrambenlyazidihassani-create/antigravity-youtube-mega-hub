import { SAMPLE_RATE } from '../audio/imageSynth.js';
import { generatePresetPixelGrid } from './excelArtMode.js';

const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

/**
 * Built-in cute high-detail 128x128 procedural Hamster preset (plus Morocco, Heart, Sunset, Cat)
 * so the Chop Pixels producer looks immediately iconic even before uploading a custom photo!
 */
export function generateChopPresetPixels(presetId = 'hamster', size = 128) {
  if (presetId === 'morocco' || presetId === 'heart' || presetId === 'sunset' || presetId === 'prism') {
    const g = generatePresetPixelGrid(presetId, size);
    const out = new Uint8Array(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      const [r, gr, b] = g.pixels[i] || [235, 230, 222];
      out[i * 3] = r;
      out[i * 3 + 1] = gr;
      out[i * 3 + 2] = b;
    }
    return { size, rgb: out };
  }

  const rgb = new Uint8Array(size * size * 3);
  const setPx = (x, y, r, g, b) => {
    const idx = (y * size + x) * 3;
    rgb[idx] = clamp(Math.round(r), 0, 255);
    rgb[idx + 1] = clamp(Math.round(g), 0, 255);
    rgb[idx + 2] = clamp(Math.round(b), 0, 255);
  };

  for (let y = 0; y < size; y++) {
    const ny = (y / (size - 1)) * 2 - 1; // -1..1
    for (let x = 0; x < size; x++) {
      const nx = (x / (size - 1)) * 2 - 1;
      // Soft off-white studio background
      let r = 232 - ny * 12;
      let g = 228 - ny * 12;
      let b = 221 - ny * 11;

      if (presetId === 'cat') {
        // Cute orange tabby cat face
        const dHead = Math.hypot(nx * 1.05, (ny - 0.08) * 1.15);
        const earL = nx < -0.18 && nx > -0.68 && ny < -0.25 && ny > -0.82 && (ny > -0.82 + Math.abs(nx + 0.45) * 1.8);
        const earR = nx > 0.18 && nx < 0.68 && ny < -0.25 && ny > -0.82 && (ny > -0.82 + Math.abs(nx - 0.45) * 1.8);
        if (dHead < 0.66 || earL || earR) {
          const fur = Math.sin(nx * 36 + ny * 18) * 9;
          r = 228 + fur;
          g = 152 + fur * 0.7;
          b = 84 + fur * 0.4;
          if (dHead < 0.62 && ny > 0.12 && Math.abs(nx) < 0.34) {
            r = 248; g = 236; b = 224;
          }
        }
        // Big glossy cat eyes
        for (const ex of [-0.26, 0.26]) {
          const de = Math.hypot(nx - ex, ny + 0.04);
          if (de < 0.14) {
            r = 22; g = 24; b = 28;
            if (Math.hypot(nx - (ex - 0.04), ny + 0.09) < 0.04) { r = 252; g = 252; b = 255; }
          }
        }
        // Cute pink nose
        if (Math.hypot(nx * 1.4, ny - 0.17) < 0.09) {
          r = 235; g = 128; b = 148;
        }
      } else {
        // 'hamster' — viral sad big-eyed hamster on clean cream studio background!
        const dBody = Math.hypot(nx * 1.15, (ny - 0.18) * 0.92);
        const dHead = Math.hypot(nx * 1.08, (ny + 0.06) * 1.15);
        const dEarL = Math.hypot(nx + 0.46, ny + 0.46);
        const dEarR = Math.hypot(nx - 0.44, ny + 0.44);
        const furNoise = (Math.sin(nx * 44 + ny * 21) + Math.cos(nx * 29 - ny * 53)) * 7;

        if (dBody < 0.62 || dHead < 0.56 || dEarL < 0.16 || dEarR < 0.16) {
          // Warm taupe-brown hamster fur shading
          const shade = clamp(1 - Math.hypot(nx, ny - 0.05) * 0.62, 0.48, 1.0);
          r = (182 + furNoise) * shade + 24;
          g = (158 + furNoise * 0.85) * shade + 20;
          b = (134 + furNoise * 0.7) * shade + 18;

          // Soft pale muzzle & belly
          const dMuzzle = Math.hypot(nx * 1.25, ny - 0.22);
          if (dMuzzle < 0.34) {
            const blend = 1 - dMuzzle / 0.34;
            r += blend * 46;
            g += blend * 44;
            b += blend * 42;
          }
        }

        // Giant glossy black sad-hamster eyes with bright studio catchlights!
        for (const [ex, ey, er] of [[-0.25, -0.08, 0.165], [0.22, -0.05, 0.17]]) {
          const de = Math.hypot(nx - ex, ny - ey);
          if (de < er) {
            r = 16; g = 14; b = 15;
            const dSpec1 = Math.hypot(nx - (ex - 0.055), ny - (ey - 0.055));
            const dSpec2 = Math.hypot(nx - (ex + 0.045), ny - (ey + 0.045));
            if (dSpec1 < 0.042) { r = 248; g = 248; b = 252; }
            else if (dSpec2 < 0.022) { r = 210; g = 212; b = 220; }
          }
        }

        // Tiny pink hamster nose
        const dNose = Math.hypot(nx * 1.35, ny - 0.19);
        if (dNose < 0.095) {
          r = 205; g = 138; b = 132;
        }
      }

      setPx(x, y, r, g, b);
    }
  }
  return { size, rgb };
}

/**
 * Extracts a crisp square RGB pixel buffer + DataURL from ANY user-uploaded image file.
 */
export async function extractChopImageFromFile(file, size = 128) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = () => reject(new Error('Could not load image'));
      el.src = url;
    });
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const ctx = c.getContext('2d');
    // Center-crop square
    const minDim = Math.min(img.width, img.height);
    const sx = (img.width - minDim) * 0.5;
    const sy = (img.height - minDim) * 0.5;
    ctx.drawImage(img, sx, sy, minDim, minDim, 0, 0, size, size);
    const data = ctx.getImageData(0, 0, size, size).data;
    const rgb = new Uint8Array(size * size * 3);
    for (let i = 0; i < size * size; i++) {
      rgb[i * 3] = data[i * 4];
      rgb[i * 3 + 1] = data[i * 4 + 1];
      rgb[i * 3 + 2] = data[i * 4 + 2];
    }

    // Also save crisp 512x512 square DataURL for final HD reveal!
    const hd = document.createElement('canvas');
    hd.width = 512;
    hd.height = 512;
    hd.getContext('2d').drawImage(img, sx, sy, minDim, minDim, 0, 0, 512, 512);
    const hdUrl = hd.toDataURL('image/jpeg', 0.92);
    return { size, rgb, hdUrl };
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Builds the exact progressive vertical/horizontal knife cut schedule:
 * 1x1 -> 2x1 -> 2x2 -> 4x2 -> 4x4 -> ... -> maxRes x maxRes (254 cuts for 128x128 = 16,384 pixels!)
 */
function buildChopSchedule(maxRes = 64, durationSec = 24) {
  const revealHold = Math.min(3.2, Math.max(2.2, durationSec * 0.14));
  const chopDur = Math.max(6, durationSec - revealHold);

  const passes = [];
  let cols = 1;
  let rows = 1;
  while (cols < maxRes || rows < maxRes) {
    if (cols < maxRes) {
      // Vertical pass: splits each of the `cols` existing columns in half!
      passes.push({ axis: 'v', colsBefore: cols, rowsBefore: rows, count: cols, colsAfter: cols * 2, rowsAfter: rows });
      cols *= 2;
    }
    if (rows < maxRes) {
      // Horizontal pass: splits each of the `rows` existing rows in half!
      passes.push({ axis: 'h', colsBefore: cols, rowsBefore: rows, count: rows, colsAfter: cols, rowsAfter: rows * 2 });
      rows *= 2;
    }
  }

  // Allocate time per pass smoothly so early cuts are slow & suspenseful and later passes zip faster!
  const passWeights = passes.map((p, idx) => 1.0 + Math.sqrt(p.count) * 0.55 + (idx < 4 ? 0.5 : 0));
  const totalW = passWeights.reduce((a, b) => a + b, 0);

  const cuts = [];
  let curT = 0.55;
  const usableDur = chopDur - 0.7;
  let cutNum = 0;

  passes.forEach((p, passIdx) => {
    const pDur = (passWeights[passIdx] / totalW) * usableDur;
    const stepT = pDur / p.count;
    for (let s = 0; s < p.count; s++) {
      cutNum++;
      const posNorm = (s * 2 + 1) / (p.count * 2); // exact midpoint of column/row s
      const pixelsAfter =
        p.axis === 'v'
          ? (p.colsBefore + s + 1) * p.rowsBefore
          : p.colsBefore * (p.rowsBefore + s + 1);
      cuts.push({
        cutNum,
        t: Number((curT + s * stepT).toFixed(4)),
        dur: stepT,
        passIdx,
        sliceIdx: s,
        sliceCount: p.count,
        axis: p.axis,
        posNorm,
        colsBefore: p.colsBefore,
        rowsBefore: p.rowsBefore,
        colsAfter: p.colsAfter,
        rowsAfter: p.rowsAfter,
        pixelsAfter,
      });
    }
    curT += pDur;
  });

  return {
    cuts,
    revealTime: Number(chopDur.toFixed(3)),
    totalCuts: cutNum,
    finalPixels: maxRes * maxRes,
  };
}

export function createChopPixelsBlueprint({
  question = 'CAN YOU GUESS\nTHE ANIMAL?',
  answer = 'HAMSTER!',
  presetId = 'hamster',
  customImage = null, // { size, rgb, hdUrl }
  maxRes = 64, // 32 | 64 | 128
  boardStyle = 'maple', // 'maple' | 'walnut' | 'marble'
  aspect = '9:16',
  duration = 24,
} = {}) {
  const isLandscape = aspect === '16:9';
  const canvasW = isLandscape ? 1920 : 1080;
  const canvasH = isLandscape ? 1080 : 1920;
  const dur = clamp(Number(duration) || 24, 12, 48);
  const res = maxRes === 32 || maxRes === 128 ? maxRes : 64;

  const imgData = customImage || generateChopPresetPixels(presetId, 128);
  const schedule = buildChopSchedule(res, dur);

  // Convert Uint8Array rgb to plain Array ONLY when needed? Keep Uint8Array in memory (JSON-safe fallback in renderer)
  return {
    mode: 'chop_pixels',
    name: `🔪 Chop Pixels — ${answer}`,
    shortName: (answer || 'chop-pixels').replace(/[^\w\s-]+/g, '').trim() || 'chop-pixels',
    question,
    answer,
    presetId,
    boardStyle,
    maxRes: res,
    aspect,
    canvasW,
    canvasH,
    duration: dur,
    totalDuration: dur,
    musicDuration: dur,
    imgSize: imgData.size || 128,
    imgRgb: imgData.rgb,
    hdUrl: imgData.hdUrl || null,
    schedule,
  };
}

/**
 * Synthesizes ultra-satisfying ASMR wooden cutting-board knife chops synced to every cut.t
 * + celebratory bright reveal chord when the answer appears!
 */
export function synthesizeChopPixelsAudio(blueprint, sampleRate = SAMPLE_RATE) {
  const dur = Math.max(8, Number(blueprint?.duration) || 24);
  const total = Math.floor(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const cuts = blueprint?.schedule?.cuts || [];
  const revealTime = blueprint?.schedule?.revealTime || dur * 0.86;

  // Multi-mode resonant wooden cutting-board ASMR chop + crisp slice transient
  for (let c = 0; c < cuts.length; c++) {
    const cut = cuts[c];
    const start = Math.max(0, Math.floor(cut.t * sampleRate));
    const len = Math.min(total - start, Math.floor(0.095 * sampleRate));
    if (len <= 0) continue;

    const progress = c / Math.max(1, cuts.length - 1);
    const jitter = (((c * 73 + 19) % 29) / 29 - 0.5) * 18;
    // 3 natural maple cutting-board cavity resonances (low thump + mid wood body + crisp edge tap)
    const fLow = 165 + progress * 75 + jitter;
    const fMid = 430 + progress * 140 + jitter * 1.4;
    const fTap = 1120 + progress * 420 + jitter * 2.1;

    const pan = (cut.posNorm - 0.5) * 0.65;
    const gain = clamp(0.62 - progress * 0.22, 0.24, 0.62);
    const gL = gain * (0.72 - pan * 0.28);
    const gR = gain * (0.72 + pan * 0.28);

    let seed = (start * 2654435761 + c * 131) >>> 0;
    let bp1 = 0;
    let bp2 = 0;
    let pLow = 0;
    let pMid = 0;
    let pTap = 0;

    for (let i = 0; i < len; i++) {
      const lt = i / sampleRate;
      pLow += (TAU * (fLow + 55 * Math.exp(-lt * 95))) / sampleRate;
      pMid += (TAU * fMid) / sampleRate;
      pTap += (TAU * fTap) / sampleRate;

      seed = (seed * 1664525 + 1013904223) >>> 0;
      const white = (seed / 0xffffffff) * 2 - 1;
      // 1-pole smoothed bandpass for crisp organic blade-through-block slice (zero harsh static)
      bp1 += (white - bp1) * 0.38;
      bp2 += (bp1 - bp2) * 0.14;
      const sliceNoise = (bp1 - bp2) * Math.exp(-lt * 135) * 0.65;

      const body =
        Math.sin(pLow) * Math.exp(-lt * 46) * 0.58 +
        Math.sin(pMid) * Math.exp(-lt * 72) * 0.28 +
        Math.sin(pTap) * Math.exp(-lt * 115) * 0.14;

      const v = body + sliceNoise;
      left[start + i] += v * gL;
      right[start + i] += v * gR;
    }
  }

  // Warm studio reveal chime chord at revealTime
  const chordFreqs = [523.25, 659.25, 783.99, 1046.5, 1318.51];
  chordFreqs.forEach((f, idx) => {
    const t0 = revealTime + idx * 0.04;
    const start = Math.max(0, Math.floor(t0 * sampleRate));
    const len = Math.min(total - start, Math.floor(2.1 * sampleRate));
    let p = 0;
    for (let i = 0; i < len; i++) {
      const lt = i / sampleRate;
      p += (TAU * f) / sampleRate;
      const env = Math.min(1, lt / 0.008) * Math.exp(-lt * 2.1);
      const v = (Math.sin(p) * 0.68 + Math.sin(p * 2) * 0.22 + Math.sin(p * 3) * 0.08) * env * 0.24;
      left[start + i] += v * (idx % 2 === 0 ? 0.8 : 0.62);
      right[start + i] += v * (idx % 2 === 0 ? 0.62 : 0.8);
    }
  });

  // Subtle room ambiance tail + smooth peak limiting
  const roomDelay = Math.floor(0.019 * sampleRate);
  for (let i = roomDelay; i < total; i++) {
    left[i] += right[i - roomDelay] * 0.11;
    right[i] += left[i - roomDelay] * 0.11;
  }

  let peak = 1e-5;
  for (let i = 0; i < total; i++) {
    if (!Number.isFinite(left[i])) left[i] = 0;
    if (!Number.isFinite(right[i])) right[i] = 0;
    const a = Math.max(Math.abs(left[i]), Math.abs(right[i]));
    if (a > peak) peak = a;
  }
  const g = Math.min(2.2, 0.88 / peak);
  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * g);
    right[i] = Math.tanh(right[i] * g);
  }
  return { left, right, sampleRate };
}

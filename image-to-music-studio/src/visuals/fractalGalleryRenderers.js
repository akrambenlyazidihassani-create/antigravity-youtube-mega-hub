import { buildDragonTyped, easeInOutCubic, smoothFlow } from '../math/fractalFoldMode.js';

const PAPER_PALETTE = ['#1b1918', '#9e2424', '#b57a1c', '#2d6b4a', '#1e4a6b', '#5d407a', '#8c3b24'];
const NEON_PALETTE = ['#38bdf8', '#f43f5e', '#fbbf24', '#4ade80', '#a855f7', '#2dd4bf', '#fb923c'];

function getPalette(isPaper) {
  return isPaper ? PAPER_PALETTE : NEON_PALETTE;
}

// ============================================================================
// 1. COMPLEX ESCAPE-TIME FAMILY (Mandelbrot, Julia, Burning Ship, Tricorn)
// ============================================================================
const escapeCache = { canvas: null, ctx: null, imgData: null, size: 220 };

function ensureEscapeBuffer() {
  if (!escapeCache.canvas) {
    const c = document.createElement('canvas');
    c.width = escapeCache.size;
    c.height = escapeCache.size;
    const ctx = c.getContext('2d');
    escapeCache.canvas = c;
    escapeCache.ctx = ctx;
    escapeCache.imgData = ctx.createImageData(escapeCache.size, escapeCache.size);
  }
  return escapeCache;
}

function renderEscapeFractal(ctx, id, st, t, cx, cy, isPaper) {
  const { canvas, ctx: bCtx, imgData, size } = ensureEscapeBuffer();
  const data = imgData.data;

  const progress =
    st.phase === 'reveal'
      ? 1
      : Math.max(0.02, (st.folds + easeInOutCubic(st.frac)) / Math.max(1, st.maxFolds || 10));

  let centerX = -0.5;
  let centerY = 0;
  let zoom = 1.4;
  let juliaCr = -0.7;
  let juliaCi = 0.27;

  if (id === 'mandelbrot') {
    // Smooth logarithmic zoom into Seahorse Valley (-0.743643, 0.131825)
    const zPow = progress * 5.2;
    zoom = 1.55 * Math.pow(0.45, zPow);
    centerX = -0.5 + (-0.743643 + 0.5) * Math.min(1, progress * 1.4);
    centerY = 0.131825 * Math.min(1, progress * 1.4);
  } else if (id === 'julia') {
    centerX = 0;
    centerY = 0;
    zoom = 1.45;
    const theta = progress * Math.PI * 2 + (st.phase === 'reveal' ? (t % 10) * 0.4 : 0);
    juliaCr = 0.7885 * Math.cos(theta);
    juliaCi = 0.7885 * Math.sin(theta);
  } else if (id === 'burning_ship') {
    const zPow = progress * 3.8;
    zoom = 1.7 * Math.pow(0.55, zPow);
    centerX = -0.45 + (-1.755 + 0.45) * Math.min(1, progress * 1.5);
    centerY = -0.03 * Math.min(1, progress * 1.5);
  } else if (id === 'tricorn') {
    const zPow = progress * 3.5;
    zoom = 1.8 * Math.pow(0.62, zPow);
    centerX = -0.25;
    centerY = 0;
  }

  const maxIter = 44;
  const invSize = 2 / size;

  for (let py = 0; py < size; py++) {
    const y0 = centerY + (py * invSize - 1) * zoom;
    for (let px = 0; px < size; px++) {
      const x0 = centerX + (px * invSize - 1) * zoom;
      let zx = id === 'julia' ? x0 : 0;
      let zy = id === 'julia' ? y0 : 0;
      const cxVal = id === 'julia' ? juliaCr : x0;
      const cyVal = id === 'julia' ? juliaCi : y0;

      let iter = 0;
      while (zx * zx + zy * zy <= 4 && iter < maxIter) {
        if (id === 'burning_ship') {
          const ax = Math.abs(zx);
          const ay = Math.abs(zy);
          const nx = ax * ax - ay * ay + cxVal;
          zy = 2 * ax * ay + cyVal;
          zx = nx;
        } else if (id === 'tricorn') {
          const nx = zx * zx - zy * zy + cxVal;
          zy = -2 * zx * zy + cyVal;
          zx = nx;
        } else {
          const nx = zx * zx - zy * zy + cxVal;
          zy = 2 * zx * zy + cyVal;
          zx = nx;
        }
        iter++;
      }

      const idx = (py * size + px) * 4;
      if (iter === maxIter) {
        data[idx] = isPaper ? 26 : 6;
        data[idx + 1] = isPaper ? 24 : 8;
        data[idx + 2] = isPaper ? 22 : 14;
        data[idx + 3] = 255;
      } else {
        const u = iter / maxIter;
        if (isPaper) {
          // Warm crimson -> ochre -> teal -> cream parchment gradient
          data[idx] = Math.round(240 - u * 165);
          data[idx + 1] = Math.round(225 - u * 195 + Math.sin(u * 9) * 35);
          data[idx + 2] = Math.round(205 - u * 160 + Math.cos(u * 7) * 40);
        } else {
          data[idx] = Math.round(127 + 127 * Math.sin(u * 12 + 0.2));
          data[idx + 1] = Math.round(127 + 127 * Math.sin(u * 12 + 2.3));
          data[idx + 2] = Math.round(127 + 127 * Math.sin(u * 12 + 4.4));
        }
        data[idx + 3] = 255;
      }
    }
  }

  bCtx.putImageData(imgData, 0, 0);

  const boxSize = 780;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize, 42);
  ctx.clip();
  ctx.imageSmoothingEnabled = true;
  ctx.drawImage(canvas, cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize);
  ctx.restore();

  ctx.save();
  ctx.strokeStyle = isPaper ? 'rgba(168,36,36,0.45)' : 'rgba(45,212,191,0.55)';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.roundRect(cx - boxSize / 2, cy - boxSize / 2, boxSize, boxSize, 42);
  ctx.stroke();
  ctx.restore();
}

// ============================================================================
// 2. L-SYSTEM POLYLINE FAMILY (Gosper, Peano, Moore, Minkowski, Cesaro, Terdragon)
// ============================================================================
const LSYSTEM_DEFS = {
  gosper: {
    axiom: 'A',
    rules: { A: 'A-B--B+A++AA+B-', B: '+A-BB--B-A++A+B' },
    angle: Math.PI / 3,
    maxOrder: 4,
  },
  peano: {
    axiom: 'L',
    rules: { L: 'LFRFL-F-RFLFR+F+LFRFL', R: 'RFLFR+F+LFRFL-F-RFLFR' },
    angle: Math.PI / 2,
    maxOrder: 3,
  },
  moore: {
    axiom: 'LFL+F+LFL',
    rules: { L: '-RF+LFL+FR-', R: '+LF-RFR-FL+' },
    angle: Math.PI / 2,
    maxOrder: 4,
  },
  minkowski: {
    axiom: 'F+F+F+F',
    rules: { F: 'F+F-F-FF+F+F-F' },
    angle: Math.PI / 2,
    maxOrder: 3,
  },
  cesaro: {
    axiom: 'F++F++F++F',
    rules: { F: 'F+F--F+F' },
    angle: (85 * Math.PI) / 180,
    turn90Init: true,
    maxOrder: 5,
  },
  terdragon: {
    axiom: 'F',
    rules: { F: 'F+F-F' },
    angle: (2 * Math.PI) / 3,
    maxOrder: 7,
  },
};

const lsysCache = new Map();

function getLSystemGeo(id, order) {
  const def = LSYSTEM_DEFS[id];
  const ord = Math.max(1, Math.min(def.maxOrder, order));
  const key = `${id}-${ord}`;
  if (lsysCache.has(key)) return lsysCache.get(key);

  let str = def.axiom;
  for (let i = 0; i < ord; i++) {
    let next = '';
    for (let j = 0; j < str.length; j++) {
      const ch = str[j];
      next += def.rules[ch] || ch;
    }
    str = next;
  }

  // Turtle trace
  const pts = [0, 0];
  let x = 0;
  let y = 0;
  let dir = 0;
  let minX = 0, maxX = 0, minY = 0, maxY = 0;

  for (let i = 0; i < str.length; i++) {
    const ch = str[i];
    if (ch === 'F' || (id === 'gosper' && (ch === 'A' || ch === 'B'))) {
      x += Math.cos(dir);
      y += Math.sin(dir);
      pts.push(x, y);
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;
    } else if (ch === '+') {
      dir += id === 'cesaro' && str[i + 1] === '+' ? Math.PI / 4 : def.angle;
    } else if (ch === '-') {
      dir -= def.angle;
    }
  }

  const count = pts.length / 2;
  const span = Math.max(1, maxX - minX, maxY - minY);
  const midX = (minX + maxX) * 0.5;
  const midY = (minY + maxY) * 0.5;
  const xy = new Float32Array(pts.length);
  for (let i = 0; i < count; i++) {
    xy[i * 2] = (pts[i * 2] - midX) / span;
    xy[i * 2 + 1] = (pts[i * 2 + 1] - midY) / span;
  }

  const res = { xy, count };
  if (lsysCache.size > 30) lsysCache.clear();
  lsysCache.set(key, res);
  return res;
}

function strokeLSystemPolyline(ctx, xy, activeCount, scale, cx, cy, lineW, palette, chunks, alpha = 1) {
  const chunkLen = Math.max(1, Math.floor(activeCount / chunks));
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.lineWidth = lineW;
  for (let c = 0; c < chunks; c++) {
    const s = c * chunkLen;
    const e = c === chunks - 1 ? activeCount : Math.min(activeCount, (c + 1) * chunkLen + 1);
    if (e - s < 2) continue;
    ctx.strokeStyle = palette[c % palette.length];
    ctx.beginPath();
    ctx.moveTo(cx + xy[s * 2] * scale, cy + xy[s * 2 + 1] * scale);
    for (let i = s + 1; i < e; i++) {
      ctx.lineTo(cx + xy[i * 2] * scale, cy + xy[i * 2 + 1] * scale);
    }
    ctx.stroke();
  }
  ctx.restore();
}

function renderLSystem(ctx, id, st, cx, cy, isPaper) {
  const def = LSYSTEM_DEFS[id];
  const maxF = Math.max(1, st.maxFolds || def.maxOrder);
  const flow = smoothFlow(st.frac);
  // Map continuous fold progress smoothly into [1 .. def.maxOrder]
  const rawOrderF =
    st.phase === 'reveal'
      ? def.maxOrder
      : 1 + ((Math.min(maxF, st.folds + flow)) / maxF) * (def.maxOrder - 1);
  const order = Math.max(1, Math.min(def.maxOrder, Math.floor(rawOrderF)));
  const subFrac = st.phase === 'reveal' ? 1 : order >= def.maxOrder ? 1 : rawOrderF - order;
  const scale = 750;
  const palette = getPalette(isPaper);
  const chunks = Math.min(palette.length, Math.max(2, order + 2));

  // Keep completed current `order` visible underneath while `order + 1` draws seamlessly on top!
  const prevGeo = getLSystemGeo(id, order);
  const prevLineW = Math.max(2.0, Math.min(18, 22 / Math.pow(1.42, order + subFrac)));

  if (order < def.maxOrder && subFrac > 0.005) {
    const prevAlpha = Math.max(0.15, 1 - subFrac * 0.85);
    strokeLSystemPolyline(ctx, prevGeo.xy, prevGeo.count, scale, cx, cy, prevLineW, palette, chunks, prevAlpha);

    const nextGeo = getLSystemGeo(id, order + 1);
    const nextCount = Math.max(2, Math.floor(nextGeo.count * subFrac));
    strokeLSystemPolyline(ctx, nextGeo.xy, nextCount, scale, cx, cy, prevLineW, palette, chunks, 1);
  } else {
    const activeCount =
      st.phase === 'intro' ? Math.max(2, Math.floor(prevGeo.count * Math.max(0.06, flow))) : prevGeo.count;
    strokeLSystemPolyline(ctx, prevGeo.xy, activeCount, scale, cx, cy, prevLineW, palette, chunks, 1);
  }
}

// ============================================================================
// 3. RECURSIVE POLYGON CLUSTERS (Vicsek, Hexaflake, Pentaflake)
// ============================================================================
function renderPolyCluster(ctx, id, st, cx, cy, isPaper) {
  const maxD = id === 'vicsek' ? 5 : 4;
  const depth = Math.max(1, Math.min(maxD, st.folds || 1));
  const frac = easeInOutCubic(st.frac);
  const palette = getPalette(isPaper);

  ctx.save();
  const drawPoly = (x, y, r, sides, rot, col) => {
    ctx.fillStyle = col;
    ctx.beginPath();
    for (let i = 0; i < sides; i++) {
      const a = rot + (i * Math.PI * 2) / sides;
      const px = x + Math.cos(a) * r;
      const py = y + Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fill();
  };

  if (id === 'vicsek') {
    const rec = (x, y, size, d, cIdx) => {
      if (d === 0) {
        const s = size * 0.96;
        ctx.fillStyle = palette[cIdx % palette.length];
        ctx.fillRect(x - s / 2, y - s / 2, s, s);
        return;
      }
      const ns = size / 3;
      const off = ns * (d === depth ? 1 : 1);
      rec(x, y, ns, d - 1, cIdx);
      rec(x - off, y, ns, d - 1, d === depth ? 1 : cIdx);
      rec(x + off, y, ns, d - 1, d === depth ? 2 : cIdx);
      rec(x, y - off, ns, d - 1, d === depth ? 3 : cIdx);
      rec(x, y + off, ns, d - 1, d === depth ? 4 : cIdx);
    };
    rec(cx, cy, 740 * (0.85 + 0.15 * frac), depth, 0);
  } else if (id === 'hex_flake') {
    const rec = (x, y, r, d, cIdx) => {
      if (d === 0) {
        drawPoly(x, y, r * 0.96, 6, 0, palette[cIdx % palette.length]);
        return;
      }
      const nr = r / 3;
      rec(x, y, nr, d - 1, 0);
      for (let i = 0; i < 6; i++) {
        const a = (i * Math.PI) / 3;
        rec(x + Math.cos(a) * nr * 2, y + Math.sin(a) * nr * 2, nr, d - 1, i + 1);
      }
    };
    rec(cx, cy, 390, depth, 0);
  } else {
    // Pentaflake
    const phi = (1 + Math.sqrt(5)) / 2;
    const scaleFactor = 1 / (1 + phi);
    const rec = (x, y, r, rot, d, cIdx) => {
      if (d === 0) {
        drawPoly(x, y, r * 0.96, 5, rot, palette[cIdx % palette.length]);
        return;
      }
      const nr = r * scaleFactor;
      const dist = r - nr;
      rec(x, y, nr, rot + Math.PI, d - 1, 0);
      for (let i = 0; i < 5; i++) {
        const a = rot + (i * 2 * Math.PI) / 5;
        rec(x + Math.cos(a) * dist, y + Math.sin(a) * dist, nr, rot, d - 1, i + 1);
      }
    };
    rec(cx, cy, 400, -Math.PI / 2, depth, 0);
  }
  ctx.restore();
}

// ============================================================================
// 4. DEDICATED FRACTALS (Barnsley, Pythagoras, Carpet, Menger, Apollonian, Cantor, TwinDragon, Bubble)
// ============================================================================
let barnsleyPts = null;
function getBarnsleyPoints() {
  if (barnsleyPts) return barnsleyPts;
  const N = 16000;
  const xy = new Float32Array(N * 2);
  let x = 0, y = 0;
  for (let i = 0; i < N; i++) {
    const r = Math.random();
    let nx, ny;
    if (r < 0.01) {
      nx = 0;
      ny = 0.16 * y;
    } else if (r < 0.86) {
      nx = 0.85 * x + 0.04 * y;
      ny = -0.04 * x + 0.85 * y + 1.6;
    } else if (r < 0.93) {
      nx = 0.2 * x - 0.26 * y;
      ny = 0.23 * x + 0.22 * y + 1.6;
    } else {
      nx = -0.15 * x + 0.28 * y;
      ny = 0.26 * x + 0.24 * y + 0.44;
    }
    x = nx;
    y = ny;
    xy[i * 2] = x;
    xy[i * 2 + 1] = y;
  }
  barnsleyPts = xy;
  return xy;
}

function renderBarnsley(ctx, st, cx, cy, isPaper) {
  const pts = getBarnsleyPoints();
  const total = pts.length / 2;
  const progress = st.phase === 'reveal' ? 1 : Math.max(0.03, (st.folds + st.frac) / Math.max(1, st.maxFolds || 10));
  const count = Math.floor(total * progress);
  const scale = 82;
  const baseY = cy + 430;

  ctx.save();
  ctx.fillStyle = isPaper ? '#2d6b4a' : '#4ade80';
  for (let i = 0; i < count; i++) {
    const px = cx + pts[i * 2] * scale;
    const py = baseY - pts[i * 2 + 1] * scale;
    ctx.fillRect(px, py, 2.6, 2.6);
  }
  ctx.restore();
}

function renderPythagorasTree(ctx, st, t, cx, cy, isPaper) {
  const maxD = Math.min(10, st.folds || 1);
  const frac = easeInOutCubic(st.frac);
  const palette = getPalette(isPaper);
  const lean = 0.65 + (st.phase === 'reveal' ? Math.sin(t * 1.4) * 0.12 : 0);

  ctx.save();
  const drawSquare = (x, y, size, angle, depth) => {
    if (depth > maxD) return;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(angle);
    ctx.fillStyle = palette[depth % palette.length];
    ctx.fillRect(0, -size, size, size);

    if (depth < maxD) {
      const a1 = lean;
      const s1 = size * Math.cos(a1);
      const s2 = size * Math.sin(a1);
      const g = depth === maxD - 1 && frac > 0.01 ? frac : 1;
      drawSquare(0, -size, s1 * g, -a1, depth + 1);
      drawSquare(s1 * Math.cos(a1) * Math.cos(a1), -size - s1 * Math.sin(a1) * Math.cos(a1), s2 * g, Math.PI / 2 - a1, depth + 1);
    }
    ctx.restore();
  };

  drawSquare(cx - 65, cy + 360, 130, 0, 0);
  ctx.restore();
}

function renderCarpetOrMenger(ctx, id, st, cx, cy, isPaper) {
  const maxD = id === 'menger_2d' ? Math.min(4, st.folds || 1) : Math.min(5, st.folds || 1);
  const size = 720;
  const bg = isPaper ? '#f2ede1' : '#05060b';
  const fg = isPaper ? '#1e4a6b' : '#38bdf8';

  ctx.save();
  ctx.fillStyle = fg;
  ctx.fillRect(cx - size / 2, cy - size / 2, size, size);

  const punch = (x, y, s, d) => {
    if (d === 0) return;
    const ns = s / 3;
    ctx.fillStyle = bg;
    ctx.fillRect(x + ns, y + ns, ns, ns);
    if (id === 'menger_2d') {
      ctx.strokeStyle = isPaper ? 'rgba(168,36,36,0.4)' : 'rgba(45,212,191,0.5)';
      ctx.lineWidth = Math.max(1, ns * 0.04);
      ctx.strokeRect(x + ns, y + ns, ns, ns);
    }
    if (d > 1) {
      for (let i = 0; i < 3; i++) {
        for (let j = 0; j < 3; j++) {
          if (i === 1 && j === 1) continue;
          punch(x + i * ns, y + j * ns, ns, d - 1);
        }
      }
    }
  };
  punch(cx - size / 2, cy - size / 2, size, maxD);
  ctx.restore();
}

function renderApollonianOrBubbles(ctx, id, st, cx, cy, isPaper) {
  const maxD = Math.min(6, st.folds || 2);
  const palette = getPalette(isPaper);
  ctx.save();
  ctx.lineWidth = 2.4;

  const drawCircle = (x, y, r, d) => {
    if (r < 2.2 || d > maxD) return;
    ctx.strokeStyle = palette[d % palette.length];
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.stroke();

    if (id === 'ford_circles') {
      const nr = r * 0.46;
      const dist = r - nr;
      for (let k = 0; k < 3; k++) {
        const a = (k * 2 * Math.PI) / 3 - Math.PI / 2 + d * 0.35;
        drawCircle(x + Math.cos(a) * dist, y + Math.sin(a) * dist, nr, d + 1);
      }
    } else {
      // Nested Apollonian-style twin & quad tangent circles
      const nr = r * 0.5;
      drawCircle(x - nr, y, nr, d + 1);
      drawCircle(x + nr, y, nr, d + 1);
      if (d < maxD - 1) {
        const sr = r * 0.3333;
        drawCircle(x, y - r + sr, sr, d + 2);
        drawCircle(x, y + r - sr, sr, d + 2);
      }
    }
  };

  drawCircle(cx, cy, 385, 0);
  ctx.restore();
}

function renderCantor(ctx, st, cx, cy, isPaper) {
  const maxD = Math.min(9, st.folds || 1);
  const palette = getPalette(isPaper);
  const totalW = 780;
  const rowH = 54;
  const startY = cy - (maxD * rowH) / 2;

  ctx.save();
  const drawBar = (x, w, d) => {
    if (d > maxD || w < 1) return;
    ctx.fillStyle = palette[d % palette.length];
    ctx.fillRect(x, startY + d * rowH, w, 26);
    drawBar(x, w / 3, d + 1);
    drawBar(x + (2 * w) / 3, w / 3, d + 1);
  };
  drawBar(cx - totalW / 2, totalW, 0);
  ctx.restore();
}

function renderTwinDragon(ctx, st, cx, cy, isPaper) {
  const folds = Math.min(13, st.folds || 1);
  const flow = smoothFlow(st.frac);
  const { xy, count } = buildDragonTyped(folds, flow);
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < count; i++) {
    const x = xy[i * 2], y = xy[i * 2 + 1];
    if (x < minX) minX = x; if (x > maxX) maxX = x;
    if (y < minY) minY = y; if (y > maxY) maxY = y;
  }
  const scale = Math.min(680 / Math.max(0.5, maxX - minX), 680 / Math.max(0.5, maxY - minY)) * 0.85;
  const lineW = Math.max(2.0, Math.min(20, 20 * Math.pow(0.80, folds + flow)));
  const cols = isPaper ? ['#9e2424', '#1e4a6b'] : ['#f43f5e', '#38bdf8'];

  for (let k = 0; k < 2; k++) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(k * Math.PI);
    ctx.strokeStyle = cols[k];
    ctx.lineWidth = lineW;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    const ox = -xy[0] * scale;
    const oy = -xy[1] * scale;
    ctx.moveTo(ox + xy[0] * scale, oy + xy[1] * scale);
    for (let i = 1; i < count; i++) {
      ctx.lineTo(ox + xy[i * 2] * scale, oy + xy[i * 2 + 1] * scale);
    }
    ctx.stroke();
    ctx.restore();
  }
}

// ============================================================================
// 5. CHAOS ATTRACTORS & HARMONIC MANDALAS (Lorenz, Clifford, Maurer, Spirograph)
// ============================================================================
let lorenzPts = null;
function getLorenzPoints() {
  if (lorenzPts) return lorenzPts;
  const N = 3600;
  const pts = new Float32Array(N * 3);
  let x = 0.1, y = 0, z = 0;
  const dt = 0.0065;
  for (let i = 0; i < N; i++) {
    const dx = 10 * (y - x);
    const dy = x * (28 - z) - y;
    const dz = x * y - (8 / 3) * z;
    x += dx * dt;
    y += dy * dt;
    z += dz * dt;
    pts[i * 3] = x;
    pts[i * 3 + 1] = y;
    pts[i * 3 + 2] = z - 24;
  }
  lorenzPts = pts;
  return pts;
}

let cliffordPts = null;
function getCliffordPoints() {
  if (cliffordPts) return cliffordPts;
  const N = 18000;
  const xy = new Float32Array(N * 2);
  let x = 0.1, y = 0.1;
  const a = -1.4, b = 1.6, c = 1.0, d = 0.7;
  for (let i = 0; i < N; i++) {
    const nx = Math.sin(a * y) + c * Math.cos(a * x);
    const ny = Math.sin(b * x) + d * Math.cos(b * y);
    x = nx;
    y = ny;
    xy[i * 2] = x;
    xy[i * 2 + 1] = y;
  }
  cliffordPts = xy;
  return xy;
}

function renderAttractorsAndRoses(ctx, id, st, t, cx, cy, isPaper) {
  const progress =
    st.phase === 'reveal'
      ? 1
      : Math.max(0.04, (st.folds + easeInOutCubic(st.frac)) / Math.max(1, st.maxFolds || 10));
  const palette = getPalette(isPaper);

  if (id === 'lorenz') {
    const pts = getLorenzPoints();
    const total = pts.length / 3;
    const count = Math.max(10, Math.floor(total * progress));
    const rotY = st.phase === 'reveal' ? (t - 10) * 0.35 : progress * 0.8;
    const cosR = Math.cos(rotY);
    const sinR = Math.sin(rotY);
    const scale = 15.5;

    ctx.save();
    ctx.lineWidth = 2.4;
    const chunks = 6;
    const cLen = Math.floor(count / chunks);
    for (let c = 0; c < chunks; c++) {
      const s = c * cLen;
      const e = c === chunks - 1 ? count : (c + 1) * cLen + 1;
      if (e - s < 2) continue;
      ctx.strokeStyle = palette[c % palette.length];
      ctx.beginPath();
      for (let i = s; i < e; i++) {
        const px3 = pts[i * 3];
        const pz3 = pts[i * 3 + 2];
        const rx = px3 * cosR - pz3 * sinR;
        const sx = cx + rx * scale;
        const sy = cy - pts[i * 3 + 1] * scale * 0.85 - pz3 * 4;
        if (i === s) ctx.moveTo(sx, sy);
        else ctx.lineTo(sx, sy);
      }
      ctx.stroke();
    }
    ctx.restore();
  } else if (id === 'clifford') {
    const pts = getCliffordPoints();
    const total = pts.length / 2;
    const count = Math.floor(total * progress);
    const scale = 165;
    ctx.save();
    ctx.fillStyle = isPaper ? 'rgba(30, 74, 107, 0.45)' : 'rgba(56, 189, 248, 0.45)';
    for (let i = 0; i < count; i++) {
      ctx.fillRect(cx + pts[i * 2] * scale, cy + pts[i * 2 + 1] * scale, 2.3, 2.3);
    }
    ctx.restore();
  } else if (id === 'maurer') {
    const n = 6;
    const d = 71;
    const steps = 360;
    const count = Math.max(2, Math.floor(steps * progress));
    const R = 395;
    ctx.save();
    ctx.strokeStyle = isPaper ? '#9e2424' : '#f472b6';
    ctx.lineWidth = 2.0;
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const k = (i * d * Math.PI) / 180;
      const r = R * Math.sin(n * k);
      const x = cx + r * Math.cos(k);
      const y = cy + r * Math.sin(k);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  } else {
    // Hypotrochoid Mandala
    const R = 210, r = 65, dist = 165;
    const maxTheta = Math.PI * 26;
    const steps = 900;
    const count = Math.max(2, Math.floor(steps * progress));
    ctx.save();
    ctx.strokeStyle = isPaper ? '#5d407a' : '#2dd4bf';
    ctx.lineWidth = 2.4;
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const th = (i / steps) * maxTheta;
      const x = cx + (R - r) * Math.cos(th) + dist * Math.cos(((R - r) / r) * th);
      const y = cy + (R - r) * Math.sin(th) - dist * Math.sin(((R - r) / r) * th);
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();
  }
}

/**
 * Dispatcher for all 25 extra fractal types. Returns true if handled.
 */
export function renderExtraFractal(ctx, bp, st, t, cx, cy, isPaper) {
  const id = bp.fractalId;
  if (id === 'mandelbrot' || id === 'julia' || id === 'burning_ship' || id === 'tricorn') {
    renderEscapeFractal(ctx, id, { ...st, maxFolds: bp.maxFolds }, t, cx, cy, isPaper);
    return true;
  }
  if (LSYSTEM_DEFS[id]) {
    renderLSystem(ctx, id, { ...st, maxFolds: bp.maxFolds }, cx, cy, isPaper);
    return true;
  }
  if (id === 'vicsek' || id === 'hex_flake' || id === 'penrose_star') {
    renderPolyCluster(ctx, id, st, cx, cy, isPaper);
    return true;
  }
  if (id === 'barnsley') {
    renderBarnsley(ctx, { ...st, maxFolds: bp.maxFolds }, cx, cy, isPaper);
    return true;
  }
  if (id === 'pythagoras') {
    renderPythagorasTree(ctx, st, t, cx, cy, isPaper);
    return true;
  }
  if (id === 'carpet' || id === 'menger_2d') {
    renderCarpetOrMenger(ctx, id, st, cx, cy, isPaper);
    return true;
  }
  if (id === 'apollonian' || id === 'ford_circles') {
    renderApollonianOrBubbles(ctx, id, st, cx, cy, isPaper);
    return true;
  }
  if (id === 'cantor') {
    renderCantor(ctx, st, cx, cy, isPaper);
    return true;
  }
  if (id === 'twindragon') {
    renderTwinDragon(ctx, st, cx, cy, isPaper);
    return true;
  }
  if (id === 'lorenz' || id === 'clifford' || id === 'maurer' || id === 'spirograph') {
    renderAttractorsAndRoses(ctx, id, { ...st, maxFolds: bp.maxFolds }, t, cx, cy, isPaper);
    return true;
  }
  return false;
}

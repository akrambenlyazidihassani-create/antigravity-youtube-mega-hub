import * as THREE from 'three';
import { mulberry32, hashString } from '../prng.js';

const texCache = new Map();

function shiftHex(hex, amt) {
  const c = new THREE.Color(hex);
  const hsl = {};
  c.getHSL(hsl);
  hsl.l = Math.max(0.02, Math.min(0.98, hsl.l + amt));
  c.setHSL(hsl.h, hsl.s, hsl.l);
  return `#${c.getHexString()}`;
}

/**
 * Generates a hand-painted procedural Canvas2D texture with:
 * 1) Base fill
 * 2) 400-900 semi-transparent elliptical brush dabs
 * 3) Pattern layer (panels, cinder, checker, stripes, rivets, strata)
 * 4) Edge grime / AO
 * 5) Optional hand-wobbly ink cracks/seams
 */
export function createPaintedTexture({
  key = 'default',
  size = 512,
  baseColor = '#5b7285',
  pattern = 'panels',
  patternColor = '#3a4a58',
  accentColor = '#f28a2e',
  dabs = 550,
  inkLines = true,
  repeat = [1, 1],
} = {}) {
  const cacheKey = `${key}|${size}|${baseColor}|${pattern}|${patternColor}|${accentColor}|${dabs}|${inkLines}`;
  if (texCache.has(cacheKey)) {
    const t = texCache.get(cacheKey);
    t.repeat.set(repeat[0], repeat[1]);
    return t;
  }

  const rng = mulberry32(hashString(cacheKey));
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  // 1. Base fill
  ctx.fillStyle = baseColor;
  ctx.fillRect(0, 0, size, size);

  // 2. Pattern base (for checker or hazard stripes)
  if (pattern === 'checker') {
    const cells = 4;
    const step = size / cells;
    for (let y = 0; y < cells; y++) {
      for (let x = 0; x < cells; x++) {
        ctx.fillStyle = (x + y) % 2 === 0 ? baseColor : patternColor;
        ctx.fillRect(x * step, y * step, step, step);
      }
    }
  } else if (pattern === 'hazard') {
    ctx.fillStyle = baseColor;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = patternColor;
    const stripeW = size / 8;
    ctx.save();
    ctx.translate(size / 2, size / 2);
    ctx.rotate(-Math.PI / 4);
    for (let x = -size * 1.5; x < size * 1.5; x += stripeW * 2) {
      ctx.fillRect(x, -size * 1.5, stripeW, size * 3);
    }
    ctx.restore();
  } else if (pattern === 'deck-grate') {
    const step = size / 8;
    ctx.fillStyle = patternColor;
    for (let y = 0; y < size; y += step) {
      for (let x = 0; x < size; x += step) {
        ctx.beginPath();
        ctx.ellipse(x + step * 0.5, y + step * 0.5, step * 0.22, step * 0.08, Math.PI / 4, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  // 3. Hand-painted brush dabs (mottling)
  for (let i = 0; i < dabs; i++) {
    const x = rng() * size;
    const y = rng() * size;
    const rx = (0.02 + rng() * 0.09) * size;
    const ry = rx * (0.3 + rng() * 0.5);
    const rot = rng() * Math.PI;
    const delta = (rng() - 0.5) * 0.14;
    ctx.save();
    ctx.translate(x, y);
    ctx.rotate(rot);
    ctx.globalAlpha = 0.04 + rng() * 0.07;
    ctx.fillStyle = shiftHex(baseColor, delta);
    ctx.beginPath();
    ctx.ellipse(0, 0, rx, ry, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }
  ctx.globalAlpha = 1;

  // 4. Panel seams, rivets, cinder blocks
  if (pattern === 'panels' || pattern === 'hull') {
    const cols = pattern === 'hull' ? 2 : 3;
    const rows = pattern === 'hull' ? 2 : 3;
    const cw = size / cols;
    const ch = size / rows;
    ctx.strokeStyle = 'rgba(35, 26, 23, 0.42)';
    ctx.lineWidth = Math.max(2, size * 0.0055);
    for (let i = 0; i <= cols; i++) {
      ctx.beginPath();
      ctx.moveTo(i * cw, 0);
      ctx.lineTo(i * cw, size);
      ctx.stroke();
    }
    for (let j = 0; j <= rows; j++) {
      ctx.beginPath();
      ctx.moveTo(0, j * ch);
      ctx.lineTo(size, j * ch);
      ctx.stroke();
    }
    // Rivets
    for (let i = 0; i < cols; i++) {
      for (let j = 0; j < rows; j++) {
        const x0 = i * cw;
        const y0 = j * ch;
        const pad = size * 0.025;
        const pts = [
          [x0 + pad, y0 + pad],
          [x0 + cw - pad, y0 + pad],
          [x0 + pad, y0 + ch - pad],
          [x0 + cw - pad, y0 + ch - pad],
        ];
        for (const [rx, ry] of pts) {
          ctx.fillStyle = 'rgba(255,255,255,0.22)';
          ctx.beginPath();
          ctx.arc(rx - 1, ry - 1, size * 0.009, 0, Math.PI * 2);
          ctx.fill();
          ctx.fillStyle = 'rgba(35,26,23,0.45)';
          ctx.beginPath();
          ctx.arc(rx + 1, ry + 1, size * 0.009, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    }
  } else if (pattern === 'cinder') {
    const rows = 8;
    const cols = 4;
    const rh = size / rows;
    const cw = size / cols;
    ctx.strokeStyle = 'rgba(35,26,23,0.26)';
    ctx.lineWidth = Math.max(2, size * 0.004);
    for (let r = 0; r < rows; r++) {
      const y = r * rh;
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(size, y);
      ctx.stroke();
      const offset = (r % 2) * (cw * 0.5);
      for (let c = 0; c <= cols; c++) {
        const x = (c * cw + offset) % size;
        ctx.beginPath();
        ctx.moveTo(x, y);
        ctx.lineTo(x, y + rh);
        ctx.stroke();
      }
    }
  }

  // 5. Grime / AO gradient at bottom and corners
  const grad = ctx.createLinearGradient(0, size * 0.65, 0, size);
  grad.addColorStop(0, 'rgba(20, 18, 24, 0)');
  grad.addColorStop(1, 'rgba(20, 18, 24, 0.28)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);

  // 6. Occasional wobbly ink scuff/crack lines
  if (inkLines) {
    ctx.strokeStyle = 'rgba(35, 26, 23, 0.35)';
    ctx.lineWidth = Math.max(1.5, size * 0.003);
    for (let k = 0; k < 6; k++) {
      let x = rng() * size;
      let y = rng() * size;
      ctx.beginPath();
      ctx.moveTo(x, y);
      for (let s = 0; s < 5; s++) {
        x += (rng() - 0.5) * size * 0.08;
        y += (rng() - 0.5) * size * 0.08;
        ctx.lineTo(x, y);
      }
      ctx.stroke();
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat[0], repeat[1]);
  tex.anisotropy = 4;
  texCache.set(cacheKey, tex);
  return tex;
}

export function createPaintedMaterial(opts = {}) {
  const map = createPaintedTexture(opts);
  return new THREE.MeshStandardMaterial({
    map,
    roughness: opts.roughness ?? 0.72,
    metalness: opts.metalness ?? 0.14,
  });
}

/**
 * Creates a crisp readable 3D in-world sign texture (never a 2D overlay).
 */
export function createSignTexture({
  title = 'DANGER',
  subtitle = 'DO NOT OPEN',
  bg = '#c92a2a',
  border = '#231a17',
  fg = '#fff8eb',
  accent = '#ffd84a',
  width = 512,
  height = 256,
} = {}) {
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, width, height);

  // Subtle painted mottling on sign
  const rng = mulberry32(hashString(title + subtitle));
  for (let i = 0; i < 60; i++) {
    ctx.fillStyle = rng() > 0.5 ? 'rgba(255,255,255,0.04)' : 'rgba(0,0,0,0.06)';
    ctx.fillRect(rng() * width, rng() * height, 30 + rng() * 60, 10 + rng() * 30);
  }

  // Border
  ctx.strokeStyle = border;
  ctx.lineWidth = 14;
  ctx.strokeRect(10, 10, width - 20, height - 20);

  // Header bar
  ctx.fillStyle = accent;
  ctx.fillRect(24, 24, width - 48, height * 0.34);

  const isAr = /[\u0600-\u06FF]/.test(title + subtitle);
  ctx.direction = isAr ? 'rtl' : 'ltr';
  const signFont = isAr ? '"Tahoma", "Segoe UI", Arial, sans-serif' : '"Poppins", Arial, sans-serif';

  ctx.fillStyle = '#231a17';
  ctx.font = `800 ${isAr ? 40 : 44}px ${signFont}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(title, width / 2, 24 + height * 0.17);

  ctx.fillStyle = fg;
  ctx.font = `800 ${isAr ? 42 : 48}px ${signFont}`;
  ctx.fillText(subtitle, width / 2, height * 0.72);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

/**
 * Selective inverted-hull outline for hero props ONLY (not background walls).
 * Supports the 1-of-1 "ink boil" (subtle jitter every 3 frames).
 */
export function addHeroOutline(mesh, scale = 1.035, opacity = 0.85) {
  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x231a17,
    side: THREE.BackSide,
    transparent: opacity < 1,
    opacity,
  });
  const outline = new THREE.Mesh(mesh.geometry, outlineMat);
  outline.scale.setScalar(scale);
  outline.userData.isInkBoilOutline = true;
  outline.userData.baseScale = scale;
  mesh.add(outline);
  return outline;
}

/**
 * Updates 1-frame ink boil jitter every 3 frames on all hero prop outlines.
 */
export function updateInkBoil(root, frameIndex) {
  const step = Math.floor(frameIndex / 3);
  root.traverse((obj) => {
    if (obj.userData && obj.userData.isInkBoilOutline) {
      const rng = mulberry32((step * 7919 + obj.id * 104729) >>> 0);
      const base = obj.userData.baseScale || 1.035;
      const j = (rng() - 0.5) * 0.012;
      obj.scale.set(base + j, base - j * 0.8, base + j * 0.5);
    }
  });
}

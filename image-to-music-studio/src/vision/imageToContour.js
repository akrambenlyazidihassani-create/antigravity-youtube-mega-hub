/**
 * Universal SVG & Raster Image (PNG/JPG/WEBP) -> Normalized Closed Contour [(x, y)] Extractor
 * Plus built-in iconic SVG silhouettes (Cristiano Ronaldo SIUUU, Messi, Eiffel Tower, etc.).
 */

/**
 * Resamples an array of {x, y} points to exact count N by arc length and normalizes to [-0.88, 0.88].
 */
export function normalizeContour(rawPts, numPoints = 256) {
  if (!rawPts || rawPts.length < 3) {
    // Fallback circle
    return Array.from({ length: numPoints }, (_, i) => {
      const a = (i / numPoints) * Math.PI * 2;
      return { x: Math.cos(a) * 0.7, y: Math.sin(a) * 0.7 };
    });
  }

  // Compute cumulative arc length (closed loop)
  const pts = [...rawPts, rawPts[0]];
  const cumLen = [0];
  for (let i = 1; i < pts.length; i++) {
    const dx = pts[i].x - pts[i - 1].x;
    const dy = pts[i].y - pts[i - 1].y;
    cumLen.push(cumLen[i - 1] + Math.hypot(dx, dy));
  }
  const totalLen = cumLen[cumLen.length - 1] || 1;

  const resampled = [];
  let seg = 0;
  for (let i = 0; i < numPoints; i++) {
    const target = (i / numPoints) * totalLen;
    while (seg < cumLen.length - 2 && cumLen[seg + 1] < target) seg++;
    const segLen = cumLen[seg + 1] - cumLen[seg] || 1;
    const u = (target - cumLen[seg]) / segLen;
    resampled.push({
      x: pts[seg].x + (pts[seg + 1].x - pts[seg].x) * u,
      y: pts[seg].y + (pts[seg + 1].y - pts[seg].y) * u,
    });
  }

  // Center and scale to [-0.85, 0.85]
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (const p of resampled) {
    if (p.x < minX) minX = p.x;
    if (p.x > maxX) maxX = p.x;
    if (p.y < minY) minY = p.y;
    if (p.y > maxY) maxY = p.y;
  }
  const cx = (minX + maxX) * 0.5;
  const cy = (minY + maxY) * 0.5;
  const scale = Math.max(maxX - minX, maxY - minY) * 0.5 || 1;

  return resampled.map((p) => ({
    x: ((p.x - cx) / scale) * 0.86,
    y: ((p.y - cy) / scale) * 0.86,
  }));
}

/**
 * 12 High-Detail Single-Line Celebrity Portrait SVGs (from public/portraits/*.svg).
 */
export const SVG_PORTRAITS = [
  { id: 'cristiano_ronaldo', name: 'Cristiano Ronaldo', shortName: 'Cristiano Ronaldo', emoji: '⚽', file: '/portraits/cristiano_ronaldo.svg', bpm: 132, keyName: 'A minor', rootMidi: 57 },
  { id: 'lionel_messi', name: 'Lionel Messi', shortName: 'Lionel Messi', emoji: '🐐', file: '/portraits/lionel_messi.svg', bpm: 126, keyName: 'D minor', rootMidi: 50 },
  { id: 'achraf_hakimi', name: 'Achraf Hakimi', shortName: 'Achraf Hakimi', emoji: '🇲🇦', file: '/portraits/achraf_hakimi.svg', bpm: 136, keyName: 'E Phrygian', rootMidi: 52 },
  { id: 'yassine_bounou', name: 'Yassine Bounou', shortName: 'Yassine Bounou', emoji: '🧤', file: '/portraits/yassine_bounou.svg', bpm: 128, keyName: 'F# minor', rootMidi: 54 },
  { id: 'kylian_mbappe', name: 'Kylian Mbappé', shortName: 'Kylian Mbappé', emoji: '⚡', file: '/portraits/kylian_mbappe.svg', bpm: 140, keyName: 'G minor', rootMidi: 55 },
  { id: 'mohamed_salah', name: 'Mohamed Salah', shortName: 'Mohamed Salah', emoji: '👑', file: '/portraits/mohamed_salah.svg', bpm: 130, keyName: 'E minor', rootMidi: 52 },
  { id: 'zinedine_zidane', name: 'Zinedine Zidane', shortName: 'Zinedine Zidane', emoji: '🏆', file: '/portraits/zinedine_zidane.svg', bpm: 124, keyName: 'C minor', rootMidi: 48 },
  { id: 'albert_einstein', name: 'Albert Einstein', shortName: 'Albert Einstein', emoji: '🧠', file: '/portraits/albert_einstein.svg', bpm: 122, keyName: 'D minor', rootMidi: 50 },
  { id: 'nikola_tesla', name: 'Nikola Tesla', shortName: 'Nikola Tesla', emoji: '⚡', file: '/portraits/nikola_tesla.svg', bpm: 134, keyName: 'E minor', rootMidi: 52 },
  { id: 'elon_musk', name: 'Elon Musk', shortName: 'Elon Musk', emoji: '🚀', file: '/portraits/elon_musk.svg', bpm: 128, keyName: 'A minor', rootMidi: 57 },
  { id: 'magnus_carlsen', name: 'Magnus Carlsen', shortName: 'Magnus Carlsen', emoji: '♟️', file: '/portraits/magnus_carlsen.svg', bpm: 120, keyName: 'B minor', rootMidi: 59 },
  { id: 'hikaru_nakamura', name: 'Hikaru Nakamura', shortName: 'Hikaru Nakamura', emoji: '♛', file: '/portraits/hikaru_nakamura.svg', bpm: 144, keyName: 'F minor', rootMidi: 53 },
];

/**
 * Built-in iconic vector silhouettes (clean normalized closed contours).
 */
export const VECTOR_PRESETS = [
  {
    id: 'ronaldo-siuuu',
    name: 'Cristiano Ronaldo (SIUUU)',
    shortName: 'Cristiano Ronaldo',
    emoji: '⚽',
    bpm: 132,
    keyName: 'A minor',
    rootMidi: 57,
    // Iconic CR7 SIUUU celebration silhouette (head, wide muscular arms flung back-down, athletic V-stance legs)
    points: [
      // Top of hair & head
      [0, -96], [8, -94], [13, -86], [12, -74], [7, -66],
      // Right neck & shoulder -> right arm thrown wide & down-outward (SIUUU!)
      [10, -58], [26, -52], [48, -38], [68, -20], [82, -6], [86, 4], [78, 10],
      [68, 4], [52, -10], [34, -22], [24, -26],
      // Right torso & shorts
      [21, -8], [22, 12], [26, 28],
      // Right leg in wide athletic power stance
      [34, 48], [44, 72], [50, 92], [58, 98], [40, 100], [32, 92],
      [24, 68], [14, 44], [4, 28],
      // Center crotch -> left leg in wide power stance
      [-4, 28], [-14, 44], [-24, 68], [-32, 92], [-40, 100], [-58, 98], [-50, 92],
      [-44, 72], [-34, 48],
      // Left shorts & torso
      [-26, 28], [-22, 12], [-21, -8],
      // Left arm thrown wide & down-outward
      [-24, -26], [-34, -22], [-52, -10], [-68, 4], [-78, 10], [-86, 4], [-82, -6],
      [-68, -20], [-48, -38], [-26, -52], [-10, -58],
      // Left neck & head
      [-7, -66], [-12, -74], [-13, -86], [-8, -94],
    ].map(([x, y]) => ({ x, y })),
  },
  {
    id: 'messi-sky',
    name: 'Lionel Messi (Arms Up)',
    shortName: 'Lionel Messi',
    emoji: '🐐',
    bpm: 126,
    keyName: 'D minor',
    rootMidi: 50,
    // Iconic Messi pointing both hands to the sky celebration
    points: [
      [0, -76], [9, -73], [12, -62], [8, -50],
      // Right shoulder -> arm raised high pointing to the sky
      [18, -46], [30, -64], [38, -88], [42, -104], [48, -102], [44, -80], [36, -52], [24, -32],
      // Right torso & shorts
      [20, -10], [22, 16], [24, 34],
      // Right leg
      [22, 62], [24, 92], [32, 98], [14, 100], [10, 88], [8, 56], [2, 34],
      // Left leg
      [-2, 34], [-8, 56], [-10, 88], [-14, 100], [-32, 98], [-24, 92], [-22, 62],
      // Left shorts & torso
      [-24, 34], [-22, 16], [-20, -10],
      // Left arm raised high pointing to the sky
      [-24, -32], [-36, -52], [-44, -80], [-48, -102], [-42, -104], [-38, -88], [-30, -64], [-18, -46],
      // Left head
      [-8, -50], [-12, -62], [-9, -73],
    ].map(([x, y]) => ({ x, y })),
  },
  {
    id: 'eiffel-tower',
    name: 'Eiffel Tower (Paris)',
    shortName: 'the Eiffel Tower',
    emoji: '🗼',
    bpm: 124,
    keyName: 'E minor',
    rootMidi: 52,
    points: [
      [0, -100], [3, -86], [5, -62], [9, -30], [15, -16], [20, -16], [20, -10],
      [16, -10], [24, 24], [34, 24], [34, 32], [28, 32], [42, 68], [62, 96],
      [38, 96], [28, 72], [16, 56], [0, 50], [-16, 56], [-28, 72], [-38, 96],
      [-62, 96], [-42, 68], [-28, 32], [-34, 32], [-34, 24], [-24, 24], [-16, -10],
      [-20, -10], [-20, -16], [-15, -16], [-9, -30], [-5, -62], [-3, -86],
    ].map(([x, y]) => ({ x, y })),
  },
  {
    id: 'cyber-heart',
    name: 'Parametric Heart',
    shortName: 'a Heart Equation',
    emoji: '❤️',
    bpm: 128,
    keyName: 'F# minor',
    rootMidi: 54,
    points: Array.from({ length: 128 }, (_, i) => {
      const t = (i / 128) * Math.PI * 2;
      const x = 16 * Math.pow(Math.sin(t), 3);
      const y = -(13 * Math.cos(t) - 5 * Math.cos(2 * t) - 2 * Math.cos(3 * t) - Math.cos(4 * t));
      return { x, y };
    }),
  },
  {
    id: 'lightning-bolt',
    name: 'High-Voltage Bolt',
    shortName: 'a Lightning Bolt',
    emoji: '⚡',
    bpm: 140,
    keyName: 'E Phrygian',
    rootMidi: 52,
    points: [
      [14, -96], [-44, 6], [-4, 6], [-22, 96], [48, -16], [6, -16],
    ].map(([x, y]) => ({ x, y })),
  },
];

/**
 * Extracts a normalized 256-point closed contour from ANY uploaded .SVG text.
 */
export function extractContourFromSvgText(svgText, numPoints = 256) {
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgText, 'image/svg+xml');
  const svgEl = doc.querySelector('svg');
  if (!svgEl) throw new Error('Invalid SVG file');

  // Mount temporarily off-screen so SVGGeometryElement.getTotalLength() works accurately
  const host = document.createElement('div');
  host.style.cssText = 'position:fixed;left:-99999px;top:-99999px;width:500px;height:500px;opacity:0;pointer-events:none;';
  const clone = document.importNode(svgEl, true);
  host.appendChild(clone);
  document.body.appendChild(host);

  try {
    const shapes = Array.from(clone.querySelectorAll('path, polygon, polyline, circle, ellipse, rect'));
    const valid = shapes
      .map((el) => {
        try {
          const len = typeof el.getTotalLength === 'function' ? el.getTotalLength() : 0;
          return { el, len };
        } catch {
          return { el, len: 0 };
        }
      })
      .filter((s) => s.len > 2)
      .sort((a, b) => b.len - a.len);

    if (valid.length === 0) throw new Error('No vector paths found in SVG');

    // Take up to top 6 longest paths weighted by length
    const topShapes = valid.slice(0, 6);
    const totalLen = topShapes.reduce((acc, s) => acc + s.len, 0);
    const rawPts = [];

    for (const s of topShapes) {
      const count = Math.max(12, Math.round((s.len / totalLen) * numPoints));
      for (let i = 0; i < count; i++) {
        const pt = s.el.getPointAtLength((i / count) * s.len);
        rawPts.push({ x: pt.x, y: pt.y });
      }
    }

    return normalizeContour(rawPts, numPoints);
  } finally {
    document.body.removeChild(host);
  }
}

/**
 * Extracts a normalized 256-point closed contour from ANY raster image (PNG, JPG, WEBP)
 * using Sobel edge detection + nearest-neighbor contour chaining + gentle smoothing.
 */
export async function extractContourFromImageFile(file, numPoints = 256) {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((resolve, reject) => {
      const el = new Image();
      el.onload = () => resolve(el);
      el.onerror = reject;
      el.src = url;
    });

    const size = 140;
    const canvas = document.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const ctx = canvas.getContext('2d');

    // Fit image centered on transparent/black canvas
    const scale = Math.min(size / img.width, size / img.height) * 0.88;
    const w = img.width * scale;
    const h = img.height * scale;
    ctx.clearRect(0, 0, size, size);
    ctx.drawImage(img, (size - w) / 2, (size - h) / 2, w, h);

    const { data } = ctx.getImageData(0, 0, size, size);
    const gray = new Float32Array(size * size);
    let hasTransparency = false;
    for (let i = 0; i < size * size; i++) {
      const a = data[i * 4 + 3];
      if (a < 220) hasTransparency = true;
      gray[i] = hasTransparency
        ? a / 255
        : (0.299 * data[i * 4] + 0.587 * data[i * 4 + 1] + 0.114 * data[i * 4 + 2]) / 255;
    }

    // Sobel gradient magnitude
    const mag = new Float32Array(size * size);
    let maxMag = 0;
    for (let y = 1; y < size - 1; y++) {
      for (let x = 1; x < size - 1; x++) {
        const tl = gray[(y - 1) * size + (x - 1)];
        const tc = gray[(y - 1) * size + x];
        const tr = gray[(y - 1) * size + (x + 1)];
        const ml = gray[y * size + (x - 1)];
        const mr = gray[y * size + (x + 1)];
        const bl = gray[(y + 1) * size + (x - 1)];
        const bc = gray[(y + 1) * size + x];
        const br = gray[(y + 1) * size + (x + 1)];
        const gx = -tl - 2 * ml - bl + tr + 2 * mr + br;
        const gy = -tl - 2 * tc - tr + bl + 2 * bc + br;
        const m = Math.hypot(gx, gy);
        mag[y * size + x] = m;
        if (m > maxMag) maxMag = m;
      }
    }

    // Collect strongest edge pixels
    const threshold = maxMag * 0.24;
    const edgePts = [];
    for (let y = 2; y < size - 2; y++) {
      for (let x = 2; x < size - 2; x++) {
        if (mag[y * size + x] >= threshold) {
          edgePts.push({ x, y });
        }
      }
    }

    if (edgePts.length < 10) {
      throw new Error('Could not detect clear edges in this image.');
    }

    // Subsample if too dense so nearest-neighbor chaining is instant (< 20ms)
    const maxEdgePts = 900;
    const stride = Math.max(1, Math.floor(edgePts.length / maxEdgePts));
    const pool = edgePts.filter((_, i) => i % stride === 0);

    // Greedy nearest-neighbor contour ordering
    const visited = new Uint8Array(pool.length);
    const ordered = [pool[0]];
    visited[0] = 1;
    let cur = pool[0];

    for (let step = 1; step < pool.length; step++) {
      let bestIdx = -1;
      let bestDist = Infinity;
      for (let i = 0; i < pool.length; i++) {
        if (visited[i]) continue;
        const dx = pool[i].x - cur.x;
        const dy = pool[i].y - cur.y;
        const d = dx * dx + dy * dy;
        if (d < bestDist) {
          bestDist = d;
          bestIdx = i;
        }
      }
      if (bestIdx === -1) break;
      visited[bestIdx] = 1;
      cur = pool[bestIdx];
      ordered.push(cur);
    }

    // Light cyclic moving-average smoothing
    const smoothed = ordered.map((_, i) => {
      const p0 = ordered[(i - 1 + ordered.length) % ordered.length];
      const p1 = ordered[i];
      const p2 = ordered[(i + 1) % ordered.length];
      return {
        x: (p0.x + p1.x * 2 + p2.x) / 4,
        y: (p0.y + p1.y * 2 + p2.y) / 4,
      };
    });

    return normalizeContour(smoothed, numPoints);
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * Renders ANY word or sentence onto an offscreen canvas and traces its glowing contour
 * for Fourier epicycle lettering (supports 1 word or multi-word sentences).
 */
export function extractContourFromText(rawText, numPoints = 256) {
  const text = (rawText || 'MATH').trim().slice(0, 36) || 'MATH';
  const width = 260;
  const height = 140;
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, width, height);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';

  // Split long sentences cleanly into 2 lines
  const words = text.split(/\s+/);
  let lines = [text];
  if (text.length > 11 && words.length > 1) {
    const mid = Math.ceil(words.length / 2);
    lines = [words.slice(0, mid).join(' '), words.slice(mid).join(' ')];
  }

  // Auto-fit font size to canvas
  const longest = lines.reduce((a, b) => (a.length > b.length ? a : b), '');
  let fontSize = lines.length > 1 ? 44 : 68;
  ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, Arial, sans-serif`;
  while (ctx.measureText(longest).width > width * 0.88 && fontSize > 16) {
    fontSize -= 2;
    ctx.font = `900 ${fontSize}px system-ui, -apple-system, Segoe UI, Arial, sans-serif`;
  }

  if (lines.length === 1) {
    ctx.fillText(lines[0], width / 2, height / 2);
  } else {
    ctx.fillText(lines[0], width / 2, height * 0.34);
    ctx.fillText(lines[1], width / 2, height * 0.68);
  }

  const { data } = ctx.getImageData(0, 0, width, height);
  const edgePts = [];

  // Extract boundary pixels (alpha > 128 adjacent to alpha <= 128)
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const a = data[(y * width + x) * 4 + 3];
      if (a > 128) {
        const up = data[((y - 1) * width + x) * 4 + 3];
        const dn = data[((y + 1) * width + x) * 4 + 3];
        const lf = data[(y * width + (x - 1)) * 4 + 3];
        const rt = data[(y * width + (x + 1)) * 4 + 3];
        if (up <= 128 || dn <= 128 || lf <= 128 || rt <= 128) {
          edgePts.push({ x, y });
        }
      }
    }
  }

  if (edgePts.length < 10) {
    return normalizeContour(null, numPoints);
  }

  // Subsample to ~750 points for fast nearest-neighbor chaining
  const stride = Math.max(1, Math.floor(edgePts.length / 750));
  const pool = edgePts.filter((_, i) => i % stride === 0);

  const visited = new Uint8Array(pool.length);
  const ordered = [pool[0]];
  visited[0] = 1;
  let cur = pool[0];

  for (let step = 1; step < pool.length; step++) {
    let bestIdx = -1;
    let bestDist = Infinity;
    for (let i = 0; i < pool.length; i++) {
      if (visited[i]) continue;
      const dx = pool[i].x - cur.x;
      const dy = pool[i].y - cur.y;
      const d = dx * dx + dy * dy;
      if (d < bestDist) {
        bestDist = d;
        bestIdx = i;
      }
    }
    if (bestIdx === -1) break;
    visited[bestIdx] = 1;
    cur = pool[bestIdx];
    ordered.push(cur);
  }

  return normalizeContour(ordered, numPoints);
}

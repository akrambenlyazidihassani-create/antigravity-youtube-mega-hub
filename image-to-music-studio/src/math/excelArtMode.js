import { SAMPLE_RATE } from '../audio/imageSynth.js';

/**
 * Converts 0-based column index to Excel column letters (0->A, 25->Z, 26->AA, ...).
 */
export function colToExcelLetter(col) {
  let n = col + 1;
  let s = '';
  while (n > 0) {
    const rem = (n - 1) % 26;
    s = String.fromCharCode(65 + rem) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function rgbToHex(r, g, b) {
  const h = (v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return `#${h(r)}${h(g)}${h(b)}`.toUpperCase();
}

/**
 * Samples an uploaded Image File (PNG/JPG/WebP/SVG) into a cols x rows RGB grid
 * with crisp center-crop and slight saturation/contrast punch for Excel cell clarity.
 */
export function extractPixelGridFromImageFile(file, gridSize = 56) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const aspect = img.naturalWidth / Math.max(1, img.naturalHeight);
        let cols = gridSize;
        let rows = gridSize;
        if (aspect > 1.15) {
          rows = Math.max(24, Math.round(gridSize / Math.min(1.6, aspect)));
        } else if (aspect < 0.85) {
          cols = Math.max(24, Math.round(gridSize * Math.max(0.62, aspect)));
        }

        const off = document.createElement('canvas');
        off.width = cols;
        off.height = rows;
        const ctx = off.getContext('2d');
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, cols, rows);

        // Cover-fit crop so the subject fills the Excel grid cleanly
        const scale = Math.max(cols / img.naturalWidth, rows / img.naturalHeight);
        const dw = img.naturalWidth * scale;
        const dh = img.naturalHeight * scale;
        ctx.drawImage(img, (cols - dw) * 0.5, (rows - dh) * 0.5, dw, dh);

        const data = ctx.getImageData(0, 0, cols, rows).data;
        const pixels = new Array(cols * rows);
        for (let i = 0; i < cols * rows; i++) {
          const r = data[i * 4];
          const g = data[i * 4 + 1];
          const b = data[i * 4 + 2];
          pixels[i] = [r, g, b];
        }
        URL.revokeObjectURL(url);
        resolve({ cols, rows, pixels });
      } catch (err) {
        URL.revokeObjectURL(url);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error('Could not load image file'));
    };
    img.src = url;
  });
}

/**
 * Built-in procedural pixel-art presets so Excel Art looks awesome immediately before uploading!
 */
export function generatePresetPixelGrid(presetId = 'morocco', gridSize = 48) {
  const cols = gridSize;
  const rows = gridSize;
  const pixels = new Array(cols * rows);

  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      const u = (c + 0.5) / cols;
      const v = (r + 0.5) / rows;
      const dx = u - 0.5;
      const dy = v - 0.5;
      const dist = Math.hypot(dx, dy);
      let rgb = [245, 247, 250];

      if (presetId === 'morocco') {
        rgb = [193, 39, 45]; // Moroccan crimson red
        // Crisp 5-point green pentagram star in center
        const ang = Math.atan2(dy, dx);
        const pts = [];
        for (let i = 0; i < 5; i++) {
          const a = -Math.PI / 2 + (i * Math.PI * 2) / 5;
          pts.push([Math.cos(a) * 0.30, Math.sin(a) * 0.30]);
        }
        const segs = [[0, 2], [2, 4], [4, 1], [1, 3], [3, 0]];
        let minD = 99;
        for (const [i0, i1] of segs) {
          const [x1, y1] = pts[i0];
          const [x2, y2] = pts[i1];
          const l2 = (x2 - x1) ** 2 + (y2 - y1) ** 2;
          const t = Math.max(0, Math.min(1, ((dx - x1) * (x2 - x1) + (dy - y1) * (y2 - y1)) / l2));
          const px = x1 + t * (x2 - x1);
          const py = y1 + t * (y2 - y1);
          const d = Math.hypot(dx - px, dy - py);
          if (d < minD) minD = d;
        }
        if (minD < 0.024 && dist < 0.32) {
          rgb = [0, 98, 51]; // Moroccan emerald green
        }
      } else if (presetId === 'heart') {
        const hx = dx * 2.5;
        const hy = -dy * 2.5 + 0.15;
        const eq = Math.pow(hx * hx + hy * hy - 0.55, 3) - hx * hx * hy * hy * hy;
        if (eq <= 0) {
          const shade = Math.max(0, Math.min(1, 1 - dist * 1.4));
          rgb = [Math.round(180 + shade * 75), Math.round(20 + shade * 40), Math.round(60 + shade * 55)];
        } else {
          rgb = [18, 22, 34];
        }
      } else if (presetId === 'sunset') {
        if (v < 0.62) {
          const t = v / 0.62;
          rgb = [Math.round(28 + t * 220), Math.round(24 + t * 90), Math.round(88 + (1 - t) * 90)];
          if (Math.hypot(u - 0.5, v - 0.44) < 0.17) {
            rgb = [255, Math.round(215 - (v - 0.27) * 260), 64];
          }
        } else {
          const t = (v - 0.62) / 0.38;
          const shimmer = Math.abs(u - 0.5) < 0.18 * (1 - t * 0.4) && Math.sin(v * 65) > 0;
          rgb = shimmer ? [255, 196, 82] : [Math.round(16 + (1 - t) * 38), Math.round(32 + (1 - t) * 45), Math.round(78 + (1 - t) * 55)];
        }
      } else {
        // Vibrant pixel portrait / geometric prism
        const hue = ((Math.atan2(dy, dx) / (Math.PI * 2)) + 1 + dist) % 1;
        const h6 = hue * 6;
        const x = 1 - Math.abs((h6 % 2) - 1);
        let r1 = 0, g1 = 0, b1 = 0;
        if (h6 < 1) [r1, g1, b1] = [1, x, 0];
        else if (h6 < 2) [r1, g1, b1] = [x, 1, 0];
        else if (h6 < 3) [r1, g1, b1] = [0, 1, x];
        else if (h6 < 4) [r1, g1, b1] = [0, x, 1];
        else if (h6 < 5) [r1, g1, b1] = [x, 0, 1];
        else [r1, g1, b1] = [1, 0, x];
        rgb = [Math.round(r1 * 240), Math.round(g1 * 240), Math.round(b1 * 240)];
      }
      pixels[r * cols + c] = rgb;
    }
  }
  return { cols, rows, pixels };
}

/**
 * Computes the reveal order of cell indices [0..cols*rows-1] for the Excel painting animation.
 */
function buildPaintOrder(cols, rows, pixels, style = 'spiral') {
  const total = cols * rows;
  const indices = Array.from({ length: total }, (_, i) => i);

  if (style === 'scanline') {
    return indices;
  }

  if (style === 'color') {
    // Sort by quantized hue + brightness so Excel paints color-by-color!
    indices.sort((a, b) => {
      const [ra, ga, ba] = pixels[a];
      const [rb, gb, bb] = pixels[b];
      const ha = Math.atan2(Math.sqrt(3) * (ga - ba), 2 * ra - ga - ba);
      const hb = Math.atan2(Math.sqrt(3) * (gb - bb), 2 * rb - gb - bb);
      const qa = Math.round(ha * 2.5);
      const qb = Math.round(hb * 2.5);
      if (qa !== qb) return qa - qb;
      return (ra + ga + ba) - (rb + gb + bb);
    });
    return indices;
  }

  // Default: 'spiral' — radiates dramatically outward from the center of the spreadsheet!
  const cx = (cols - 1) * 0.5;
  const cy = (rows - 1) * 0.5;
  indices.sort((a, b) => {
    const ax = (a % cols) - cx;
    const ay = Math.floor(a / cols) - cy;
    const bx = (b % cols) - cx;
    const by = Math.floor(b / cols) - cy;
    const da = Math.hypot(ax, ay);
    const db = Math.hypot(bx, by);
    const ringA = Math.floor(da * 1.4);
    const ringB = Math.floor(db * 1.4);
    if (ringA !== ringB) return ringA - ringB;
    return Math.atan2(ay, ax) - Math.atan2(by, bx);
  });
  return indices;
}

export function createExcelArtBlueprint({
  title = 'Morocco',
  presetId = 'morocco',
  customGrid = null,
  gridSize = 48,
  drawStyle = 'spiral', // 'spiral' | 'scanline' | 'color'
  aspect = '9:16',
  duration = 16,
} = {}) {
  const isVertical = aspect !== '16:9';
  const dur = Math.max(8, Math.min(45, Number(duration) || 16));
  const grid = customGrid || generatePresetPixelGrid(presetId, gridSize);
  const paintOrder = buildPaintOrder(grid.cols, grid.rows, grid.pixels, drawStyle);

  return {
    mode: 'excel_art',
    id: `excel-art-${Date.now()}`,
    name: `📊 Excel Art: ${title} (${grid.cols}×${grid.rows})`,
    shortName: `excel-${title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    title: (title || 'PixelArt').trim(),
    cols: grid.cols,
    rows: grid.rows,
    pixels: grid.pixels,
    paintOrder,
    drawStyle,
    aspect: isVertical ? '9:16' : '16:9',
    canvasW: isVertical ? 1080 : 1920,
    canvasH: isVertical ? 1920 : 1080,
    tPaintEnd: Number((dur * 0.72).toFixed(2)),
    totalDuration: Number(dur.toFixed(2)),
    musicDuration: Number(dur.toFixed(2)),
  };
}

/**
 * Satisfying Pentatonic Keystroke + Excel Cell Synth Audio:
 * Rapid musical cell-painting blips mapped to cell color brightness -> triumphant chord swell on zoom-out!
 */
export function synthesizeExcelArtTrack(bp, sampleRate = SAMPLE_RATE) {
  const dur = bp.totalDuration || 16;
  const total = Math.ceil(dur * sampleRate);
  const left = new Float32Array(total);
  const right = new Float32Array(total);
  const twoPi = Math.PI * 2;
  const penta = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
  const noteHz = (n) => 261.6256 * Math.pow(2, n / 12);

  const paintEnd = bp.tPaintEnd || dur * 0.72;
  const stepSec = 0.085; // Crisp 11.7 notes/sec keystroke arpeggio
  const steps = Math.floor(paintEnd / stepSec);
  const order = bp.paintOrder || [];
  const pixels = bp.pixels || [];

  for (let s = 0; s < steps; s++) {
    const t0 = s * stepSec;
    const i0 = Math.floor(t0 * sampleRate);
    const pIdx = order.length ? order[Math.min(order.length - 1, Math.floor((s / Math.max(1, steps)) * order.length))] : 0;
    const [r, g, b] = pixels[pIdx] || [128, 128, 128];
    const luma = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    const deg = Math.min(penta.length - 1, Math.floor(luma * penta.length));
    const freq = noteHz(penta[deg]);
    const len = Math.floor(0.14 * sampleRate);
    const pan = ((pIdx % (bp.cols || 48)) / Math.max(1, bp.cols || 48)) * 2 - 1;
    const gL = 0.72 - pan * 0.25;
    const gR = 0.72 + pan * 0.25;

    for (let i = 0; i < len && i0 + i < total; i++) {
      const lt = i / sampleRate;
      const env = Math.min(1, lt / 0.005) * Math.exp(-lt * 22);
      const sig = (Math.sin(twoPi * freq * lt) * 0.7 + Math.sin(twoPi * freq * 2 * lt) * 0.3) * env * 0.24;
      left[i0 + i] += sig * gL;
      right[i0 + i] += sig * gR;
    }

    // Subtle soft beat pulse every 4 steps
    if (s % 4 === 0) {
      const kLen = Math.floor(0.15 * sampleRate);
      for (let i = 0; i < kLen && i0 + i < total; i++) {
        const lt = i / sampleRate;
        const k = Math.sin(twoPi * (48 + 90 * Math.exp(-lt * 26)) * lt) * Math.exp(-lt * 14) * 0.26;
        left[i0 + i] += k;
        right[i0 + i] += k;
      }
    }
  }

  // Triumphant warm reveal chord during the Excel Zoom-Out (paintEnd -> dur)
  const revStart = Math.floor(paintEnd * sampleRate);
  const revLen = total - revStart;
  const chordHz = [261.63, 329.63, 392.0, 523.25, 659.25];
  for (let i = 0; i < revLen; i++) {
    const lt = i / sampleRate;
    const rel = i / Math.max(1, revLen);
    const env = Math.min(1, lt / 0.18) * Math.max(0, 1 - Math.pow(rel, 2.2));
    let sL = 0;
    let sR = 0;
    for (let c = 0; c < chordHz.length; c++) {
      const f = chordHz[c];
      sL += Math.sin(twoPi * f * 0.998 * lt) * 0.11;
      sR += Math.sin(twoPi * f * 1.002 * lt) * 0.11;
    }
    left[revStart + i] += sL * env;
    right[revStart + i] += sR * env;
  }

  for (let i = 0; i < total; i++) {
    left[i] = Math.tanh(left[i] * 0.92);
    right[i] = Math.tanh(right[i] * 0.92);
  }
  return { left, right, sampleRate };
}

/**
 * Generates a REAL Microsoft Excel file (.xls SpreadsheetML XML) where every cell is painted
 * with the exact RGB color and formatted as a crisp square pixel! Opens natively in Excel.
 */
export function buildExcelWorkbookBlob(bp) {
  const { cols, rows, pixels, title } = bp;
  const styleMap = new Map();
  const stylesXml = [];
  const rowsXml = [];

  for (let r = 0; r < rows; r++) {
    let rowCells = '';
    for (let c = 0; c < cols; c++) {
      const [R, G, B] = pixels[r * cols + c] || [255, 255, 255];
      // Quantize slightly to keep Excel style count <= 4096 (Excel's native style limit!)
      const qR = Math.round(R / 16) * 16;
      const qG = Math.round(G / 16) * 16;
      const qB = Math.round(B / 16) * 16;
      const hex = rgbToHex(Math.min(255, qR), Math.min(255, qG), Math.min(255, qB));
      let sid = styleMap.get(hex);
      if (!sid) {
        sid = `s${styleMap.size + 1}`;
        styleMap.set(hex, sid);
        stylesXml.push(`<Style ss:ID="${sid}"><Interior ss:Color="${hex}" ss:Pattern="Solid"/></Style>`);
      }
      rowCells += `<Cell ss:StyleID="${sid}"/>`;
    }
    rowsXml.push(`<Row ss:Height="10">${rowCells}</Row>`);
  }

  const colDefs = `<Column ss:Span="${Math.max(0, cols - 1)}" ss:Width="10"/>`;
  const safeSheet = (title || 'PixelArt').replace(/[\\/?*[\]:]/g, '').slice(0, 28) || 'PixelArt';
  const xml = `<?xml version="1.0"?>
<?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"/>
  ${stylesXml.join('\n  ')}
 </Styles>
 <Worksheet ss:Name="${safeSheet}">
  <Table>
   ${colDefs}
   ${rowsXml.join('\n   ')}
  </Table>
 </Worksheet>
</Workbook>`;

  return new Blob([xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
}

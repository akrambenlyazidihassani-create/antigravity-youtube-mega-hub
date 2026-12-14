import { colToExcelLetter } from '../math/excelArtMode.js';

/**
 * Authentic Microsoft Excel Pixel-Art Drawing Renderer (9:16 & 16:9).
 * Renders a real Excel UI (Green title bar, ribbon, Name Box, fx Formula Bar showing live =RGB(r,g,b),
 * column letters A..ZZ, row numbers 1..N, green selection cursor, animated cell painting, and a
 * dramatic smooth Zoom-Out reveal at the end!).
 */
export class ExcelArtRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  renderAtTime(bp, t) {
    const ctx = this.ctx;
    const W = bp.canvasW || 1080;
    const H = bp.canvasH || 1920;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }

    const isWide = W > H;
    const totalDur = bp.totalDuration || 16;
    const tPaintEnd = bp.tPaintEnd || totalDur * 0.72;
    const clampedT = Math.max(0, Math.min(totalDur, t));
    const paintProgress = Math.max(0, Math.min(1, clampedT / Math.max(0.1, tPaintEnd)));
    const revealProgress =
      clampedT <= tPaintEnd
        ? 0
        : Math.max(0, Math.min(1, (clampedT - tPaintEnd) / Math.max(0.1, totalDur - tPaintEnd)));
    // Smooth cubic ease-out for the dramatic Excel Zoom-Out reveal
    const zoomEase = 1 - Math.pow(1 - revealProgress, 3);

    const cols = bp.cols || 48;
    const rows = bp.rows || 48;
    const pixels = bp.pixels || [];
    const order = bp.paintOrder || [];
    const totalCells = cols * rows;
    const paintedCount = Math.min(totalCells, Math.floor(paintProgress * totalCells));

    // Active cursor cell (last cell painted)
    const activeCellIdx = paintedCount > 0 ? order[paintedCount - 1] : order[0] || 0;
    const activeCol = activeCellIdx % cols;
    const activeRow = Math.floor(activeCellIdx / cols);
    const activeRgb = pixels[activeCellIdx] || [16, 124, 65];
    const activeRef = `${colToExcelLetter(activeCol)}${activeRow + 1}`;
    const hex = `#${activeRgb.map((v) => v.toString(16).padStart(2, '0')).join('').toUpperCase()}`;

    // Background: crisp Excel white
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    // --- 1. EXCEL CHROME HEADER (Title Bar + Ribbon + Formula Bar) ---
    const titleBarH = isWide ? 52 : 76;
    const ribbonH = isWide ? 48 : 62;
    const formulaH = isWide ? 48 : 66;
    const headerH = titleBarH + ribbonH + formulaH;
    const statusBarH = isWide ? 44 : 62;

    // Green Excel Title Bar (#107c41)
    ctx.fillStyle = '#107c41';
    ctx.fillRect(0, 0, W, titleBarH);
    ctx.fillStyle = '#ffffff';
    ctx.font = `700 ${isWide ? 22 : 28}px "Segoe UI", system-ui, sans-serif`;
    ctx.textBaseline = 'middle';
    ctx.textAlign = 'left';
    ctx.fillText(`📊  Excel  —  ${bp.title || 'PixelArt'}.xlsx`, 24, titleBarH * 0.5);

    ctx.textAlign = 'right';
    ctx.font = `600 ${isWide ? 18 : 22}px "Segoe UI", system-ui, sans-serif`;
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.fillText(`${paintedCount.toLocaleString()} / ${totalCells.toLocaleString()} cells`, W - 24, titleBarH * 0.5);

    // Ribbon Tab Bar
    ctx.fillStyle = '#f3f2f1';
    ctx.fillRect(0, titleBarH, W, ribbonH);
    ctx.strokeStyle = '#d2d0ce';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(0, titleBarH + ribbonH);
    ctx.lineTo(W, titleBarH + ribbonH);
    ctx.stroke();

    const tabs = ['File', 'Home', 'Insert', 'Page Layout', 'Formulas', 'Data', 'View'];
    let tabX = 24;
    ctx.font = `600 ${isWide ? 18 : 22}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'left';
    tabs.forEach((tb, idx) => {
      const isHome = idx === 1;
      ctx.fillStyle = isHome ? '#107c41' : '#323130';
      ctx.fillText(tb, tabX, titleBarH + ribbonH * 0.5);
      const tw = ctx.measureText(tb).width;
      if (isHome) {
        ctx.fillStyle = '#107c41';
        ctx.fillRect(tabX, titleBarH + ribbonH - 4, tw, 4);
      }
      tabX += tw + (isWide ? 34 : 26);
    });

    // Formula Bar (Name Box + fx + Live =RGB(r,g,b) formula!)
    const fY = titleBarH + ribbonH;
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, fY, W, formulaH);
    ctx.strokeStyle = '#d2d0ce';
    ctx.beginPath();
    ctx.moveTo(0, fY + formulaH);
    ctx.lineTo(W, fY + formulaH);
    ctx.stroke();

    const nameBoxW = isWide ? 120 : 140;
    ctx.strokeStyle = '#c8c6c4';
    ctx.strokeRect(12, fY + 8, nameBoxW, formulaH - 16);
    ctx.fillStyle = '#111111';
    ctx.font = `700 ${isWide ? 20 : 24}px "Segoe UI", system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(activeRef, 12 + nameBoxW * 0.5, fY + formulaH * 0.5);

    // fx icon
    ctx.fillStyle = '#605e5c';
    ctx.font = `italic 700 ${isWide ? 22 : 26}px Georgia, serif`;
    ctx.fillText('fx', nameBoxW + 44, fY + formulaH * 0.5);

    // Live color swatch + formula
    const swX = nameBoxW + 78;
    const swSize = formulaH - 22;
    ctx.fillStyle = hex;
    ctx.fillRect(swX, fY + 11, swSize, swSize);
    ctx.strokeStyle = '#323130';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(swX, fY + 11, swSize, swSize);

    ctx.textAlign = 'left';
    ctx.fillStyle = '#111111';
    ctx.font = `600 ${isWide ? 20 : 24}px "Consolas", "Courier New", monospace`;
    ctx.fillText(
      `=RGB(${activeRgb[0]}, ${activeRgb[1]}, ${activeRgb[2]})   [${hex}]`,
      swX + swSize + 14,
      fY + formulaH * 0.5
    );

    // --- 2. EXCEL GRID VIEWPORT (Zoomed-in during painting -> Smooth Zoom-Out reveal!) ---
    const rowHeaderW = isWide ? 60 : 72;
    const colHeaderH = isWide ? 36 : 44;
    const gridX = rowHeaderW;
    const gridY = headerH + colHeaderH;
    const gridW = W - rowHeaderW;
    const gridH = H - gridY - statusBarH;

    // Fit cell size for full picture (zoom = 1.0), vs zoomed-in during painting (zoom = 2.15 -> 1.0)
    const fitCell = Math.min(gridW / cols, gridH / rows);
    const zoomFactor = 1.0 + (1 - zoomEase) * (revealProgress > 0 ? 0.95 : 0.95 * (1 - paintProgress * 0.35));
    const cellSize = fitCell * zoomFactor;

    // Camera smoothly tracks the active painting cell while zoomed in, then centers the full artwork!
    const fullW = cols * cellSize;
    const fullH = rows * cellSize;
    const centeredOffX = gridX + (gridW - fullW) * 0.5;
    const centeredOffY = gridY + (gridH - fullH) * 0.5;

    const targetCellX = gridX + gridW * 0.5 - (activeCol + 0.5) * cellSize;
    const targetCellY = gridY + gridH * 0.5 - (activeRow + 0.5) * cellSize;
    const endFade = paintProgress > 0.9 ? Math.max(0, 1 - (paintProgress - 0.9) / 0.1) : 1;
    const followWeight = (1 - zoomEase) * 0.65 * endFade;

    const originX = centeredOffX * (1 - followWeight) + targetCellX * followWeight;
    const originY = centeredOffY * (1 - followWeight) + targetCellY * followWeight;

    // Build painted lookup fast
    const painted = new Uint8Array(totalCells);
    for (let i = 0; i < paintedCount; i++) {
      painted[order[i]] = 1;
    }

    // Clip to spreadsheet cell area
    ctx.save();
    ctx.beginPath();
    ctx.rect(gridX, gridY, gridW, gridH);
    ctx.clip();

    // Draw Excel background gridlines across the entire visible sheet
    const startC = Math.max(-4, Math.floor((gridX - originX) / cellSize) - 1);
    const endC = Math.min(cols + 10, Math.ceil((gridX + gridW - originX) / cellSize) + 1);
    const startR = Math.max(-4, Math.floor((gridY - originY) / cellSize) - 1);
    const endR = Math.min(rows + 14, Math.ceil((gridY + gridH - originY) / cellSize) + 1);

    // Draw painted colored cells
    for (let r = Math.max(0, startR); r < Math.min(rows, endR); r++) {
      const cy = originY + r * cellSize;
      for (let c = Math.max(0, startC); c < Math.min(cols, endC); c++) {
        const idx = r * cols + c;
        if (!painted[idx]) continue;
        const [R, G, B] = pixels[idx];
        ctx.fillStyle = `rgb(${R},${G},${B})`;
        ctx.fillRect(originX + c * cellSize, cy, cellSize + 0.6, cellSize + 0.6);
      }
    }

    // Subtle crisp Excel cell borders (fade slightly when zoomed out so the image pops cleanly!)
    const gridAlpha = revealProgress > 0 ? 0.22 * (1 - zoomEase * 0.65) : 0.28;
    ctx.strokeStyle = `rgba(180, 186, 194, ${gridAlpha.toFixed(2)})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let c = startC; c <= endC; c++) {
      const x = Math.round(originX + c * cellSize) + 0.5;
      ctx.moveTo(x, gridY);
      ctx.lineTo(x, gridY + gridH);
    }
    for (let r = startR; r <= endR; r++) {
      const y = Math.round(originY + r * cellSize) + 0.5;
      ctx.moveTo(gridX, y);
      ctx.lineTo(gridX + gridW, y);
    }
    ctx.stroke();

    // Glowing Excel Green Selection Box around the active cell being painted!
    if (paintProgress < 1) {
      const sx = originX + activeCol * cellSize;
      const sy = originY + activeRow * cellSize;
      ctx.strokeStyle = '#107c41';
      ctx.lineWidth = Math.max(3, cellSize * 0.14);
      ctx.strokeRect(sx, sy, cellSize, cellSize);
      // Signature Excel bottom-right fill handle square
      const hs = Math.max(6, cellSize * 0.22);
      ctx.fillStyle = '#107c41';
      ctx.fillRect(sx + cellSize - hs * 0.5, sy + cellSize - hs * 0.5, hs, hs);
    }
    ctx.restore();

    // --- 3. COLUMN HEADERS (A, B, C...) & ROW NUMBERS (1, 2, 3...) ---
    // Column header strip
    ctx.fillStyle = '#f3f2f1';
    ctx.fillRect(gridX, headerH, gridW, colHeaderH);
    ctx.strokeStyle = '#d2d0ce';
    ctx.lineWidth = 1;
    ctx.strokeRect(gridX, headerH, gridW, colHeaderH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(gridX, headerH, gridW, colHeaderH);
    ctx.clip();
    const colLabelStep = cellSize < 20 ? Math.ceil(24 / Math.max(4, cellSize)) : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.min(18, Math.max(11, Math.floor(cellSize * 0.45)))}px "Segoe UI", sans-serif`;
    for (let c = Math.max(0, startC); c < endC; c++) {
      const x = originX + c * cellSize;
      const isActive = c === activeCol && paintProgress < 1;
      if (isActive) {
        ctx.fillStyle = '#d3f0e0';
        ctx.fillRect(x, headerH, cellSize, colHeaderH);
        ctx.fillStyle = '#107c41';
        ctx.fillRect(x, headerH + colHeaderH - 3, cellSize, 3);
      }
      if (c % colLabelStep === 0 || isActive) {
        ctx.fillStyle = isActive ? '#107c41' : '#605e5c';
        ctx.fillText(colToExcelLetter(c), x + cellSize * 0.5, headerH + colHeaderH * 0.5);
      }
    }
    ctx.restore();

    // Row number strip
    ctx.fillStyle = '#f3f2f1';
    ctx.fillRect(0, gridY, rowHeaderW, gridH);
    ctx.strokeStyle = '#d2d0ce';
    ctx.strokeRect(0, gridY, rowHeaderW, gridH);

    ctx.save();
    ctx.beginPath();
    ctx.rect(0, gridY, rowHeaderW, gridH);
    ctx.clip();
    const rowLabelStep = cellSize < 18 ? Math.ceil(22 / Math.max(4, cellSize)) : 1;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.font = `600 ${Math.min(18, Math.max(11, Math.floor(cellSize * 0.45)))}px "Segoe UI", sans-serif`;
    for (let r = Math.max(0, startR); r < endR; r++) {
      const y = originY + r * cellSize;
      const isActive = r === activeRow && paintProgress < 1;
      if (isActive) {
        ctx.fillStyle = '#d3f0e0';
        ctx.fillRect(0, y, rowHeaderW, cellSize);
        ctx.fillStyle = '#107c41';
        ctx.fillRect(rowHeaderW - 3, y, 3, cellSize);
      }
      if (r % rowLabelStep === 0 || isActive) {
        ctx.fillStyle = isActive ? '#107c41' : '#605e5c';
        ctx.fillText(String(r + 1), rowHeaderW * 0.5, y + cellSize * 0.5);
      }
    }
    ctx.restore();

    // Top-left select-all corner triangle
    ctx.fillStyle = '#e1dfdd';
    ctx.fillRect(0, headerH, rowHeaderW, colHeaderH);
    ctx.strokeStyle = '#d2d0ce';
    ctx.strokeRect(0, headerH, rowHeaderW, colHeaderH);

    // --- 4. BOTTOM EXCEL SHEET TABS & LIVE ZOOM STATUS BAR ---
    const sbY = H - statusBarH;
    ctx.fillStyle = '#107c41';
    ctx.fillRect(0, sbY, W, statusBarH);

    // Active sheet tab pill
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(24, sbY, 170, statusBarH - 8);
    ctx.fillStyle = '#107c41';
    ctx.font = `700 ${isWide ? 18 : 22}px "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText('PixelArt', 109, sbY + (statusBarH - 8) * 0.5);

    // Live Zoom % indicator on bottom-right
    const zoomPct = Math.round(100 * (zoomFactor / 2.0));
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'right';
    ctx.font = `600 ${isWide ? 18 : 22}px "Segoe UI", sans-serif`;
    ctx.fillText(
      `Ready   ·   ${Math.round(paintProgress * 100)}%   ·   Zoom ${zoomPct}%`,
      W - 24,
      sbY + statusBarH * 0.5
    );
  }
}

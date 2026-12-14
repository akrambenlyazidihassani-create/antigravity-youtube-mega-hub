// Fourier Epicycles Studio — Dual-Style 1080x1920 60fps Renderer & Video Recorder
(function () {
  const canvas = document.getElementById("canvas");
  const ctx = canvas.getContext("2d");

  const W = 1080;
  const H = 1920;

  // UI Elements
  const presetSearch = document.getElementById("presetSearch");
  const presetSelect = document.getElementById("presetSelect");
  const styleTechBtn = document.getElementById("styleTechBtn");
  const styleByteBtn = document.getElementById("styleByteBtn");
  const dropzone = document.getElementById("dropzone");
  const fileInput = document.getElementById("fileInput");
  const imagePanel = document.getElementById("imagePanel");
  const thresholdSlider = document.getElementById("thresholdSlider");
  const thresholdVal = document.getElementById("thresholdVal");
  const invertCheck = document.getElementById("invertCheck");
  const showBgImageCheck = document.getElementById("showBgImageCheck");
  const titleInput = document.getElementById("titleInput");
  const watermarkInput = document.getElementById("watermarkInput");
  const stagesInput = document.getElementById("stagesInput");
  const stageSecInput = document.getElementById("stageSecInput");
  const outroSecInput = document.getElementById("outroSecInput");
  const playPauseBtn = document.getElementById("playPauseBtn");
  const restartBtn = document.getElementById("restartBtn");
  const recordBtn = document.getElementById("recordBtn");
  const batchAddCurrentBtn = document.getElementById("batchAddCurrentBtn");
  const batchAddPortraitsBtn = document.getElementById("batchAddPortraitsBtn");
  const batchAddTopCountriesBtn = document.getElementById("batchAddTopCountriesBtn");
  const batchAddAllCountriesBtn = document.getElementById("batchAddAllCountriesBtn");
  const batchClearBtn = document.getElementById("batchClearBtn");
  const batchListEl = document.getElementById("batchList");
  const batchCountEl = document.getElementById("batchCount");
  const batchFolderInput = document.getElementById("batchFolderInput");
  const batchMp4Check = document.getElementById("batchMp4Check");
  const batchStartBtn = document.getElementById("batchStartBtn");
  const statusBox = document.getElementById("statusBox");
  const timeCurrentEl = document.getElementById("timeCurrent");
  const timeTotalEl = document.getElementById("timeTotal");
  const progressFill = document.getElementById("progressFill");

  // App State
  const state = {
    style: "tech", // "tech" (France) | "bytenesh" (Seahorse)
    presetKey: "france",
    title: "France",
    subtitle: "drawn with Fourier epicycles",
    watermark: "@yourhandle",
    stages: [1, 3, 8, 25, 100],
    stageDuration: 3.2,
    outroDuration: 4.5,
    fourier: null,
    stageCache: new Map(), // N -> { xSorted, ySorted, errorPct, fullTrace }
    uploadedImage: null,
    imageBoundsNorm: null,
    showBgImage: true,
    playing: true,
    elapsed: 0,
    lastFrameTs: performance.now(),
    recording: false,
    mediaRecorder: null,
    recordedChunks: [],
    batchQueue: [], // [{ key, name, status: 'pending'|'recording'|'saving'|'done'|'error', savedRel?: string }]
    batchRunning: false,
    batchIndex: -1,
    batchResolveRecording: null
  };

  function parseStages() {
    const raw = stagesInput.value
      .split(",")
      .map((s) => parseInt(s.trim(), 10))
      .filter((n) => Number.isFinite(n) && n >= 1 && n <= 300);
    state.stages = raw.length > 0 ? raw : [1, 3, 8, 25, 100];
    state.stageDuration = Math.max(1.0, parseFloat(stageSecInput.value) || 3.2);
    state.outroDuration = Math.max(2.0, parseFloat(outroSecInput.value) || 4.5);
  }

  function totalDuration() {
    return state.stages.length * state.stageDuration + state.outroDuration;
  }

  function formatMMSS(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const rem = s % 60;
    return `${String(m).padStart(2, "0")}:${String(rem).padStart(2, "0")}`;
  }

  function loadSVG(svgString, labelName) {
    try {
      const sampled = window.FourierEngine.sampleSVG(svgString, 1024);
      const maxHarmonic = Math.max(120, ...state.stages);
      state.fourier = window.FourierEngine.computeFourier(sampled.points, maxHarmonic);
      state.uploadedImage = null;
      state.imageBoundsNorm = null;
      imagePanel.classList.remove("visible");
      state.stageCache.clear();
      if (labelName) {
        state.title = labelName;
        titleInput.value = labelName;
      }
      precomputeStages();
      restart();
      setStatus(`SVG chargé : <strong>${state.title}</strong> (${state.fourier.points.length} points, ${state.fourier.maxK} harmoniques).`);
    } catch (err) {
      setStatus(`<span style="color:#e76f51">Erreur SVG : ${err.message}</span>`);
    }
  }

  function processUploadedImage(isInitialLoad = false, labelName = null) {
    if (!state.uploadedImage) return;
    imagePanel.classList.add("visible");
    try {
      const opts = isInitialLoad
        ? { numSamples: 1024 }
        : {
            numSamples: 1024,
            threshold: parseInt(thresholdSlider.value, 10),
            invert: invertCheck.checked
          };

      const sampled = window.FourierEngine.sampleImage(state.uploadedImage, opts);
      if (isInitialLoad) {
        thresholdSlider.value = String(sampled.detectedThreshold);
        thresholdVal.textContent = String(sampled.detectedThreshold);
        invertCheck.checked = Boolean(sampled.autoInvert);
      }

      const maxHarmonic = Math.max(120, ...state.stages);
      state.fourier = window.FourierEngine.computeFourier(sampled.points, maxHarmonic);
      state.imageBoundsNorm = sampled.imageBoundsNorm;

      if (labelName) {
        state.title = labelName;
        titleInput.value = labelName;
      }

      precomputeStages();
      restart();
      const modeLabel = sampled.usedAlpha ? "transparence PNG" : `seuil ${thresholdSlider.value}`;
      setStatus(`Image tracée : <strong>${state.title}</strong> (${modeLabel}, ${state.fourier.maxK} harmoniques).`);
    } catch (err) {
      setStatus(`<span style="color:#e76f51">Erreur Image : ${err.message}</span>`);
    }
  }

  function precomputeStages() {
    if (!state.fourier) return;
    state.stageCache.clear();
    for (const N of state.stages) {
      const xSorted = window.FourierEngine.getSortedTerms(state.fourier.xTerms, N);
      const ySorted = window.FourierEngine.getSortedTerms(state.fourier.yTerms, N);
      const errorPct = window.FourierEngine.computeErrorPercent(state.fourier, N);

      // Precompute closed final trace for Outro & fast lookup
      const steps = 1000;
      const fullTrace = [];
      for (let i = 0; i <= steps; i++) {
        const t = (i / steps) * Math.PI * 2;
        const pt = evalFourierPoint(xSorted, ySorted, t);
        fullTrace.push(pt);
      }

      state.stageCache.set(N, { xSorted, ySorted, errorPct, fullTrace });
    }
  }

  function evalFourierPoint(xSorted, ySorted, t) {
    let x = state.fourier.a0;
    for (let i = 0; i < xSorted.length; i++) {
      const term = xSorted[i];
      x += term.amp * Math.cos(term.k * t - term.phase);
    }
    let y = state.fourier.c0;
    for (let i = 0; i < ySorted.length; i++) {
      const term = ySorted[i];
      y += term.amp * Math.cos(term.k * t - term.phase);
    }
    return { x, y };
  }

  function setStatus(html) {
    statusBox.innerHTML = html;
  }

  function restart() {
    state.elapsed = 0;
    state.lastFrameTs = performance.now();
  }

  // Smooth ease-in-out cubic
  function easeInOut(u) {
    const x = Math.max(0, Math.min(1, u));
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  }

  /**
   * Draw the top x(t) epicycle chain:
   * Tip's horizontal coordinate === drawOriginX + scale * x(t)
   */
  function drawTopEpicycles(terms, t, originX, originY, scale, armColor, circleColor, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    let cx = originX + state.fourier.a0 * scale;
    let cy = originY;

    for (let i = 0; i < terms.length; i++) {
      const term = terms[i];
      const r = term.amp * scale;
      if (r < 0.35) continue;

      const angle = term.k * t - term.phase;
      const nx = cx + r * Math.cos(angle);
      const ny = cy + r * Math.sin(angle);

      // Circle
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = circleColor;
      ctx.lineWidth = r > 30 ? 1.8 : 1.1;
      ctx.stroke();

      // Arm
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = armColor;
      ctx.lineWidth = i === 0 ? 3.2 : Math.max(1.2, 2.4 - i * 0.15);
      ctx.stroke();

      cx = nx;
      cy = ny;
    }

    // Tip dot
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = armColor;
    ctx.fill();

    ctx.restore();
    return { x: cx, y: cy };
  }

  /**
   * Draw the left y(t) epicycle chain:
   * Tip's vertical coordinate === drawOriginY + scale * y(t)
   */
  function drawLeftEpicycles(terms, t, originX, originY, scale, armColor, circleColor, alpha) {
    ctx.save();
    ctx.globalAlpha = alpha;
    let cx = originX;
    let cy = originY + state.fourier.c0 * scale;

    for (let i = 0; i < terms.length; i++) {
      const term = terms[i];
      const r = term.amp * scale;
      if (r < 0.35) continue;

      const angle = term.k * t - term.phase;
      // Rotate by 90 deg so vertical component is r * cos(angle) === y(t)
      const nx = cx - r * Math.sin(angle);
      const ny = cy + r * Math.cos(angle);

      // Circle
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = circleColor;
      ctx.lineWidth = r > 30 ? 1.8 : 1.1;
      ctx.stroke();

      // Arm
      ctx.beginPath();
      ctx.moveTo(cx, cy);
      ctx.lineTo(nx, ny);
      ctx.strokeStyle = armColor;
      ctx.lineWidth = i === 0 ? 3.2 : Math.max(1.2, 2.4 - i * 0.15);
      ctx.stroke();

      cx = nx;
      cy = ny;
    }

    // Tip dot
    ctx.beginPath();
    ctx.arc(cx, cy, 5.5, 0, Math.PI * 2);
    ctx.fillStyle = armColor;
    ctx.fill();

    ctx.restore();
    return { x: cx, y: cy };
  }

  /**
   * Draw the ghost/guide silhouette (and optional faint uploaded raster image) in the background
   */
  function drawSilhouetteGuide(cx, cy, scale, fillStyle, strokeStyle, alpha) {
    if (state.uploadedImage && state.imageBoundsNorm && state.showBgImage) {
      const b = state.imageBoundsNorm;
      ctx.save();
      ctx.globalAlpha = 0.22 * alpha;
      ctx.drawImage(
        state.uploadedImage,
        cx + b.x * scale,
        cy + b.y * scale,
        b.w * scale,
        b.h * scale
      );
      ctx.restore();
    }

    const pts = state.fourier.points;
    if (!pts || pts.length === 0) return;

    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.beginPath();
    for (let i = 0; i < pts.length; i++) {
      const px = cx + pts[i].x * scale;
      const py = cy + pts[i].y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    if (fillStyle) {
      ctx.fillStyle = fillStyle;
      ctx.fill();
    }
    if (strokeStyle) {
      ctx.strokeStyle = strokeStyle;
      ctx.lineWidth = 2;
      ctx.stroke();
    }
    ctx.restore();
  }

  /**
   * Draw reconstructed curve up to progress `u` (0..1)
   */
  function drawTrace(fullTrace, u, cx, cy, scale, strokeColor, lineWidth, glowColor, fillAlpha = 0, fillColor = null) {
    const count = Math.max(2, Math.floor(u * (fullTrace.length - 1)));
    ctx.save();
    ctx.beginPath();
    for (let i = 0; i <= count; i++) {
      const px = cx + fullTrace[i].x * scale;
      const py = cy + fullTrace[i].y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    if (u >= 0.995) {
      ctx.closePath();
    }

    if (fillAlpha > 0 && fillColor) {
      ctx.save();
      ctx.globalAlpha = fillAlpha;
      ctx.fillStyle = fillColor;
      ctx.fill();
      ctx.restore();
    }

    if (glowColor) {
      ctx.shadowColor = glowColor;
      ctx.shadowBlur = 14;
    }
    ctx.strokeStyle = strokeColor;
    ctx.lineWidth = lineWidth;
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.stroke();
    ctx.restore();
  }

  // ==========================================================
  // STYLE 1: FRANCE / TECH MINIMALIST
  // ==========================================================
  function renderTechStyle(elapsed) {
    // Background
    ctx.fillStyle = "#0c0f14";
    ctx.fillRect(0, 0, W, H);

    const activeTotal = state.stages.length * state.stageDuration;
    const isOutro = elapsed >= activeTotal;

    const drawX = 635;
    const drawY = 1230;
    const drawScale = 305;
    const topOriginX = drawX;
    const topOriginY = 670;
    const leftOriginX = 215;
    const leftOriginY = drawY;

    if (!isOutro) {
      const stageIdx = Math.max(0, Math.min(state.stages.length - 1, Math.floor(elapsed / state.stageDuration)));
      const stageProgress = Math.max(0, (elapsed - stageIdx * state.stageDuration) / state.stageDuration);
      const N = state.stages[stageIdx];
      const cached = state.stageCache.get(N);
      if (!cached) return;
      const t = Math.min(1, stageProgress) * Math.PI * 2;

      // Subtle guide contour
      drawSilhouetteGuide(drawX, drawY, drawScale, null, "rgba(255,255,255,0.13)", 1);

      // Epicycles
      const topTip = drawTopEpicycles(cached.xSorted, t, topOriginX, topOriginY, drawScale, "#e9b949", "rgba(255,255,255,0.16)", 1);
      const leftTip = drawLeftEpicycles(cached.ySorted, t, leftOriginX, leftOriginY, drawScale, "#59d8b5", "rgba(255,255,255,0.16)", 1);

      const penX = topTip.x;
      const penY = leftTip.y;

      // Dashed projection lines
      ctx.save();
      ctx.setLineDash([8, 9]);
      ctx.strokeStyle = "rgba(255,255,255,0.28)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(topTip.x, topTip.y);
      ctx.lineTo(penX, penY);
      ctx.moveTo(leftTip.x, leftTip.y);
      ctx.lineTo(penX, penY);
      ctx.stroke();
      ctx.restore();

      // Main white trace
      drawTrace(cached.fullTrace, stageProgress, drawX, drawY, drawScale, "#ffffff", 6, "rgba(255,255,255,0.45)");

      // Glowing intersection pen dot
      ctx.save();
      ctx.shadowColor = "#ffffff";
      ctx.shadowBlur = 16;
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(penX, penY, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Top-left Title
      ctx.fillStyle = "#eef2f8";
      ctx.font = "600 66px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.textAlign = "left";
      ctx.fillText(state.title, 72, 290);

      ctx.fillStyle = "#7a8599";
      ctx.font = "400 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(state.subtitle, 74, 338);

      // Top-right N & error
      ctx.textAlign = "right";
      ctx.fillStyle = "#eef2f8";
      ctx.font = "500 62px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(`N = ${N}`, W - 72, 290);

      ctx.fillStyle = "#7a8599";
      ctx.font = "400 28px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(`error ${cached.errorPct.toFixed(2)}%`, W - 72, 338);

      // Bottom-left Legend
      ctx.textAlign = "left";
      const armWord = N === 1 ? "arm" : "arms";
      ctx.font = "600 32px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = "#e9b949";
      ctx.fillText("x(t)", 74, 1665);
      ctx.fillStyle = "#9aa4b5";
      ctx.font = "400 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(`${N} ${armWord}, cosine + sine`, 152, 1665);

      ctx.font = "600 32px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = "#59d8b5";
      ctx.fillText("y(t)", 74, 1715);
      ctx.fillStyle = "#9aa4b5";
      ctx.font = "400 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(`${N} ${armWord}, cosine + sine`, 152, 1715);
    } else {
      // OUTRO: Smooth morph to centered reveal + Fourier equations
      const outroT = (elapsed - activeTotal) / state.outroDuration;
      const moveEase = easeInOut(Math.min(1, outroT / 0.25));
      const textAlpha = easeInOut(Math.min(1, Math.max(0, (outroT - 0.12) / 0.25)));

      const lastN = state.stages[state.stages.length - 1];
      const cached = state.stageCache.get(lastN);

      const curX = drawX + (W / 2 - drawX) * moveEase;
      const curY = drawY + (760 - drawY) * moveEase;
      const curScale = drawScale + (340 - drawScale) * moveEase;

      // Completed shape
      drawTrace(cached.fullTrace, 1, curX, curY, curScale, "#ffffff", 6, "rgba(255,255,255,0.4)");

      // Centered Outro Typography & Equations
      ctx.save();
      ctx.globalAlpha = textAlpha;
      ctx.textAlign = "center";

      ctx.fillStyle = "#9aa4b5";
      ctx.font = "500 38px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillText(state.title, W / 2, 330);

      // Equation x(t)
      drawEquationLine(1250, "x(t)", "#e9b949", lastN, "a", "b");
      // Equation y(t)
      drawEquationLine(1400, "y(t)", "#59d8b5", lastN, "c", "d");

      // Actual computed numeric coefficients
      const xNum = window.FourierEngine.formatNumericSeries(state.fourier.xTerms, "x", 2);
      const yNum = window.FourierEngine.formatNumericSeries(state.fourier.yTerms, "y", 2);

      ctx.textAlign = "center";
      ctx.font = "italic 25px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = "#8d99ae";
      ctx.fillText(xNum, W / 2, 1525);
      ctx.fillText(yNum, W / 2, 1568);

      // Bottom summary
      ctx.font = "500 42px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      ctx.fillStyle = "#eef2f8";
      ctx.fillText(`${lastN * 2} circles,   error ≈ ${cached.errorPct.toFixed(2)}%`, W / 2, 1685);

      ctx.restore();
    }
  }

  function drawEquationLine(yBase, lhs, color, maxN, c1, c2) {
    ctx.save();
    ctx.textAlign = "left";
    const startX = 160;

    // x(t) =
    ctx.fillStyle = color;
    ctx.font = "italic 46px Georgia, 'Times New Roman', serif";
    ctx.fillText(`${lhs} =`, startX, yBase);

    // Sigma symbol + limits
    const sigX = startX + 165;
    ctx.fillStyle = "#eef2f8";
    ctx.font = "400 72px Georgia, 'Times New Roman', serif";
    ctx.fillText("∑", sigX, yBase + 10);

    ctx.textAlign = "center";
    ctx.font = "400 24px Georgia, 'Times New Roman', serif";
    ctx.fillText(`${maxN}`, sigX + 24, yBase - 46);
    ctx.fillText("k = 1", sigX + 24, yBase + 40);

    // a_k cos kt + b_k sin kt
    ctx.textAlign = "left";
    ctx.font = "italic 42px Georgia, 'Times New Roman', serif";
    ctx.fillStyle = "#e6ebf5";
    ctx.fillText(`${c1}ₖ cos kt + ${c2}ₖ sin kt`, sigX + 68, yBase);
    ctx.restore();
  }

  // ==========================================================
  // STYLE 2: @BYTENESH / LATEX & CORAL
  // ==========================================================
  function renderByteneshStyle(elapsed) {
    // Pure dark background
    ctx.fillStyle = "#0a0a0a";
    ctx.fillRect(0, 0, W, H);

    const activeTotal = state.stages.length * state.stageDuration;
    const isOutro = elapsed >= activeTotal;

    const drawX = 695;
    const drawY = 1140;
    const drawScale = 275;
    const topOriginX = drawX;
    const topOriginY = 540;
    const leftOriginX = 275;
    const leftOriginY = drawY;

    // Watermark pill top-right
    if (state.watermark.trim()) {
      ctx.save();
      ctx.font = "600 30px -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif";
      const tw = ctx.measureText(state.watermark).width;
      const px = W - tw - 82;
      const py = 108;
      ctx.fillStyle = "rgba(255,255,255,0.08)";
      ctx.beginPath();
      ctx.roundRect(px - 18, py - 34, tw + 36, 48, 10);
      ctx.fill();
      ctx.fillStyle = "#eef2f8";
      ctx.textAlign = "left";
      ctx.fillText(state.watermark, px, py);
      ctx.restore();
    }

    if (!isOutro) {
      const stageIdx = Math.max(0, Math.min(state.stages.length - 1, Math.floor(elapsed / state.stageDuration)));
      const stageProgress = Math.max(0, (elapsed - stageIdx * state.stageDuration) / state.stageDuration);
      const N = state.stages[stageIdx];
      const cached = state.stageCache.get(N);
      if (!cached) return;
      const t = Math.min(1, stageProgress) * Math.PI * 2;

      // Top-left LaTeX-style formulas
      ctx.save();
      ctx.fillStyle = "#e8e8e8";
      ctx.textAlign = "left";
      ctx.font = "italic 30px Georgia, 'Times New Roman', serif";
      ctx.fillText("xₙ(t) = ∑ (aₖ cos kt + bₖ sin kt)", 68, 375);
      ctx.fillText("yₙ(t) = ∑ (cₖ cos kt + dₖ sin kt)", 68, 495);
      ctx.font = "400 18px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = "#a5a5a5";
      ctx.fillText("N", 174, 344);
      ctx.fillText("k=1", 166, 400);
      ctx.fillText("N", 174, 464);
      ctx.fillText("k=1", 166, 520);
      ctx.restore();

      // Dark filled silhouette guide
      drawSilhouetteGuide(drawX, drawY, drawScale, "rgba(255,255,255,0.09)", null, 1);

      // Epicycles (white top, warm gold left)
      const topTip = drawTopEpicycles(cached.xSorted, t, topOriginX, topOriginY, drawScale, "rgba(255,255,255,0.85)", "rgba(255,255,255,0.32)", 1);
      const leftTip = drawLeftEpicycles(cached.ySorted, t, leftOriginX, leftOriginY, drawScale, "#e6b88a", "rgba(230,184,138,0.45)", 1);

      const penX = topTip.x;
      const penY = leftTip.y;

      // Dashed projections
      ctx.save();
      ctx.setLineDash([12, 12]);
      ctx.strokeStyle = "rgba(255,255,255,0.42)";
      ctx.lineWidth = 2.2;
      ctx.beginPath();
      ctx.moveTo(topTip.x, topTip.y);
      ctx.lineTo(penX, penY);
      ctx.moveTo(leftTip.x, leftTip.y);
      ctx.lineTo(penX, penY);
      ctx.stroke();
      ctx.restore();

      // Coral trace
      drawTrace(cached.fullTrace, stageProgress, drawX, drawY, drawScale, "#e76f51", 6.5, "rgba(231,111,81,0.5)");

      // White pen dot
      ctx.save();
      ctx.fillStyle = "#ffffff";
      ctx.beginPath();
      ctx.arc(penX, penY, 6, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Large coral N counter below shape
      ctx.save();
      ctx.fillStyle = "#e76f51";
      ctx.font = "600 86px Georgia, 'Times New Roman', serif";
      ctx.textAlign = "center";
      ctx.fillText(`${N}`, drawX, 1555);
      ctx.restore();
    } else {
      // OUTRO: Shape fills terracotta, scales up and centers, equations fade in below
      const outroT = (elapsed - activeTotal) / state.outroDuration;
      const moveEase = easeInOut(Math.min(1, outroT / 0.3));
      const fillEase = easeInOut(Math.min(1, outroT / 0.25));
      const eqAlpha = easeInOut(Math.min(1, Math.max(0, (outroT - 0.15) / 0.25)));

      const lastN = state.stages[state.stages.length - 1];
      const cached = state.stageCache.get(lastN);

      const curX = drawX + (W / 2 - drawX) * moveEase;
      const curY = drawY + (790 - drawY) * moveEase;
      const curScale = drawScale + (380 - drawScale) * moveEase;

      drawTrace(
        cached.fullTrace,
        1,
        curX,
        curY,
        curScale,
        "#e76f51",
        7,
        "rgba(231,111,81,0.35)",
        fillEase * 0.85,
        "#b5482f"
      );

      // Centered LaTeX formulas below
      ctx.save();
      ctx.globalAlpha = eqAlpha;
      ctx.fillStyle = "#f0f0f0";
      ctx.textAlign = "center";
      ctx.font = "italic 44px Georgia, 'Times New Roman', serif";
      ctx.fillText("x(t) = ∑ (aₖ cos kt + bₖ sin kt)", W / 2, 1495);
      ctx.fillText("y(t) = ∑ (cₖ cos kt + dₖ sin kt)", W / 2, 1630);
      ctx.font = "italic 24px Georgia, 'Times New Roman', serif";
      ctx.fillStyle = "#b5b5b5";
      ctx.fillText("k", W / 2 - 140, 1532);
      ctx.fillText("k", W / 2 - 140, 1667);
      ctx.restore();
    }
  }

  // ==========================================================
  // ANIMATION LOOP
  // ==========================================================
  function loop(now) {
    const dt = Math.max(0, Math.min(0.05, (now - state.lastFrameTs) / 1000));
    state.lastFrameTs = now;

    const dur = totalDuration();
    if (state.playing) {
      state.elapsed += dt;
      if (state.elapsed >= dur) {
        if (state.recording) {
          stopRecording();
          state.elapsed = dur - 0.001;
          state.playing = false;
          playPauseBtn.textContent = "▶ Play";
        } else {
          state.elapsed = 0;
        }
      }
    }

    if (state.fourier) {
      if (state.style === "tech") {
        renderTechStyle(state.elapsed);
      } else {
        renderByteneshStyle(state.elapsed);
      }
    }

    timeCurrentEl.textContent = formatMMSS(state.elapsed);
    timeTotalEl.textContent = formatMMSS(dur);
    progressFill.style.width = `${Math.min(100, (state.elapsed / dur) * 100)}%`;

    requestAnimationFrame(loop);
  }

  // ==========================================================
  // VIDEO RECORDER (1080x1920 @ 60fps WebM)
  // ==========================================================
  function startRecording() {
    if (state.recording) {
      stopRecording();
      return;
    }
    if (typeof canvas.captureStream !== "function" || typeof MediaRecorder === "undefined") {
      setStatus(`<span style="color:#e76f51">Votre navigateur ne supporte pas MediaRecorder. Utilisez Chrome ou Edge.</span>`);
      return;
    }

    const mimeCandidates = [
      "video/webm;codecs=vp9",
      "video/webm;codecs=vp8",
      "video/webm"
    ];
    const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || "";

    state.recordedChunks = [];
    const stream = canvas.captureStream(60);
    state.mediaRecorder = new MediaRecorder(stream, {
      mimeType: mimeType || undefined,
      videoBitsPerSecond: 14_000_000
    });

    state.mediaRecorder.ondataavailable = (e) => {
      if (e.data && e.data.size > 0) {
        state.recordedChunks.push(e.data);
      }
    };

    state.mediaRecorder.onstop = () => {
      const blob = new Blob(state.recordedChunks, { type: mimeType || "video/webm" });
      const safeName = (state.title || "fourier")
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "_")
        .replace(/^_|_$/g, "") || "fourier";
      const filename = `fourier_${safeName}_${state.style}_1080x1920.webm`;

      if (typeof state.batchResolveRecording === "function") {
        const cb = state.batchResolveRecording;
        state.batchResolveRecording = null;
        cb({ blob, filename });
        return;
      }

      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      setStatus(`Vidéo exportée : <strong>${a.download}</strong> (${(blob.size / (1024 * 1024)).toFixed(1)} Mo).`);
    };

    state.recording = true;
    state.playing = true;
    playPauseBtn.textContent = "⏸ Pause";
    recordBtn.classList.add("recording");
    recordBtn.textContent = "⏹ Arrêter l'enregistrement...";
    restart();
    state.mediaRecorder.start(200);
    setStatus(`Enregistrement en cours en <strong>1080×1920 @ 60fps</strong> (${formatMMSS(totalDuration())})... Ne change pas d'onglet.`);
  }

  function stopRecording() {
    if (!state.recording) return;
    state.recording = false;
    recordBtn.classList.remove("recording");
    recordBtn.textContent = "⏺ Enregistrer Vidéo (1080×1920)";
    if (state.mediaRecorder && state.mediaRecorder.state !== "inactive") {
      state.mediaRecorder.stop();
    }
  }

  // ==========================================================
  // UI BINDINGS
  // ==========================================================
  function setStyle(styleName) {
    state.style = styleName;
    styleTechBtn.classList.toggle("active", styleName === "tech");
    styleByteBtn.classList.toggle("active", styleName === "bytenesh");
    if (styleName === "bytenesh" && stagesInput.value.trim() === "1, 3, 8, 25, 100") {
      stagesInput.value = "1, 3, 5, 10, 20, 50, 100";
      parseStages();
      precomputeStages();
      restart();
    } else if (styleName === "tech" && stagesInput.value.trim() === "1, 3, 5, 10, 20, 50, 100") {
      stagesInput.value = "1, 3, 8, 25, 100";
      parseStages();
      precomputeStages();
      restart();
    }
  }

  styleTechBtn.addEventListener("click", () => setStyle("tech"));
  styleByteBtn.addEventListener("click", () => setStyle("bytenesh"));

  // Build unified preset catalog: all world countries (Morocco first) + chess portraits + classic shapes
  const allPresets = {};
  const countryList = Array.isArray(window.WORLD_COUNTRIES) ? window.WORLD_COUNTRIES : [];
  for (const c of countryList) {
    allPresets[c.id] = {
      id: c.id,
      name: c.name,
      nameEn: c.nameEn || c.name,
      keywords: `${c.name} ${c.nameEn || ""}`,
      subtitle: "drawn with Fourier epicycles",
      recommendedStyle: "tech",
      category: "country",
      svg: `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><path d="${c.d}"/></svg>`
    };
  }
  const portraitList = Array.isArray(window.FOURIER_PORTRAITS) ? window.FOURIER_PORTRAITS : [];
  const hdPortraitNames = new Set();
  for (const p of portraitList) {
    hdPortraitNames.add(p.name.toLowerCase());
    allPresets[p.id] = {
      id: p.id,
      name: p.name,
      nameEn: p.name,
      keywords: p.keywords || p.name,
      subtitle: p.subtitle || "drawn with Fourier epicycles",
      recommendedStyle: p.recommendedStyle || "tech",
      category: "portrait",
      svg: `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><path d="${p.d}"/></svg>`
    };
  }
  const celebrityList = [];
  for (const cel of celebrityList) {
    allPresets[cel.id] = {
      id: cel.id,
      name: cel.name,
      nameEn: cel.name,
      keywords: `${cel.name} ${cel.category}`,
      subtitle: "drawn with Fourier epicycles",
      recommendedStyle: "tech",
      category: "celebrity",
      subCategory: cel.category,
      wiki: cel.wiki
    };
  }
  const extraShapeKeys = ["seahorse", "cat", "butterfly", "treble"];
  for (const k of extraShapeKeys) {
    if (window.FOURIER_PRESETS && window.FOURIER_PRESETS[k]) {
      allPresets[k] = {
        ...window.FOURIER_PRESETS[k],
        id: k,
        keywords: window.FOURIER_PRESETS[k].name,
        category: "shape"
      };
    }
  }

  function populatePresetSelect(filterText = "") {
    const q = filterText
      .trim()
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");

    const currentVal = presetSelect.value || state.presetKey;
    presetSelect.innerHTML = "";

    const matches = (item) => {
      if (!q) return true;
      const hay = `${item.name} ${item.nameEn || ""} ${item.keywords || ""}`
        .toLowerCase()
        .normalize("NFD")
        .replace(/[\u0300-\u036f]/g, "");
      return hay.includes(q);
    };

    const matchedPortraits = portraitList
      .map((p) => allPresets[p.id])
      .filter(matches);

    const matchedCountries = countryList
      .map((c) => allPresets[c.id])
      .filter(matches);

    if (matchedCountries.length > 0) {
      const grp = document.createElement("optgroup");
      grp.label = `🌍 Pays du monde (${matchedCountries.length})`;
      for (const c of matchedCountries) {
        const opt = document.createElement("option");
        opt.value = c.id;
        opt.textContent = c.id === "country_mar" ? "🇲🇦 Maroc" : c.name;
        grp.appendChild(opt);
      }
      presetSelect.appendChild(grp);
    }

    if (matchedPortraits.length > 0) {
      const grpP = document.createElement("optgroup");
      grpP.label = `🎨 Portraits HD One-Line (${matchedPortraits.length})`;
      for (const p of matchedPortraits) {
        const opt = document.createElement("option");
        opt.value = p.id;
        opt.textContent = `🎨 ${p.name}`;
        grpP.appendChild(opt);
      }
      presetSelect.appendChild(grpP);
    }

    const matchedCelebs = celebrityList
      .map((c) => allPresets[c.id])
      .filter(matches);

    if (matchedCelebs.length > 0) {
      const grpC = document.createElement("optgroup");
      grpC.label = `🌐 Autres personnalités Auto-XDoG (${matchedCelebs.length})`;
      for (const cel of matchedCelebs) {
        const opt = document.createElement("option");
        opt.value = cel.id;
        opt.textContent = `${cel.name} (${cel.subCategory})`;
        grpC.appendChild(opt);
      }
      presetSelect.appendChild(grpC);
    }

    const matchedShapes = extraShapeKeys
      .map((k) => allPresets[k])
      .filter((item) => item && matches(item));

    if (matchedShapes.length > 0) {
      const grp2 = document.createElement("optgroup");
      grp2.label = `✨ Autres formes (${matchedShapes.length})`;
      for (const s of matchedShapes) {
        const opt = document.createElement("option");
        opt.value = s.id;
        opt.textContent = s.name;
        grp2.appendChild(opt);
      }
      presetSelect.appendChild(grp2);
    }

    if (currentVal && presetSelect.querySelector(`option[value="${currentVal}"]`)) {
      presetSelect.value = currentVal;
    } else if (presetSelect.options.length > 0) {
      presetSelect.selectedIndex = 0;
    }
  }

  let searchTimer = null;
  presetSearch.addEventListener("input", () => {
    populatePresetSelect(presetSearch.value);
    if (searchTimer) clearTimeout(searchTimer);
    if (presetSearch.value.trim() && presetSelect.options.length > 0) {
      const topKey = presetSelect.options[0].value;
      const topPreset = allPresets[topKey];
      if (topKey !== state.presetKey && topPreset) {
        const delay = topPreset.category === "celebrity" ? 380 : 0;
        searchTimer = setTimeout(() => {
          selectPresetByKey(topKey, false);
        }, delay);
      }
    }
  });

  function selectPresetByKey(key, switchStyle = true) {
    const preset = allPresets[key];
    if (!preset) return;
    state.presetKey = key;
    state.subtitle = preset.subtitle;
    if (switchStyle && preset.recommendedStyle) {
      setStyle(preset.recommendedStyle);
    }
    if (preset.category === "celebrity" && preset.wiki) {
      loadCelebrityPortrait(preset);
    } else {
      loadSVG(preset.svg, preset.name);
    }
  }

  let celebReqSeq = 0;
  function loadCelebrityPortrait(preset) {
    const seq = ++celebReqSeq;
    setStatus(`Extraction du visage (XDoG) de <strong>${preset.name}</strong>...`);
    fetch(`/api/portrait-svg?wiki=${encodeURIComponent(preset.wiki)}&detail=76`)
      .then((res) => {
        if (!res.ok) throw new Error(`HTTP ${res.status}`);
        return res.text();
      })
      .then((svgText) => {
        if (seq !== celebReqSeq) return;
        loadSVG(svgText, preset.name);
      })
      .catch(() => {
        if (seq !== celebReqSeq) return;
        setStatus(`<span style="color:#e76f51">Portrait indisponible pour ${preset.name}. Vérifie que server.py tourne.</span>`);
      });
  }

  presetSelect.addEventListener("change", () => {
    selectPresetByKey(presetSelect.value, true);
  });

  titleInput.addEventListener("input", () => {
    state.title = titleInput.value;
  });

  watermarkInput.addEventListener("input", () => {
    state.watermark = watermarkInput.value;
  });

  [stagesInput, stageSecInput, outroSecInput].forEach((el) => {
    el.addEventListener("change", () => {
      parseStages();
      if (state.fourier) {
        const maxNeed = Math.max(...state.stages);
        if (maxNeed > state.fourier.maxK) {
          state.fourier = window.FourierEngine.computeFourier(state.fourier.points, maxNeed);
        }
        precomputeStages();
        restart();
      }
    });
  });

  playPauseBtn.addEventListener("click", () => {
    state.playing = !state.playing;
    playPauseBtn.textContent = state.playing ? "⏸ Pause" : "▶ Play";
  });

  restartBtn.addEventListener("click", () => {
    state.playing = true;
    playPauseBtn.textContent = "⏸ Pause";
    restart();
  });

  recordBtn.addEventListener("click", startRecording);

  // ==========================================================
  // BATCH PRODUCTION MODE (UNATTENDED AUTO-EXPORT TO FOLDER)
  // ==========================================================
  const TOP_20_COUNTRY_IDS = [
    "country_mar", "country_fra", "country_dza", "country_tun", "country_egy",
    "country_esp", "country_ita", "country_deu", "country_jpn", "country_bra",
    "country_usa", "country_can", "country_gbr", "country_tur", "country_sau",
    "country_prt", "country_arg", "country_kor", "country_ind", "country_chn"
  ];

  function addKeysToBatch(keys) {
    let added = 0;
    const existing = new Set(state.batchQueue.map((item) => item.key));
    for (const k of keys) {
      if (!allPresets[k] || existing.has(k)) continue;
      state.batchQueue.push({
        key: k,
        name: allPresets[k].name,
        status: "pending"
      });
      existing.add(k);
      added++;
    }
    renderBatchUI();
    if (added > 0) {
      setStatus(`<strong>${added}</strong> vidéo(s) ajoutée(s) à la file (${state.batchQueue.length} au total).`);
    }
  }

  function renderBatchUI() {
    const total = state.batchQueue.length;
    const estSec = Math.round(total * totalDuration());
    const estMin = estSec >= 60 ? `~${Math.ceil(estSec / 60)} min` : `~${estSec}s`;
    batchCountEl.textContent = total === 0 ? "0 vidéo" : `${total} vidéo${total > 1 ? "s" : ""} (${estMin})`;

    if (total === 0) {
      batchListEl.innerHTML = `<div class="batch-empty">Aucune vidéo dans la file. Clique sur « + Forme actuelle » ou un pack ci-dessus.</div>`;
    } else {
      batchListEl.innerHTML = "";
      state.batchQueue.forEach((item, idx) => {
        const row = document.createElement("div");
        const isCurrent = state.batchRunning && idx === state.batchIndex;
        row.className = "batch-item" + (isCurrent ? " active" : "") + (item.status === "done" ? " done" : "") + (item.status === "error" ? " error" : "");
        const icon =
          item.status === "done" ? "✅" :
          item.status === "recording" ? "⏺" :
          item.status === "saving" ? "💾" :
          item.status === "error" ? "❌" : "⏳";

        const nameSpan = document.createElement("span");
        nameSpan.className = "name";
        nameSpan.textContent = `${icon} ${item.name}`;
        row.appendChild(nameSpan);

        if (!state.batchRunning) {
          const rmBtn = document.createElement("button");
          rmBtn.className = "rm";
          rmBtn.textContent = "×";
          rmBtn.title = "Retirer";
          rmBtn.addEventListener("click", () => {
            state.batchQueue.splice(idx, 1);
            renderBatchUI();
          });
          row.appendChild(rmBtn);
        }
        batchListEl.appendChild(row);
      });
    }

    if (state.batchRunning) {
      batchStartBtn.classList.add("running");
      batchStartBtn.textContent = `⏹ Arrêter le lot (${state.batchIndex + 1}/${total})`;
    } else {
      batchStartBtn.classList.remove("running");
      batchStartBtn.textContent = total > 0 ? `🚀 Lancer la production (${total} vidéo${total > 1 ? "s" : ""})` : "🚀 Lancer la production en lot";
    }
  }

  function recordCurrentOnce() {
    return new Promise((resolve) => {
      state.batchResolveRecording = resolve;
      startRecording();
    });
  }

  async function runBatchProduction() {
    if (state.batchRunning) {
      state.batchRunning = false;
      if (state.recording) stopRecording();
      renderBatchUI();
      setStatus("Production en lot arrêtée par l'utilisateur.");
      return;
    }

    if (state.batchQueue.length === 0) {
      addKeysToBatch([state.presetKey]);
    }

    state.batchRunning = true;
    // Reset any previous error/pending states
    const folder = (batchFolderInput.value || "exports").trim() || "exports";
    const wantMp4 = batchMp4Check.checked ? "1" : "0";
    let doneCount = 0;

    for (let i = 0; i < state.batchQueue.length; i++) {
      if (!state.batchRunning) break;
      const item = state.batchQueue[i];
      if (item.status === "done") {
        doneCount++;
        continue;
      }

      state.batchIndex = i;
      item.status = "recording";
      renderBatchUI();

      // Load preset without changing the user's chosen style
      presetSelect.value = item.key;
      selectPresetByKey(item.key, false);

      setStatus(`📦 Lot <strong>${i + 1}/${state.batchQueue.length}</strong> : enregistrement de <strong>${item.name}</strong>...`);
      const { blob, filename } = await recordCurrentOnce();
      if (!state.batchRunning) break;

      item.status = "saving";
      renderBatchUI();
      setStatus(`📦 Lot <strong>${i + 1}/${state.batchQueue.length}</strong> : sauvegarde ${wantMp4 === "1" ? "+ conversion MP4 " : ""}dans <code>${folder}/</code>...`);

      try {
        const res = await fetch(
          `/api/save-video?filename=${encodeURIComponent(filename)}&folder=${encodeURIComponent(folder)}&mp4=${wantMp4}`,
          {
            method: "POST",
            headers: { "Content-Type": "video/webm" },
            body: blob
          }
        );
        const data = await res.json();
        if (!res.ok || !data.ok) {
          throw new Error(data.error || `HTTP ${res.status}`);
        }
        item.status = "done";
        item.savedRel = data.relativePath;
        doneCount++;
      } catch (err) {
        item.status = "error";
        setStatus(`<span style="color:#e76f51">Erreur sauvegarde (${item.name}) : ${err.message}</span>`);
      }
      renderBatchUI();
    }

    const finishedAll = state.batchRunning;
    state.batchRunning = false;
    state.batchIndex = -1;
    renderBatchUI();
    if (finishedAll) {
      setStatus(`✅ Production en lot terminée : <strong>${doneCount}/${state.batchQueue.length}</strong> vidéo(s) stockée(s) dans <code>${folder}/</code> !`);
    }
  }

  batchAddCurrentBtn.addEventListener("click", () => addKeysToBatch([state.presetKey]));
  batchAddPortraitsBtn.addEventListener("click", () => addKeysToBatch(portraitList.map((p) => p.id)));
  batchAddTopCountriesBtn.addEventListener("click", () => addKeysToBatch(TOP_20_COUNTRY_IDS));
  batchAddAllCountriesBtn.addEventListener("click", () => addKeysToBatch(countryList.map((c) => c.id)));
  batchClearBtn.addEventListener("click", () => {
    if (state.batchRunning) return;
    state.batchQueue = [];
    renderBatchUI();
  });
  batchStartBtn.addEventListener("click", runBatchProduction);

  // Drag & drop SVG or Image upload
  dropzone.addEventListener("click", () => fileInput.click());
  dropzone.addEventListener("dragover", (e) => {
    e.preventDefault();
    dropzone.classList.add("dragover");
  });
  dropzone.addEventListener("dragleave", () => dropzone.classList.remove("dragover"));
  dropzone.addEventListener("drop", (e) => {
    e.preventDefault();
    dropzone.classList.remove("dragover");
    const file = e.dataTransfer.files[0];
    if (file) handleUploadedFile(file);
  });
  fileInput.addEventListener("change", () => {
    const file = fileInput.files[0];
    if (file) handleUploadedFile(file);
    fileInput.value = "";
  });

  thresholdSlider.addEventListener("input", () => {
    thresholdVal.textContent = thresholdSlider.value;
    processUploadedImage(false);
  });

  invertCheck.addEventListener("change", () => {
    processUploadedImage(false);
  });

  showBgImageCheck.addEventListener("change", () => {
    state.showBgImage = showBgImageCheck.checked;
  });

  function handleUploadedFile(file) {
    const baseName = file.name.replace(/\.[^.]+$/, "");
    const niceTitle = baseName.charAt(0).toUpperCase() + baseName.slice(1);

    if (/\.svg$/i.test(file.name) || file.type === "image/svg+xml") {
      const reader = new FileReader();
      reader.onload = () => loadSVG(String(reader.result), niceTitle);
      reader.readAsText(file);
      return;
    }

    if (file.type.startsWith("image/") || /\.(png|jpe?g|webp|gif|bmp)$/i.test(file.name)) {
      const reader = new FileReader();
      reader.onload = () => {
        const img = new Image();
        img.onload = () => {
          state.uploadedImage = img;
          processUploadedImage(true, niceTitle);
        };
        img.onerror = () => {
          setStatus(`<span style="color:#e76f51">Impossible de lire cette image.</span>`);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
      return;
    }

    setStatus(`<span style="color:#e76f51">Format non supporté. Utilise un fichier .png, .jpg, .webp ou .svg.</span>`);
  }

  // Boot with Morocco (first country)
  parseStages();
  populatePresetSelect("");
  const defaultKey = allPresets["country_mar"] ? "country_mar" : Object.keys(allPresets)[0];
  presetSelect.value = defaultKey;
  selectPresetByKey(defaultKey, false);
  requestAnimationFrame(loop);
})();

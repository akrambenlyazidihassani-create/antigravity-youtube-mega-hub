import { SECTION_TEMPLATES } from '../math/trackCoverMode.js';

/**
 * Authentic `y = [track]` (sound.labs8) Mathematical Track Cover Renderer.
 * Reproduces EVERY canonical section of `y = hardtekk`:
 *   1. Intro (`y₁` solo, centered, one gesture = one beat)
 *   2. The Build (`y₁ + y₅` amber accelerating clap-roll + `y₆` purple riser)
 *   3. Drop 1 (`y₁ + y₂ + y₃ + kick`, then `+ y₄` green toms/rim-clicks, then `(y₁ + 5)`, then roll)
 *   4. Half-Speed Time Warp (`x → W(x)` with piecewise curly-brace `W(x)` formula)
 *   5. Drop 2 (`four on the floor`, `the break`, `octave double`, `3 + 3 + 2` finale)
 * Every curve, frequency, and onset is driven by the uploaded song's real 32-partial FFT decomposition.
 */
export class TrackCoverRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
  }

  sampleArr(arr, fps, t) {
    if (!arr || !arr.length) return 0;
    const f = Math.max(0, Math.min(arr.length - 1, t * fps));
    const i0 = Math.floor(f);
    const i1 = Math.min(arr.length - 1, i0 + 1);
    return arr[i0] + (arr[i1] - arr[i0]) * (f - i0);
  }

  drawPlayheadDot(ctx, x, y, color, isDark) {
    ctx.save();
    ctx.fillStyle = isDark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(0, 0, 0, 0.13)';
    ctx.beginPath();
    ctx.arc(x, y, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  /**
   * Draws a crisp, academic, color-coded mathematical function badge beside each curve lane
   * with a subtle translucent paper backing so it stays 100% legible over any waveform.
   */
  drawCurveEquation(ctx, x, y, text, color, isDark, is16x9) {
    ctx.save();
    const fontSize = is16x9 ? 19 : 16;
    ctx.font = `italic 400 ${fontSize}px Georgia, "Times New Roman", serif`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    const tw = ctx.measureText(text).width;
    const padX = 7;
    const padY = 4;
    ctx.fillStyle = isDark ? 'rgba(11, 14, 22, 0.80)' : 'rgba(234, 234, 234, 0.84)';
    ctx.fillRect(x - padX, y - fontSize * 0.5 - padY, tw + padX * 2, fontSize + padY * 2);
    ctx.fillStyle = color;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  /**
   * Draws a crisp, accurate vector flag (zero emoji font issues on Windows/Linux)
   * with rounded corners, subtle shadow, and thin border.
   */
  drawCountryFlag(ctx, iso, x, y, w, h) {
    if (!iso) return;
    const code = iso.toUpperCase();
    const r = Math.min(8, h * 0.14);

    const drawStar = (cx, cy, outerR, innerR, color, strokeOnly = false) => {
      ctx.save();
      ctx.beginPath();
      for (let i = 0; i < 10; i++) {
        const rad = i % 2 === 0 ? outerR : innerR;
        const a = -Math.PI / 2 + (i * Math.PI) / 5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      if (strokeOnly) {
        ctx.strokeStyle = color;
        ctx.lineWidth = Math.max(2, h * 0.055);
        ctx.stroke();
      } else {
        ctx.fillStyle = color;
        ctx.fill();
      }
      ctx.restore();
    };

    const drawPentagram = (cx, cy, rad, color) => {
      ctx.save();
      ctx.strokeStyle = color;
      ctx.lineWidth = Math.max(2.2, h * 0.065);
      ctx.lineJoin = 'miter';
      ctx.beginPath();
      const order = [0, 2, 4, 1, 3];
      for (let i = 0; i < 5; i++) {
        const a = -Math.PI / 2 + (order[i] * Math.PI * 2) / 5;
        const px = cx + Math.cos(a) * rad;
        const py = cy + Math.sin(a) * rad;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    };

    const vTri = (c1, c2, c3) => {
      ctx.fillStyle = c1; ctx.fillRect(x, y, w / 3 + 0.5, h);
      ctx.fillStyle = c2; ctx.fillRect(x + w / 3, y, w / 3 + 0.5, h);
      ctx.fillStyle = c3; ctx.fillRect(x + (2 * w) / 3, y, w / 3 + 0.5, h);
    };
    const hTri = (c1, c2, c3) => {
      ctx.fillStyle = c1; ctx.fillRect(x, y, w, h / 3 + 0.5);
      ctx.fillStyle = c2; ctx.fillRect(x, y + h / 3, w, h / 3 + 0.5);
      ctx.fillStyle = c3; ctx.fillRect(x, y + (2 * h) / 3, w, h / 3 + 0.5);
    };

    ctx.save();
    // Subtle drop shadow
    ctx.shadowColor = 'rgba(0,0,0,0.22)';
    ctx.shadowBlur = 10;
    ctx.shadowOffsetY = 3;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.fill();
    ctx.shadowColor = 'transparent';

    // Clip to rounded flag bounds
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.clip();

    if (code === 'MAR') {
      ctx.fillStyle = '#c1272d';
      ctx.fillRect(x, y, w, h);
      drawPentagram(x + w * 0.5, y + h * 0.52, h * 0.28, '#006233');
    } else if (code === 'FRA') {
      vTri('#002395', '#ffffff', '#ed2939');
    } else if (code === 'ITA') {
      vTri('#009246', '#ffffff', '#ce2b37');
    } else if (code === 'BEL') {
      vTri('#111111', '#fdda24', '#ef3340');
    } else if (code === 'MEX') {
      vTri('#006847', '#ffffff', '#ce1126');
      ctx.fillStyle = '#8b5a2b';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.13, 0, Math.PI * 2);
      ctx.fill();
    } else if (code === 'CAN') {
      ctx.fillStyle = '#d80621'; ctx.fillRect(x, y, w * 0.26, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w * 0.26, y, w * 0.48, h);
      ctx.fillStyle = '#d80621'; ctx.fillRect(x + w * 0.74, y, w * 0.26, h);
      drawStar(x + w * 0.5, y + h * 0.5, h * 0.24, h * 0.11, '#d80621');
    } else if (code === 'DEU') {
      hTri('#111111', '#dd0000', '#ffce00');
    } else if (code === 'NLD') {
      hTri('#ae1c28', '#ffffff', '#21468b');
    } else if (code === 'RUS') {
      hTri('#ffffff', '#0039a6', '#d52b1e');
    } else if (code === 'ESP') {
      ctx.fillStyle = '#aa151b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#f1bf00'; ctx.fillRect(x, y + h * 0.25, w, h * 0.5);
      ctx.fillStyle = '#aa151b'; ctx.fillRect(x + w * 0.24, y + h * 0.36, w * 0.13, h * 0.28);
    } else if (code === 'ARG') {
      hTri('#74acdf', '#ffffff', '#74acdf');
      ctx.fillStyle = '#f6b40e';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.12, 0, Math.PI * 2);
      ctx.fill();
    } else if (code === 'IND') {
      hTri('#ff9933', '#ffffff', '#138808');
      ctx.strokeStyle = '#000080';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.12, 0, Math.PI * 2);
      ctx.stroke();
    } else if (code === 'EGY') {
      hTri('#ce1126', '#ffffff', '#111111');
      ctx.fillStyle = '#c09300';
      ctx.fillRect(x + w * 0.45, y + h * 0.38, w * 0.10, h * 0.24);
    } else if (code === 'UKR') {
      ctx.fillStyle = '#005bbb'; ctx.fillRect(x, y, w, h * 0.5);
      ctx.fillStyle = '#ffd500'; ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
    } else if (code === 'POL') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h * 0.5);
      ctx.fillStyle = '#dc143c'; ctx.fillRect(x, y + h * 0.5, w, h * 0.5);
    } else if (code === 'JPN') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#bc002d';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.3, 0, Math.PI * 2);
      ctx.fill();
    } else if (code === 'BRA') {
      ctx.fillStyle = '#009c3b'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffdf00';
      ctx.beginPath();
      ctx.moveTo(x + w * 0.5, y + h * 0.12);
      ctx.lineTo(x + w * 0.88, y + h * 0.5);
      ctx.lineTo(x + w * 0.5, y + h * 0.88);
      ctx.lineTo(x + w * 0.12, y + h * 0.5);
      ctx.closePath();
      ctx.fill();
      ctx.fillStyle = '#002776';
      ctx.beginPath();
      ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.21, 0, Math.PI * 2);
      ctx.fill();
    } else if (code === 'USA') {
      for (let i = 0; i < 13; i++) {
        ctx.fillStyle = i % 2 === 0 ? '#b22234' : '#ffffff';
        ctx.fillRect(x, y + (i * h) / 13, w, h / 13 + 0.5);
      }
      ctx.fillStyle = '#3c3b6e';
      ctx.fillRect(x, y, w * 0.42, (h * 7) / 13);
      ctx.fillStyle = '#ffffff';
      for (let r2 = 0; r2 < 3; r2++) {
        for (let c2 = 0; c2 < 4; c2++) {
          ctx.beginPath();
          ctx.arc(x + w * (0.07 + c2 * 0.09), y + h * (0.11 + r2 * 0.15), 1.6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    } else if (code === 'GBR' || code === 'AUS') {
      ctx.fillStyle = '#012169'; ctx.fillRect(x, y, w, h);
      ctx.strokeStyle = '#ffffff'; ctx.lineWidth = h * 0.2;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
      ctx.strokeStyle = '#c8102e'; ctx.lineWidth = h * 0.09;
      ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + w, y + h); ctx.moveTo(x + w, y); ctx.lineTo(x, y + h); ctx.stroke();
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + w * 0.41, y, w * 0.18, h);
      ctx.fillRect(x, y + h * 0.37, w, h * 0.26);
      ctx.fillStyle = '#c8102e';
      ctx.fillRect(x + w * 0.445, y, w * 0.11, h);
      ctx.fillRect(x, y + h * 0.42, w, h * 0.16);
    } else if (code === 'DZA') {
      ctx.fillStyle = '#006233'; ctx.fillRect(x, y, w * 0.5, h);
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x + w * 0.5, y, w * 0.5, h);
      ctx.fillStyle = '#d21034';
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.25, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#ffffff';
      ctx.beginPath(); ctx.arc(x + w * 0.55, y + h * 0.5, h * 0.2, 0, Math.PI * 2); ctx.fill();
      drawStar(x + w * 0.59, y + h * 0.5, h * 0.11, h * 0.045, '#d21034');
    } else if (code === 'TUN' || code === 'TUR') {
      ctx.fillStyle = '#e30a17'; ctx.fillRect(x, y, w, h);
      if (code === 'TUN') {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.28, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e30a17';
        ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.19, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x + w * 0.54, y + h * 0.5, h * 0.15, 0, Math.PI * 2); ctx.fill();
        drawStar(x + w * 0.56, y + h * 0.5, h * 0.09, h * 0.038, '#e30a17');
      } else {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(x + w * 0.42, y + h * 0.5, h * 0.24, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#e30a17';
        ctx.beginPath(); ctx.arc(x + w * 0.47, y + h * 0.5, h * 0.19, 0, Math.PI * 2); ctx.fill();
        drawStar(x + w * 0.61, y + h * 0.5, h * 0.11, h * 0.045, '#ffffff');
      }
    } else if (code === 'SAU') {
      ctx.fillStyle = '#006c35'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + w * 0.22, y + h * 0.36, w * 0.56, h * 0.10);
      ctx.fillRect(x + w * 0.26, y + h * 0.62, w * 0.48, h * 0.07);
    } else if (code === 'CHN') {
      ctx.fillStyle = '#de2910'; ctx.fillRect(x, y, w, h);
      drawStar(x + w * 0.22, y + h * 0.32, h * 0.17, h * 0.07, '#ffde00');
      drawStar(x + w * 0.36, y + h * 0.18, h * 0.06, h * 0.025, '#ffde00');
      drawStar(x + w * 0.42, y + h * 0.30, h * 0.06, h * 0.025, '#ffde00');
      drawStar(x + w * 0.42, y + h * 0.44, h * 0.06, h * 0.025, '#ffde00');
      drawStar(x + w * 0.36, y + h * 0.54, h * 0.06, h * 0.025, '#ffde00');
    } else if (code === 'KOR') {
      ctx.fillStyle = '#ffffff'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#cd2e3a';
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.26, Math.PI, 0); ctx.fill();
      ctx.fillStyle = '#0047a0';
      ctx.beginPath(); ctx.arc(x + w * 0.5, y + h * 0.5, h * 0.26, 0, Math.PI); ctx.fill();
    } else if (code === 'PRT') {
      ctx.fillStyle = '#006600'; ctx.fillRect(x, y, w * 0.4, h);
      ctx.fillStyle = '#ff0000'; ctx.fillRect(x + w * 0.4, y, w * 0.6, h);
      ctx.fillStyle = '#ffcc00';
      ctx.beginPath(); ctx.arc(x + w * 0.4, y + h * 0.5, h * 0.2, 0, Math.PI * 2); ctx.fill();
    } else if (code === 'PSE') {
      hTri('#111111', '#ffffff', '#007a3d');
      ctx.fillStyle = '#ce1126';
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(x + w * 0.36, y + h * 0.5);
      ctx.lineTo(x, y + h);
      ctx.closePath();
      ctx.fill();
    } else if (code === 'SWE') {
      ctx.fillStyle = '#006aa7'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#fecc00';
      ctx.fillRect(x + w * 0.3, y, w * 0.14, h);
      ctx.fillRect(x, y + h * 0.41, w, h * 0.18);
    } else if (code === 'CHE') {
      ctx.fillStyle = '#d52b1e'; ctx.fillRect(x, y, w, h);
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(x + w * 0.42, y + h * 0.2, w * 0.16, h * 0.6);
      ctx.fillRect(x + w * 0.28, y + h * 0.4, w * 0.44, h * 0.2);
    } else {
      // Deterministic heraldic vector flag for any other ISO country code
      let hash = 0;
      for (let i = 0; i < code.length; i++) hash = (hash * 31 + code.charCodeAt(i)) >>> 0;
      const palette = ['#0038a8', '#ce1126', '#007a3d', '#fcd116', '#ffffff', '#111111', '#ff7900'];
      const c1 = palette[hash % palette.length];
      const c2 = palette[(hash + 2) % palette.length];
      const c3 = palette[(hash + 4) % palette.length];
      if (hash % 2 === 0) hTri(c1, c2, c3);
      else vTri(c1, c2, c3);
      drawStar(x + w * 0.5, y + h * 0.5, h * 0.16, h * 0.07, c2 === '#ffffff' ? '#ce1126' : '#ffffff');
    }

    ctx.restore();
    // Crisp thin border
    ctx.save();
    ctx.strokeStyle = 'rgba(0,0,0,0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
    ctx.stroke();
    ctx.restore();
  }

  /**
   * Draws a single beat-gesture wave for y1 (like the crisp discontinuous gestures in y = hardtekk),
   * shaped by the song's real bass amplitude (y1) and real pitch contour (y1Hz).
   */
  evalY1Gesture(beatPhase, env1, hz1) {
    const pitchBias = Math.max(-0.45, Math.min(0.45, Math.log2(Math.max(40, hz1) / 95) * 0.5));
    const amp = 0.42 + env1 * 0.58;
    // Alternating downward swoop / upward sweep gestures matching sound.labs8's y1 = sin(...)cos(...)
    const gesture = Math.sin(Math.PI * beatPhase * 1.15) * Math.cos(Math.PI * beatPhase * 0.65);
    return (gesture + pitchBias * 0.45) * amp;
  }

  /**
   * Draws a curved quarter-moon/swoosh accent shape (used for amber y5 clap-rolls and blue y3 swooshes).
   */
  drawSwoosh(ctx, x, y, w, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.moveTo(x, y - h * 0.6);
    ctx.quadraticCurveTo(x + w * 0.25, y + h * 0.35, x + w, y + h * 0.22);
    ctx.lineTo(x + w, y + h * 0.72);
    ctx.quadraticCurveTo(x + w * 0.08, y + h * 0.88, x, y - h * 0.12);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  renderAtTime(bp, t) {
    const ctx = this.ctx;
    const W = bp.canvasW || 1920;
    const H = bp.canvasH || 1080;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }

    const isDark = bp.theme === 'dark';
    const bg = isDark ? '#0b0e16' : '#eaeaea';
    const ink = isDark ? '#f1f5f9' : '#111111';
    const muted = isDark ? '#94a3b8' : '#525252';
    const crimson = isDark ? '#f43f5e' : '#b91c1c';
    const blue = isDark ? '#38bdf8' : '#1d4ed8';
    const green = isDark ? '#4ade80' : '#15803d';
    const amber = isDark ? '#f59e0b' : '#d97706';
    const purple = isDark ? '#c084fc' : '#9333ea';
    const kickCol = isDark ? '#cbd5e1' : '#374151';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    const bands = bp.bands;
    const phraseSec = bp.phraseSec || bands?.autoPhraseSec || 3.2;
    const totalDur = bp.totalDuration || 48;
    const clampedT = Math.max(0, Math.min(totalDur, t));
    const phraseIdx = Math.floor(clampedT / phraseSec);
    const phraseStart = phraseIdx * phraseSec;
    const localT = clampedT - phraseStart;
    const progress = Math.max(0.008, Math.min(1, localT / phraseSec));

    // Map phrase index cleanly onto the 12 canonical y = hardtekk sections (cycles smoothly for 10-min songs)
    const section = SECTION_TEMPLATES[phraseIdx % SECTION_TEMPLATES.length];
    const L = section.layers;
    const fps = bands?.fps || 30;
    const fStart = Math.floor(phraseStart * fps);
    const fEnd = Math.min(bands?.frames || 1, Math.floor((phraseStart + phraseSec) * fps));

    // 1. Top Centered Title: "[Flag] y = [trackName]" + exact section subtitle
    const is16x9 = W >= H;
    const titleY = is16x9 ? 78 : 138;
    const titleSize = is16x9 ? 72 : 60;
    const trackLabel = bp.trackName || 'hardtekk';
    const hasFlag = Boolean(bp.countryIso);
    const flagH = is16x9 ? 54 : 46;
    const flagW = Math.round(flagH * 1.5);
    const flagGap = hasFlag ? 20 : 0;
    const subText =
      phraseIdx === 0 && bp.subtitle
        ? bp.subtitle
        : section.subtitle.replace('{track}', trackLabel);

    ctx.save();
    ctx.textBaseline = 'middle';
    ctx.font = `italic 400 ${titleSize}px Georgia, "Times New Roman", serif`;
    const prefix = 'y = ';
    const pw = ctx.measureText(prefix).width;
    ctx.font = `italic 700 ${titleSize}px Georgia, "Times New Roman", serif`;
    const nw = ctx.measureText(trackLabel).width;
    const totalTitleW = (hasFlag ? flagW + flagGap : 0) + pw + nw;
    let cursorX = (W - totalTitleW) * 0.5;

    if (hasFlag) {
      this.drawCountryFlag(ctx, bp.countryIso, cursorX, titleY - flagH * 0.5, flagW, flagH);
      cursorX += flagW + flagGap;
    }

    ctx.textAlign = 'left';
    ctx.font = `italic 400 ${titleSize}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = ink;
    ctx.fillText(prefix, cursorX, titleY);

    ctx.font = `italic 700 ${titleSize}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = crimson;
    ctx.fillText(trackLabel, cursorX + pw, titleY);

    ctx.textAlign = 'center';
    ctx.font = `italic 400 ${is16x9 ? 27 : 25}px Georgia, "Times New Roman", serif`;
    ctx.fillStyle = muted;
    ctx.fillText(subText, W * 0.5, titleY + (is16x9 ? 50 : 48));
    ctx.restore();

    // 2. Cartesian Axes (with x -> W(x) label during the half-speed warp section!)
    const padX = is16x9 ? 120 : 66;
    const xLeft = padX;
    const xRight = W - padX;
    const plotW = xRight - xLeft;
    const axisY = is16x9 ? H * 0.475 : H * 0.49;
    const axisX = W * 0.5;
    const yTop = is16x9 ? 185 : 320;
    const yBot = is16x9 ? H - 265 : H - 430;
    const laneH = (yBot - yTop) * 0.19;

    ctx.save();
    ctx.strokeStyle = isDark ? 'rgba(241,245,249,0.45)' : 'rgba(17,17,17,0.62)';
    ctx.fillStyle = isDark ? 'rgba(241,245,249,0.55)' : 'rgba(17,17,17,0.72)';
    ctx.lineWidth = 1.8;
    // X-axis
    ctx.beginPath();
    ctx.moveTo(xLeft, axisY);
    ctx.lineTo(xRight, axisY);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(xRight + 10, axisY);
    ctx.lineTo(xRight - 2, axisY - 5);
    ctx.lineTo(xRight - 2, axisY + 5);
    ctx.closePath();
    ctx.fill();

    // Y-axis
    ctx.beginPath();
    ctx.moveTo(axisX, yBot);
    ctx.lineTo(axisX, yTop);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(axisX, yTop - 10);
    ctx.lineTo(axisX - 5, yTop + 2);
    ctx.lineTo(axisX + 5, yTop + 2);
    ctx.closePath();
    ctx.fill();

    ctx.font = 'italic 400 24px Georgia, "Times New Roman", serif';
    ctx.textAlign = 'left';
    if (L.warp) {
      ctx.textAlign = 'right';
      ctx.fillText('x → W(x)', xRight + 6, axisY + 26);
    } else {
      ctx.fillText('x', xRight + 14, axisY + 6);
    }
    ctx.textAlign = 'left';
    ctx.fillText('y', axisX + 12, yTop + 6);

    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.fillStyle = isDark ? 'rgba(255,255,255,0.22)' : 'rgba(0,0,0,0.20)';
    ctx.textAlign = 'right';
    ctx.fillText(bp.brandName || 'sound.labs8', xRight - 14, axisY - 10);
    ctx.restore();

    const xTip = xLeft + plotW * progress;
    const beatsPerPhrase = 8; // 8 beats per sweep (16 half-beats)
    const isIntroSolo = section.id === 'intro';
    const isBuild = section.id === 'build';

    // 3. Layer y1 (Black — Bass / Core Function)
    // In Intro: centered big across the x-axis; in Drop/Build/Warp: neatly below the x-axis
    const y1Base = isIntroSolo ? axisY : axisY + laneH * 0.85;
    const y1Amp = isIntroSolo ? laneH * 1.45 : laneH * 0.72;
    let y1TipY = y1Base;
    const numGestures = L.warp ? 10 : isBuild ? 6 : 16;

    ctx.save();
    ctx.strokeStyle = ink;
    ctx.lineWidth = isIntroSolo ? 3.2 : 2.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    const totalSteps = Math.max(18, Math.floor(520 * progress));
    let prevCell = -1;
    ctx.beginPath();
    for (let i = 0; i <= totalSteps; i++) {
      const u = (i / Math.max(1, totalSteps)) * progress;
      const ti = phraseStart + u * phraseSec;
      const x = xLeft + u * plotW;

      // Apply authentic quadratic time-warp W(u) during the half-speed -> speed-up section!
      const warpedU = L.warp
        ? u < 0.55
          ? u * 0.65
          : 0.55 * 0.65 + (u - 0.55) * 0.65 + (u - 0.55) * (u - 0.55) * (L.warpAccel ? 2.6 : 1.4)
        : u;

      const gPos = warpedU * numGestures;
      const cell = Math.floor(gPos);
      const frac = gPos - cell;
      const env1 = bands ? this.sampleArr(bands.y1, fps, ti) : 0.65;
      const hz1 = bands ? this.sampleArr(bands.y1Hz, fps, ti) : 95;
      const flip = (cell % 4 === 2 || cell % 4 === 3) ? -1 : 1;
      const val = this.evalY1Gesture(frac, env1, hz1) * flip;
      const y = y1Base - val * y1Amp;

      if (i === 0 || cell !== prevCell) {
        ctx.moveTo(x, y);
      } else {
        ctx.lineTo(x, y);
      }
      prevCell = cell;
      y1TipY = y;
    }
    ctx.stroke();
    ctx.restore();
    this.drawPlayheadDot(ctx, xTip, y1TipY, ink, isDark);

    // Live mathematical function label for y1 (Bass)
    const curHz1 = Math.round(bands ? this.sampleArr(bands.y1Hz, fps, clampedT) : 95);
    const curEnv1 = (bands ? this.sampleArr(bands.y1, fps, clampedT) : 0.65).toFixed(2);
    const y1Eq = L.warp
      ? `y₁(W(x)) = ${curEnv1}·sin(2π·${curHz1}·W(x))`
      : `y₁(x) = ${curEnv1}·sin(2π·${curHz1}x)·cos(π·mod(x,2)/2)`;
    this.drawCurveEquation(ctx, xLeft + 6, isIntroSolo ? axisY - y1Amp - 18 : y1Base - laneH * 0.62, y1Eq, ink, isDark, is16x9);

    // 4. Build-only layers: y5 (Amber accelerating clap-roll) + y6 (Purple diagonal riser)
    if (L.y5) {
      const y5Y = axisY - laneH * 0.95;
      let uCur = 0.02;
      let step = 0.095;
      while (uCur < progress) {
        const ti = phraseStart + uCur * phraseSec;
        const env = bands ? Math.max(0.45, this.sampleArr(bands.y3, fps, ti)) : 0.7;
        const x = xLeft + uCur * plotW;
        const sw = Math.max(18, plotW * step * 0.58);
        const sh = 34 + env * 26;
        this.drawSwoosh(ctx, x, y5Y, sw, sh, amber);
        uCur += step;
        step = Math.max(0.022, step * 0.88); // Visually speeds up!
      }
      this.drawCurveEquation(
        ctx,
        xLeft + 6,
        y5Y - 46,
        'y₅(x) = Σ e⁻¹²⁽ˣ⁻ˣⁿ⁾·H(x − xₙ),  Δxₙ = 0.88ⁿ',
        amber,
        isDark,
        is16x9
      );
    }
    if (L.y6) {
      const riserStartY = yBot - laneH * 0.25;
      const riserEndY = axisY;
      const curY = riserStartY + (riserEndY - riserStartY) * progress;
      ctx.save();
      ctx.strokeStyle = purple;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.moveTo(xLeft, riserStartY);
      ctx.lineTo(xTip, curY);
      ctx.stroke();
      ctx.restore();
      const riseHz = Math.round(120 + progress * 1480);
      this.drawCurveEquation(
        ctx,
        xLeft + 6,
        yBot + 24,
        `y₆(x) = m·x + b   [f(t) ↑ ${riseHz} Hz]`,
        purple,
        isDark,
        is16x9
      );
    }

    // 5. Layer y2 (Crimson — Melody / Lead / Harmonic Shift `(y₁ + 5)`)
    if (L.y2) {
      const y2Base = axisY - laneH * 0.65;
      let y2TipY = y2Base;
      ctx.save();
      ctx.strokeStyle = crimson;
      ctx.lineWidth = 2.8;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      let prevWCell = -1;
      for (let i = 0; i <= totalSteps; i++) {
        const u = (i / Math.max(1, totalSteps)) * progress;
        const ti = phraseStart + u * phraseSec;
        const x = xLeft + u * plotW;
        const env2 = bands ? this.sampleArr(bands.y2, fps, ti) : 0.6;
        const hz2 = bands ? this.sampleArr(bands.y2Hz, fps, ti) : 440;

        let y;
        if (L.warp) {
          // In warp section: y2 is (y1(W(x)) + 5), mirroring y1's crisp warped gestures above the axis!
          const warpedU =
            u < 0.55
              ? u * 0.65
              : 0.55 * 0.65 + (u - 0.55) * 0.65 + (u - 0.55) * (u - 0.55) * (L.warpAccel ? 2.6 : 1.4);
          const gPos = warpedU * numGestures;
          const cell = Math.floor(gPos);
          const frac = gPos - cell;
          const flip = (cell % 4 === 2 || cell % 4 === 3) ? -1 : 1;
          const val = this.evalY1Gesture(frac, env2, hz2 * 0.25) * flip;
          y = y2Base - val * laneH * 0.68;
          if (i === 0 || cell !== prevWCell) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
          prevWCell = cell;
        } else {
          // Real melody contour from the song's decomposed y2Hz & y2 envelope
          const melNorm = Math.log2(Math.max(180, hz2) / 440) * 0.55;
          const shiftOff = L.shiftY2 ? 0.25 : 0;
          const wave = (Math.sin(u * Math.PI * beatsPerPhrase * 2) * 0.35 + melNorm + shiftOff) * (0.38 + env2 * 0.72);
          y = y2Base - Math.max(-0.95, Math.min(0.95, wave)) * laneH * 0.68;
          if (i === 0) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }
        y2TipY = y;
      }
      ctx.stroke();
      ctx.restore();
      this.drawPlayheadDot(ctx, xTip, y2TipY, crimson, isDark);

      const curHz2 = Math.round(bands ? this.sampleArr(bands.y2Hz, fps, clampedT) : 440);
      const curEnv2 = (bands ? this.sampleArr(bands.y2, fps, clampedT) : 0.6).toFixed(2);
      const y2Eq = L.warp
        ? `y₂(x) = y₁(W(x)) + 5   [${curHz2} Hz]`
        : L.shiftY2
        ? `y₂(x) = y₁(x) + 5   [${curHz2} Hz]`
        : `y₂(x) = ${curEnv2}·Σ sin(2π·${curHz2}x + φₖ)`;
      this.drawCurveEquation(ctx, xLeft + 6, axisY - 16, y2Eq, crimson, isDark, is16x9);
    }

    // 6. Layer y3 (Royal Blue — Beat Blocks + Curved Swoosh Accents above y2)
    if (L.y3 && bands) {
      const y3Base = axisY - laneH * 1.55;
      let y3TipY = y3Base;
      ctx.save();
      ctx.fillStyle = blue;

      // Plot real detected y3 hits + rhythmic blue swooshes on strong downbeats
      let hitCount = 0;
      for (let f = fStart; f < fEnd; f++) {
        if (!bands.y3Hit[f]) continue;
        const u = (f / fps - phraseStart) / phraseSec;
        if (u < 0 || u > progress) continue;
        const x = xLeft + u * plotW;
        const env3 = bands.y3[f];
        const bw = Math.max(9, plotW * 0.0085);
        const bh = 12 + env3 * 16;
        const yOff = (hitCount % 3 === 1 ? 14 : 0);
        ctx.fillRect(x - bw * 0.5, y3Base + yOff, bw, bh);
        // Every 3rd strong hit draws the signature blue curved swoosh underneath
        if (hitCount % 3 === 2 && env3 > 0.38) {
          this.drawSwoosh(ctx, x - bw, y3Base + 46, 36, 36, blue);
        }
        y3TipY = y3Base + yOff + bh * 0.5;
        hitCount++;
      }
      // Fallback beat-synced blue pulse if a quiet song passage has sparse y3 hits
      if (hitCount === 0) {
        for (let b = 0; b < 16; b++) {
          const u = (b + 0.5) / 16;
          if (u > progress) break;
          const x = xLeft + u * plotW;
          const env3 = this.sampleArr(bands.y3, fps, phraseStart + u * phraseSec);
          ctx.fillRect(x - 5, y3Base + (b % 2) * 12, 10, 10 + env3 * 16);
          if (b % 2 === 1) this.drawSwoosh(ctx, x - 6, y3Base + 46, 32, 32, blue);
          y3TipY = y3Base + 10;
        }
      }
      ctx.restore();
      this.drawPlayheadDot(ctx, xTip, y3TipY, blue, isDark);
      const curEnv3 = (bands ? this.sampleArr(bands.y3, fps, clampedT) : 0.5).toFixed(2);
      this.drawCurveEquation(
        ctx,
        xLeft + 6,
        y3Base - 26,
        `y₃(x) = ${curEnv3}·Σ H(x − xₖ)·e⁻⁸⁽ˣ⁻ˣᵏ⁾`,
        blue,
        isDark,
        is16x9
      );
    }

    // 7. Layer y4 (Forest Green — Toms & Rim Clicks at the top)
    if (L.y4 && bands) {
      const y4Base = yTop + laneH * 0.25;
      let y4TipY = y4Base;
      ctx.save();
      ctx.strokeStyle = green;
      ctx.lineWidth = L.doubleY4 ? 3.4 : 2.8;
      ctx.lineCap = 'round';
      let hCount = 0;
      for (let f = fStart; f < fEnd; f++) {
        if (!bands.y4Hit[f]) continue;
        const u = (f / fps - phraseStart) / phraseSec;
        if (u < 0 || u > progress) continue;
        const x = xLeft + u * plotW;
        const h = 16 + bands.y4[f] * 32;
        ctx.beginPath();
        ctx.moveTo(x, y4Base + 18);
        ctx.quadraticCurveTo(x + 2, y4Base + 18 - h * 0.6, x + 5, y4Base + 18 - h);
        ctx.stroke();
        if (L.doubleY4 && hCount % 2 === 1) {
          ctx.beginPath();
          ctx.moveTo(x + 8, y4Base + 22);
          ctx.lineTo(x + 12, y4Base + 22 - h * 0.85);
          ctx.stroke();
        }
        y4TipY = y4Base + 18 - h * 0.5;
        hCount++;
      }
      ctx.restore();
      this.drawPlayheadDot(ctx, xTip, y4TipY, green, isDark);
      const curEnv4 = (bands ? this.sampleArr(bands.y4, fps, clampedT) : 0.45).toFixed(2);
      this.drawCurveEquation(
        ctx,
        xLeft + 6,
        yTop - 16,
        `y₄(x) = ${curEnv4}·Σ δ(x − tₘ)·e⁻²⁴⁽ˣ⁻ᵗᵐ⁾`,
        green,
        isDark,
        is16x9
      );
    }

    // 8. Layer kick (Charcoal — Real Kick Onset Damped Chirp Bursts + bottom-left formula)
    if (L.kick && bands) {
      const kickBase = yBot - laneH * 0.28;
      let kickTipY = kickBase;
      const hitTimes = [];
      for (let f = fStart; f < fEnd; f++) {
        if (bands.kickHit[f]) hitTimes.push(f / fps);
      }
      // If a calm passage has no detected kick hits, space them cleanly on the detected BPM beat grid
      if (hitTimes.length === 0) {
        const bSec = bands.beatSec || 0.45;
        for (let bt = phraseStart; bt < phraseStart + phraseSec; bt += bSec) {
          hitTimes.push(bt);
        }
      }

      ctx.save();
      ctx.strokeStyle = kickCol;
      ctx.lineWidth = 2.4;
      ctx.beginPath();
      const kSamples = Math.max(16, Math.floor(620 * progress));
      for (let i = 0; i <= kSamples; i++) {
        const u = (i / Math.max(1, kSamples)) * progress;
        const ti = phraseStart + u * phraseSec;
        const x = xLeft + u * plotW;
        let dtHit = 99;
        for (let h = hitTimes.length - 1; h >= 0; h--) {
          if (hitTimes[h] <= ti) {
            dtHit = ti - hitTimes[h];
            break;
          }
        }
        const envK = this.sampleArr(bands.kick, fps, ti);
        const chirp = dtHit < 0.36 ? Math.exp(-6.8 * dtHit) * Math.sin(48 * Math.sqrt(dtHit)) * Math.max(0.45, envK) : 0;
        const y = kickBase - chirp * laneH * 0.48;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        kickTipY = y;
      }
      ctx.stroke();

      ctx.font = '400 21px Georgia, "Times New Roman", serif';
      ctx.fillStyle = muted;
      ctx.textAlign = 'left';
      ctx.fillText(bands.formulas?.kick || 'kick ≈ e⁻²ᵘ · sin(40√u)', xLeft + 4, yBot + 28);
      ctx.restore();
      this.drawPlayheadDot(ctx, xTip, kickTipY, kickCol, isDark);
    }

    // 9. Bottom Color-Coded Equation & Authentic Section Commentary (exact y = hardtekk layout)
    const eqY = is16x9 ? H - 156 : H - 265;
    const eqSize = is16x9 ? 44 : 36;
    ctx.save();
    ctx.textBaseline = 'middle';

    if (section.eqType === 'intro_formula') {
      ctx.textAlign = 'center';
      ctx.font = `italic 400 ${is16x9 ? 28 : 22}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = ink;
      const introEq =
        bands?.formulas?.intro ||
        'y₁ = sin(π(4⌊x/4⌋ + mod(x, 2))/4) · cos(π(4⌊x/4⌋ + mod(x, 2))/2)';
      ctx.fillText(introEq, W * 0.5, eqY);
    } else if (section.eqType === 'warp_piecewise') {
      // Exact half-speed piecewise formula with curly brace!
      const parts = [
        { text: 'y = y₁(W(x)) + ', color: ink },
        { text: '(y₁(W(x)) + 5)', color: crimson },
      ];
      ctx.font = `italic 400 ${is16x9 ? 32 : 26}px Georgia, "Times New Roman", serif`;
      const tw = parts.reduce((a, p) => a + ctx.measureText(p.text).width, 0);
      let cx = (W - tw) * 0.5;
      ctx.textAlign = 'left';
      for (const p of parts) {
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, cx, eqY - 22);
        cx += ctx.measureText(p.text).width;
      }
      // Piecewise brace block
      const bx = W * 0.5 - 210;
      const by = eqY + 34;
      ctx.fillStyle = ink;
      ctx.font = `italic 400 ${is16x9 ? 24 : 20}px Georgia, "Times New Roman", serif`;
      ctx.fillText('W(x) =', bx, by);
      ctx.font = `400 ${is16x9 ? 54 : 44}px Georgia, "Times New Roman", serif`;
      ctx.fillText('{', bx + 84, by + 2);
      ctx.font = `italic 400 ${is16x9 ? 22 : 18}px Georgia, "Times New Roman", serif`;
      ctx.fillText('-8 + 2x                        x < 6', bx + 114, by - 14);
      ctx.fillText('4 + 2(x - 6) + ¼(x - 6)²   x ≥ 6', bx + 114, by + 18);
    } else {
      // Color-coded sum equation matching the active section
      const parts = [{ text: 'y = y₁', color: ink }];
      if (section.eqType === 'build') {
        parts.push({ text: ' + ', color: ink }, { text: 'y₅', color: amber }, { text: ' + ', color: ink }, { text: 'y₆', color: purple });
      } else if (section.eqType === 'y1_y2_y3_kick') {
        parts.push({ text: ' + ', color: ink }, { text: 'y₂', color: crimson }, { text: ' + ', color: ink }, { text: 'y₃', color: blue }, { text: ' + kick', color: kickCol });
      } else if (section.eqType === 'y1_y2_y3_y4_kick') {
        parts.push({ text: ' + ', color: ink }, { text: 'y₂', color: crimson }, { text: ' + ', color: ink }, { text: 'y₃', color: blue }, { text: ' + ', color: ink }, { text: 'y₄', color: green }, { text: ' + kick', color: kickCol });
      } else if (section.eqType === 'y1_shift_y3_y4_kick') {
        parts.push({ text: ' + ', color: ink }, { text: '(y₁ + 5)', color: crimson }, { text: ' + ', color: ink }, { text: 'y₃', color: blue }, { text: ' + ', color: ink }, { text: 'y₄', color: green }, { text: ' + kick', color: kickCol });
      } else if (section.eqType === 'y1_y2_y3_y4_y4_kick') {
        parts.push({ text: ' + ', color: ink }, { text: 'y₂', color: crimson }, { text: ' + ', color: ink }, { text: 'y₃', color: blue }, { text: ' + ', color: ink }, { text: 'y₄', color: green }, { text: ' + ', color: ink }, { text: 'y₄', color: green }, { text: ' + kick', color: kickCol });
      }

      ctx.font = `italic 400 ${eqSize}px Georgia, "Times New Roman", serif`;
      const totalW = parts.reduce((acc, p) => acc + ctx.measureText(p.text).width, 0);
      let curX = (W - totalW) * 0.5;
      ctx.textAlign = 'left';
      for (const p of parts) {
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, curX, eqY);
        curX += ctx.measureText(p.text).width;
      }
    }

    // Bottom italic commentary + live dominant Hz readout
    if (section.commentary) {
      let liveHz = '';
      if (bands && bands.frames) {
        const fNow = Math.max(0, Math.min(bands.frames - 1, Math.floor(clampedT * fps)));
        const pOff = bands.partialFreqs ? fNow * (bands.numPartials || 32) : -1;
        const b0 = Math.round((pOff >= 0 ? bands.partialFreqs[pOff] : 0) || bands.y1Hz?.[fNow] || 80);
        const m0 = Math.round(
          (pOff >= 0 ? bands.partialFreqs[pOff + (bands.numBassPartials || 6)] : 0) || bands.y2Hz?.[fNow] || 440
        );
        liveHz = `   ·   f₁=${b0}Hz, f₂=${m0}Hz`;
      }
      ctx.textAlign = 'center';
      ctx.font = `italic 400 ${is16x9 ? 25 : 22}px Georgia, "Times New Roman", serif`;
      ctx.fillStyle = muted;
      ctx.fillText(`${section.commentary}${liveHz}`, W * 0.5, eqY + 52);
    }
    ctx.restore();
  }
}

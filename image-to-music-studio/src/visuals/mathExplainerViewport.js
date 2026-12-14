import katex from 'katex';
import { MATH_THEMES, easeOutCubic, formatArea } from '../math/mathExplainerMode.js';

function stripDollarMath(line) {
  const trimmed = line.trim();
  if (trimmed.startsWith('$') && trimmed.endsWith('$') && trimmed.length >= 2) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
}

/**
 * 60fps Manim / 3Blue1Brown-style Math Explainer Renderer.
 * - Draws pure-black axes, curve draw-in, positive/negative signed-area sweep, and area labels on Canvas2D.
 * - Renders razor-sharp KaTeX LaTeX title & step-by-step equations in an overlay div inside #stage.
 */
export class MathExplainerRenderer {
  constructor(canvas, overlayEl) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.overlay = overlayEl;
    this.lastBpId = null;
    this.titleEl = null;
    this.stepEls = [];
  }

  ensureOverlay(bp) {
    if (!this.overlay || this.lastBpId === bp.id) return;
    this.lastBpId = bp.id;
    const theme = MATH_THEMES[bp.theme] || MATH_THEMES.lavender;
    const is16x9 = bp.aspect === '16:9';

    this.overlay.innerHTML = '';

    // Title
    const titleEl = document.createElement('div');
    titleEl.className = 'math-exp-title';
    titleEl.textContent = bp.title;
    titleEl.style.color = theme.title;
    titleEl.style.top = is16x9 ? '9%' : '7%';
    titleEl.style.fontSize = is16x9 ? '54px' : '48px';
    this.overlay.appendChild(titleEl);
    this.titleEl = titleEl;

    // Step-by-step equations
    const steps = bp.steps || [];
    const numSteps = steps.length;
    this.stepEls = steps.map((rawLine, idx) => {
      const isHl = rawLine.startsWith('!');
      const textLine = isHl ? rawLine.slice(1).trim() : rawLine;
      const el = document.createElement('div');
      el.className = 'math-exp-step';
      el.style.color = isHl ? theme.highlight : '#e5e7eb';
      el.style.left = is16x9 ? '7.5%' : '10%';
      const baseTopPct = is16x9
        ? 24 + idx * Math.min(13.5, 62 / Math.max(1, numSteps))
        : 16 + idx * Math.min(7.5, 34 / Math.max(1, numSteps));
      el.dataset.baseTop = String(baseTopPct);
      el.style.top = `${baseTopPct}%`;
      el.style.fontSize = is16x9 ? '42px' : '36px';

      const tex = stripDollarMath(textLine);
      try {
        katex.render(tex, el, { throwOnError: false, displayMode: false });
      } catch {
        el.textContent = textLine;
      }
      this.overlay.appendChild(el);
      return el;
    });
  }

  renderAtTime(bp, tSec) {
    const ctx = this.ctx;
    const W = bp.canvasW || 1920;
    const H = bp.canvasH || 1080;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }

    this.ensureOverlay(bp);

    const theme = MATH_THEMES[bp.theme] || MATH_THEMES.lavender;
    const is16x9 = bp.aspect === '16:9';
    const dur = Math.max(0.1, bp.totalDuration || 12);
    const t = Math.max(0, Math.min(1, tSec / dur));

    // 1. Pure black Manim background
    ctx.fillStyle = '#000000';
    ctx.fillRect(0, 0, W, H);

    // 2. Title animation (0.00 -> 0.12)
    if (this.titleEl) {
      this.titleEl.style.opacity = easeOutCubic(t / 0.12).toFixed(3);
    }

    // 3. Plot box matching math_generator.py axes coordinates
    const plotX = is16x9 ? W * 0.5 : W * 0.1;
    const plotW = is16x9 ? W * 0.44 : W * 0.8;
    const plotH = is16x9 ? H * 0.66 : H * 0.36;
    const plotY = is16x9 ? H * (1 - 0.14 - 0.66) : H * (1 - 0.1 - 0.36);

    const xLo = bp.xLo;
    const xHi = bp.xHi;
    const yLo = bp.yLo;
    const yHi = bp.yHi;
    const toPxX = (x) => plotX + ((x - xLo) / (xHi - xLo)) * plotW;
    const toPxY = (y) => plotY + plotH - ((y - yLo) / (yHi - yLo)) * plotH;

    const xs = bp.xs || [];
    const ys = bp.ys || [];
    const n = xs.length;

    ctx.save();
    ctx.beginPath();
    ctx.rect(plotX, plotY, plotW, plotH);
    ctx.clip();

    // 4. Axes fade-in (0.06 -> 0.18)
    const axesAlpha = easeOutCubic((t - 0.06) / 0.12);
    if (axesAlpha > 0.01) {
      ctx.strokeStyle = `rgba(107, 114, 128, ${(axesAlpha * 0.9).toFixed(3)})`;
      ctx.lineWidth = 3.2;
      const y0 = toPxY(0);
      const x0 = toPxX(0);
      if (y0 >= plotY && y0 <= plotY + plotH) {
        ctx.beginPath();
        ctx.moveTo(plotX, y0);
        ctx.lineTo(plotX + plotW, y0);
        ctx.stroke();
      }
      if (x0 >= plotX && x0 <= plotX + plotW) {
        ctx.beginPath();
        ctx.moveTo(x0, plotY);
        ctx.lineTo(x0, plotY + plotH);
        ctx.stroke();
      }
    }

    // 5. Shaded signed-area sweep-in (0.36 -> 0.72)
    const shadeP = easeOutCubic((t - 0.36) / 0.36);
    if (shadeP > 0.005 && n >= 2) {
      const sEnd = Math.max(2, Math.min(n, Math.floor(shadeP * n)));
      const yZero = toPxY(0);

      // Draw contiguous positive & negative polygons cleanly
      const drawSignedFill = (positive) => {
        ctx.fillStyle = positive ? theme.posFill : theme.negFill;
        ctx.globalAlpha = positive ? 0.72 : 0.78;
        let i = 0;
        while (i < sEnd) {
          const ok = (v) => (positive ? v >= 0 : v < 0);
          if (!ok(ys[i])) {
            i++;
            continue;
          }
          let j = i;
          while (j < sEnd && ok(ys[j])) j++;
          if (j - i >= 2) {
            ctx.beginPath();
            ctx.moveTo(toPxX(xs[i]), yZero);
            for (let k = i; k < j; k++) {
              ctx.lineTo(toPxX(xs[k]), toPxY(ys[k]));
            }
            ctx.lineTo(toPxX(xs[j - 1]), yZero);
            ctx.closePath();
            ctx.fill();
          }
          i = j;
        }
        ctx.globalAlpha = 1;
      };

      drawSignedFill(true);
      drawSignedFill(false);

      // Region area labels appear as sweep passes each centroid
      const currentX = xs[sEnd - 1];
      const regions = bp.regions || [];
      ctx.font = `italic 600 ${is16x9 ? 36 : 32}px "KaTeX_Main", Georgia, serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let r = 0; r < regions.length; r++) {
        const reg = regions[r];
        if (currentX >= reg.cx) {
          const lblAlpha = easeOutCubic(
            (currentX - reg.cx) / Math.max(0.15, (bp.xMax - bp.xMin) * 0.18)
          );
          ctx.fillStyle = `rgba(229, 231, 235, ${lblAlpha.toFixed(3)})`;
          ctx.fillText(formatArea(reg.area), toPxX(reg.cx), toPxY(reg.cy));
        }
      }
    }

    // 6. Curve draw-in (0.14 -> 0.42)
    const curveP = easeOutCubic((t - 0.14) / 0.28);
    if (curveP > 0.005 && n >= 2) {
      const endI = Math.max(2, Math.min(n, Math.floor(curveP * n)));
      ctx.strokeStyle = theme.curve;
      ctx.lineWidth = 5.4;
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.beginPath();
      ctx.moveTo(toPxX(xs[0]), toPxY(ys[0]));
      for (let i = 1; i < endI; i++) {
        ctx.lineTo(toPxX(xs[i]), toPxY(ys[i]));
      }
      ctx.stroke();
    }

    ctx.restore();

    // 7. Step-by-step KaTeX equations animation
    const numSteps = this.stepEls.length;
    if (numSteps > 0) {
      const stepStart = 0.08;
      const stepSpan = 0.76;
      const perStep = stepSpan / Math.max(1, numSteps);
      for (let idx = 0; idx < numSteps; idx++) {
        const el = this.stepEls[idx];
        const st = (t - (stepStart + idx * perStep)) / Math.max(0.08, perStep * 0.7);
        const alpha = easeOutCubic(st);
        const baseTop = Number(el.dataset.baseTop) || 24;
        const slidePct = (1 - alpha) * 1.8;
        el.style.opacity = alpha.toFixed(3);
        el.style.top = `${(baseTop + slidePct).toFixed(2)}%`;
      }
    }
  }
}

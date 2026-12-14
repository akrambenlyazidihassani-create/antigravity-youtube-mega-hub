import { evalFourierChain } from '../math/fourierMusic.js';

/**
 * Glowing 2D Fourier Epicycle Portrait & Oscilloscope Viewport (940x420).
 * Progressively increases epicycle count from 4 -> 96 across the 8 musical functions,
 * so the viewer watches Cristiano Ronaldo (or any uploaded SVG/PNG) crystallize in sync with the music!
 */
export class FourierEpicycleViewport {
  constructor(canvas, width = 940, height = 420) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = canvas.getContext('2d');
  }

  renderAtTime(blueprint, t) {
    const ctx = this.ctx;
    const { width, height } = this;
    const { sectionSec, sections, epicycles, contour, beatSec } = blueprint;

    const secIdx = Math.min(7, Math.max(0, Math.floor(t / sectionSec)));
    const sec = sections[secIdx];
    const localT = Math.max(0, Math.min(sectionSec, t - sec.startTime));
    const u = localT / sectionSec;
    const color = sec.color;
    const nTerms = sec.epicycleCount;

    // Background & subtle blueprint grid
    ctx.fillStyle = '#04060b';
    ctx.fillRect(0, 0, width, height);

    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= width; x += 47) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = 0; y <= height; y += 42) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }
    ctx.restore();

    const cx = width * 0.5;
    const cy = height * 0.52;
    const beatPulse = 1 + 0.035 * Math.exp(-((t / beatSec) % 1) * 9);
    const scale = Math.min(width, height) * 0.44 * beatPulse;

    // 1. Subtle ghost reference silhouette (stronger in early sections as a teaser)
    ctx.save();
    ctx.strokeStyle = `${color}24`;
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    contour.forEach((p, idx) => {
      const px = cx + p.x * scale;
      const py = cy + p.y * scale;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // 2. Glowing traced Fourier path up to current u
    const traceSamples = 420;
    const maxSample = Math.max(2, Math.floor(traceSamples * u));
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = secIdx === 7 ? 2.6 : 2.4;
    ctx.shadowColor = color;
    ctx.shadowBlur = secIdx === 7 ? 16 : 10;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.beginPath();
    for (let i = 0; i <= maxSample; i++) {
      const uu = i / traceSamples;
      const pt = evalFourierChain(epicycles, uu, nTerms);
      const px = cx + pt.x * scale;
      const py = cy + pt.y * scale;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // 3. Rotating Fourier Epicycle circles & vector arms
    const cur = evalFourierChain(epicycles, u, nTerms);
    ctx.save();
    const maxCirclesToDraw = Math.min(cur.joints.length - 1, 26);
    for (let i = 1; i <= maxCirclesToDraw; i++) {
      const j = cur.joints[i];
      const rPx = j.r * scale;
      if (rPx < 2.2) continue;

      // Epicycle ring
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.arc(cx + j.cx * scale, cy + j.cy * scale, rPx, 0, Math.PI * 2);
      ctx.stroke();

      // Vector radius arm
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.45)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      ctx.moveTo(cx + j.cx * scale, cy + j.cy * scale);
      ctx.lineTo(cx + j.x * scale, cy + j.y * scale);
      ctx.stroke();
    }

    // Glowing laser tip at the pen position
    const tipX = cx + cur.x * scale;
    const tipY = cy + cur.y * scale;
    ctx.shadowColor = '#ffffff';
    ctx.shadowBlur = 18;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tipX, tipY, 6.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 4. Live Epicycle count badge in top-right corner
    ctx.save();
    ctx.font = '600 18px ui-monospace, SFMono-Regular, monospace';
    ctx.fillStyle = color;
    ctx.textAlign = 'right';
    ctx.fillText(`N = ${nTerms} epicycles`, width - 20, 32);
    ctx.fillStyle = 'rgba(255,255,255,0.48)';
    ctx.textAlign = 'left';
    ctx.fillText(`z(t) = (${cur.x.toFixed(2)}, ${(-cur.y).toFixed(2)})`, 20, 32);
    ctx.restore();
  }
}

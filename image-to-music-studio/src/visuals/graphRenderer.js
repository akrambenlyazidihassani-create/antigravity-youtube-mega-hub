/**
 * Live 2D Mathematical Signal Graph (940x240) synced to the active Image-to-Music layer.
 */
export class LiveSignalGraph {
  constructor(canvas, width = 940, height = 240) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = canvas.getContext('2d');
  }

  renderAtTime(blueprint, t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const {
      beatSec,
      sectionSec,
      sections,
      contour,
      melodyDigits,
      melodyLabels,
      curvatureSteps,
      dropDigits,
      dropLabels,
    } = blueprint;

    const secIdx = Math.min(7, Math.max(0, Math.floor(t / sectionSec)));
    const sec = sections[secIdx];
    const localT = Math.max(0, Math.min(sectionSec, t - sec.startTime));
    const progress = localT / sectionSec;
    const color = sec.color;

    const padL = 24;
    const padR = 24;
    const padT = 30;
    const padB = 20;
    const plotW = this.width - padL - padR;
    const plotH = this.height - padT - padB;
    const isBipolar = secIdx === 0 || secIdx === 5;
    const baseY = isBipolar ? padT + plotH * 0.5 : this.height - padB;

    // Axes
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, this.height - padB);
    ctx.moveTo(padL, baseY);
    ctx.lineTo(padL + plotW, baseY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.0;
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    let headX = padL;
    let headY = baseY;

    if (secIdx === 0 || secIdx === 5) {
      // Continuous x(t) or XY signal from actual contour
      const samples = 256;
      const maxI = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const u = i / samples;
        const pt = contour[i % contour.length];
        const x = padL + u * plotW;
        const val = secIdx === 0 ? pt.x : (pt.x - pt.y) * 0.65;
        const y = baseY - val * (plotH * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 1) {
      // Falling exponential kick
      const samples = 360;
      const maxI = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const u = i / samples;
        const x = padL + u * plotW;
        const tau = ((u * 8) % 1) * beatSec;
        const yNorm = Math.exp(-18 * tau);
        const y = baseY - yNorm * (plotH * 0.88);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 2) {
      // Y-Melody steps labeled with real extracted notes
      const total = melodyDigits.length;
      const active = progress * total;
      const stepW = plotW / total;
      ctx.beginPath();
      ctx.font = '600 15px "Times New Roman", Georgia, serif';
      ctx.textAlign = 'center';
      for (let s = 0; s < Math.ceil(active); s++) {
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - ((melodyDigits[s] + 1) / 10.5) * (plotH * 0.86);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(melodyLabels[s], x0 + stepW * 0.5, y - 8);
        ctx.restore();
      }
      ctx.stroke();
    } else if (secIdx === 3) {
      // Triangle arpeggio
      const total = 24;
      const active = progress * total;
      const stepW = plotW / total;
      ctx.beginPath();
      for (let s = 0; s < Math.ceil(active); s++) {
        const deg = 3 - Math.abs((s % 6) - 3);
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - ((deg + 1) / 4.5) * (plotH * 0.85);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 4) {
      // Curvature spikes kappa(t)
      const total = curvatureSteps.length;
      const active = progress * total;
      const stepW = plotW / total;
      ctx.beginPath();
      for (let s = 0; s < Math.ceil(active); s++) {
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - curvatureSteps[s] * (plotH * 0.86);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 6) {
      // Radius |z(t)|^2 wobble curve
      const samples = 256;
      const maxI = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const u = i / samples;
        const pt = contour[i % contour.length];
        const rad = Math.min(1, Math.hypot(pt.x, pt.y) * 1.12);
        const x = padL + u * plotW;
        const y = baseY - rad * rad * (plotH * 0.86);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else {
      // Function 8: Fourier Harmonic Magnitude Spectrum bars (|c_k|)
      const total = Math.min(16, dropDigits.length);
      const active = progress * total;
      const stepW = plotW / total;
      ctx.beginPath();
      ctx.font = '600 14px ui-monospace, monospace';
      ctx.textAlign = 'center';
      for (let s = 0; s < Math.ceil(active); s++) {
        const x0 = padL + s * stepW;
        const p0 = x0 + stepW * 0.16;
        const p1 = x0 + stepW * 0.84;
        const curEnd = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - ((dropDigits[s] + 1) / 10.5) * (plotH * 0.85);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(Math.min(p0, curEnd), baseY);
        if (curEnd > p0) {
          ctx.lineTo(p0, y);
          ctx.lineTo(Math.min(p1, curEnd), y);
          if (curEnd >= p1) {
            ctx.lineTo(p1, baseY);
            ctx.lineTo(curEnd, baseY);
          }
        }
        headX = curEnd;
        headY = curEnd > p0 && curEnd < p1 ? y : baseY;
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.85)';
        ctx.fillText(dropLabels[s], (p0 + p1) * 0.5, y - 8);
        ctx.restore();
      }
      ctx.stroke();
    }

    ctx.restore();

    // Glowing playhead dot
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(headX, headY, 8, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }
}

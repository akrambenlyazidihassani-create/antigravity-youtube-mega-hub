import { getWobbleRate } from '../math/blueprint.js';

export class LiveGraphRenderer {
  constructor(canvas, width = 940, height = 310) {
    this.canvas = canvas;
    this.width = width;
    this.height = height;
    this.canvas.width = width;
    this.canvas.height = height;
    this.ctx = canvas.getContext('2d');
  }

  drawAxes(ctx, padL, padR, padT, padB, baselineY) {
    const w = this.width - padL - padR;
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, this.height - padB);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(padL, baselineY);
    ctx.lineTo(padL + w, baselineY);
    ctx.stroke();

    for (let i = 1; i <= 8; i++) {
      const tx = padL + (w * i) / 8;
      ctx.beginPath();
      ctx.moveTo(tx, baselineY - 5);
      ctx.lineTo(tx, baselineY + 5);
      ctx.stroke();
    }
    ctx.restore();
  }

  drawPlayhead(ctx, x, y, color) {
    ctx.save();
    ctx.shadowColor = color;
    ctx.shadowBlur = 14;
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(x, y, 8.5, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.restore();
  }

  renderAtTime(blueprint, t) {
    const ctx = this.ctx;
    ctx.clearRect(0, 0, this.width, this.height);

    const {
      beatSec,
      sectionSec,
      sections,
      melodyDigits,
      melodyLabels,
      dropDigits,
      dropLabels,
      gatePattern,
      bassDrive,
    } = blueprint;

    const secIdx = Math.min(7, Math.max(0, Math.floor(t / sectionSec)));
    const sec = sections[secIdx];
    const localT = Math.max(0, Math.min(sectionSec, t - sec.startTime));
    const progress = localT / sectionSec;

    const padL = 26;
    const padR = 26;
    const padT = 34;
    const padB = 24;
    const plotW = this.width - padL - padR;
    const plotH = this.height - padT - padB;
    const color = sec.color;

    const isBipolar = secIdx === 0;
    const baselineY = isBipolar ? padT + plotH * 0.5 : this.height - padB;
    this.drawAxes(ctx, padL, padR, padT, padB, baselineY);

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.2;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.shadowColor = color;
    ctx.shadowBlur = 8;

    let headX = padL;
    let headY = baselineY;

    if (secIdx === 0) {
      const samples = 420;
      const maxIdx = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const u = i / samples;
        const x = padL + u * plotW;
        const simBeat = u * 4;
        const sub16 = Math.floor(simBeat * 4) % 4;
        const tau = (simBeat * 4 - Math.floor(simBeat * 4)) * (beatSec / 4);
        let val = 0;
        if (sub16 !== 0) {
          const env = Math.exp(-tau / 0.045);
          val = Math.tanh((bassDrive * 0.7) * Math.sin(2 * Math.PI * (3.2 * tau * 40 + 2 * (1 - Math.exp(-30 * tau))))) * env;
        }
        const y = baselineY - val * (plotH * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 1) {
      const samples = 460;
      const maxIdx = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      for (let i = 0; i <= maxIdx; i++) {
        const u = i / samples;
        const x = padL + u * plotW;
        const simBeat = u * 8;
        const fracBeat = simBeat - Math.floor(simBeat);
        const tau = fracBeat * beatSec;
        const yNorm = Math.exp(-18 * tau) + 0.08 * Math.sin(140 * tau) * Math.exp(-8 * tau);
        const y = baselineY - Math.max(0, Math.min(1, yNorm)) * (plotH * 0.88);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 2 || secIdx === 5) {
      const totalSteps = melodyDigits.length;
      const activeFloat = progress * totalSteps;
      const stepW = plotW / totalSteps;

      if (secIdx === 5) {
        ctx.save();
        ctx.strokeStyle = 'rgba(244, 114, 182, 0.35)';
        ctx.lineWidth = 2.4;
        ctx.shadowBlur = 0;
        ctx.beginPath();
        for (let s = 0; s < Math.ceil(activeFloat); s++) {
          const d = (melodyDigits[s] + 5) % 10;
          const x0 = padL + s * stepW;
          const x1 = padL + Math.min(s + 1, activeFloat) * stepW;
          const y = baselineY - ((d + 1) / 11) * (plotH * 0.72);
          if (s === 0) ctx.moveTo(x0, baselineY);
          ctx.lineTo(x0, y);
          ctx.lineTo(x1, y);
        }
        ctx.stroke();
        ctx.restore();
      }

      ctx.beginPath();
      ctx.font = '600 17px "Times New Roman", Georgia, serif';
      ctx.textAlign = 'center';

      for (let s = 0; s < Math.ceil(activeFloat); s++) {
        const d = melodyDigits[s];
        const lbl = melodyLabels[s];
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, activeFloat) * stepW;
        const y = baselineY - ((d + 1) / 10.5) * (plotH * 0.88);
        if (s === 0) ctx.moveTo(x0, baselineY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(lbl, (x0 + x0 + stepW) * 0.5, y - 10);
        ctx.restore();
      }
      ctx.stroke();
    } else if (secIdx === 3) {
      const totalSteps = 32;
      const activeFloat = progress * totalSteps;
      const stepW = plotW / totalSteps;
      ctx.beginPath();
      for (let s = 0; s < Math.ceil(activeFloat); s++) {
        const deg = 3 - Math.abs((s % 6) - 3);
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, activeFloat) * stepW;
        const y = baselineY - ((deg + 1) / 4.5) * (plotH * 0.85);
        if (s === 0) ctx.moveTo(x0, baselineY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 4) {
      const totalSteps = 32;
      const activeFloat = progress * totalSteps;
      const stepW = plotW / totalSteps;
      ctx.beginPath();
      for (let s = 0; s < Math.ceil(activeFloat); s++) {
        const active = gatePattern[s % gatePattern.length];
        const h = active ? 0.3 + ((s * 3) % 5) * 0.14 : 0.0;
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, activeFloat) * stepW;
        const y = baselineY - h * (plotH * 0.86);
        if (s === 0) ctx.moveTo(x0, baselineY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 6) {
      const samples = 480;
      const maxIdx = Math.max(1, Math.floor(samples * progress));
      ctx.beginPath();
      let phaseAcc = 0;
      for (let i = 0; i <= maxIdx; i++) {
        const u = i / samples;
        const x = padL + u * plotW;
        const localBeat = u * 8;
        const r = getWobbleRate(localBeat);
        if (i > 0) phaseAcc += (Math.PI * (8 / samples)) / r;
        const s = Math.sin(phaseAcc);
        const y = baselineY - s * s * (plotH * 0.84);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else if (secIdx === 7) {
      const totalSteps = Math.min(16, dropDigits.length);
      const activeFloat = progress * totalSteps;
      const stepW = plotW / totalSteps;
      ctx.beginPath();
      ctx.font = '600 16px "Times New Roman", Georgia, serif';
      ctx.textAlign = 'center';

      for (let s = 0; s < Math.ceil(activeFloat); s++) {
        const d = dropDigits[s];
        const lbl = dropLabels[s];
        const x0 = padL + s * stepW;
        const pulseStart = x0 + stepW * 0.14;
        const pulseEnd = x0 + stepW * 0.86;
        const curEnd = padL + Math.min(s + 1, activeFloat) * stepW;
        const y = baselineY - ((d + 0.8) / 10.2) * (plotH * 0.88);

        if (s === 0) ctx.moveTo(x0, baselineY);
        ctx.lineTo(Math.min(pulseStart, curEnd), baselineY);
        if (curEnd > pulseStart) {
          ctx.lineTo(pulseStart, y);
          ctx.lineTo(Math.min(pulseEnd, curEnd), y);
          if (curEnd >= pulseEnd) {
            ctx.lineTo(pulseEnd, baselineY);
            ctx.lineTo(curEnd, baselineY);
          }
        }
        headX = curEnd;
        headY = curEnd > pulseStart && curEnd < pulseEnd ? y : baselineY;

        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(lbl, (pulseStart + pulseEnd) * 0.5, y - 10);
        ctx.restore();
      }
      ctx.stroke();
    }

    ctx.restore();
    this.drawPlayhead(ctx, headX, headY, color);
  }
}

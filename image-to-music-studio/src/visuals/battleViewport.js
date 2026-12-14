import { evalFourierChain } from '../math/fourierMusic.js';

/**
 * Split-screen VS Fourier Epicycle Canvas (940x420) + Live Scoreboard Bar Graph (940x240)
 * for comparing 2 countries head-to-head!
 */
export class BattleViewportRenderer {
  constructor(epicycleCanvas, graphCanvas) {
    this.epCanvas = epicycleCanvas;
    this.epCtx = epicycleCanvas.getContext('2d');
    this.gCanvas = graphCanvas;
    this.gCtx = graphCanvas.getContext('2d');
  }

  drawSingleCountry(ctx, country, cx, cy, scale, u, nTerms, isActive, beatPulse) {
    const { bp, color, name, scores } = country;
    const s = scale * (isActive ? beatPulse : 0.94);

    // Subtle ghost outline
    ctx.save();
    ctx.strokeStyle = isActive ? `${color}30` : 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    bp.contour.forEach((p, idx) => {
      const px = cx + p.x * s;
      const py = cy + p.y * s;
      if (idx === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    });
    ctx.closePath();
    ctx.stroke();
    ctx.restore();

    // Glowing Fourier trace
    const traceSamples = 320;
    const maxI = isActive ? Math.max(2, Math.floor(traceSamples * u)) : traceSamples;
    ctx.save();
    ctx.strokeStyle = isActive ? color : `${color}55`;
    ctx.lineWidth = isActive ? 2.8 : 1.8;
    ctx.shadowColor = color;
    ctx.shadowBlur = isActive ? 16 : 0;
    ctx.lineJoin = 'round';
    ctx.beginPath();
    for (let i = 0; i <= maxI; i++) {
      const uu = i / traceSamples;
      const pt = evalFourierChain(bp.epicycles, uu, nTerms);
      const px = cx + pt.x * s;
      const py = cy + pt.y * s;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.stroke();
    ctx.restore();

    // Rotating epicycles when active
    if (isActive) {
      const cur = evalFourierChain(bp.epicycles, u, nTerms);
      ctx.save();
      const maxC = Math.min(cur.joints.length - 1, 18);
      for (let i = 1; i <= maxC; i++) {
        const j = cur.joints[i];
        const rPx = j.r * s;
        if (rPx < 2) continue;
        ctx.strokeStyle = 'rgba(255,255,255,0.16)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.arc(cx + j.cx * s, cy + j.cy * s, rPx, 0, Math.PI * 2);
        ctx.stroke();

        ctx.strokeStyle = 'rgba(255,255,255,0.45)';
        ctx.beginPath();
        ctx.moveTo(cx + j.cx * s, cy + j.cy * s);
        ctx.lineTo(cx + j.x * s, cy + j.y * s);
        ctx.stroke();
      }
      ctx.shadowColor = '#fff';
      ctx.shadowBlur = 16;
      ctx.fillStyle = '#fff';
      ctx.beginPath();
      ctx.arc(cx + cur.x * s, cy + cur.y * s, 5.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Country name label at top of half
    ctx.save();
    ctx.font = '700 22px system-ui, -apple-system, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillStyle = isActive ? color : 'rgba(255,255,255,0.45)';
    ctx.fillText(name.toUpperCase(), cx, 36);
    if (isActive) {
      ctx.font = '700 14px ui-monospace, monospace';
      ctx.fillStyle = '#ffffff';
      ctx.fillText('● PLAYING', cx, 58);
    }
    ctx.restore();
  }

  renderAtTime(battle, t) {
    const ctx = this.epCtx;
    const w = this.epCanvas.width;
    const h = this.epCanvas.height;
    const { sectionSec, beatSec, sections, countryA, countryB, winner } = battle;

    const secIdx = Math.min(7, Math.max(0, Math.floor(t / sectionSec)));
    const round = sections[secIdx];
    const localT = Math.max(0, Math.min(sectionSec, t - round.startTime));
    const u = localT / sectionSec;
    const beatPulse = 1 + 0.04 * Math.exp(-((t / beatSec) % 1) * 9);

    let activeA = round.active === 'A' || round.active === 'BOTH';
    let activeB = round.active === 'B' || round.active === 'BOTH';
    if (round.active === 'BOTH') {
      const turn = Math.floor(localT / (beatSec * 2)) % 2;
      activeA = turn === 0;
      activeB = turn === 1;
    }

    // Background & grid
    ctx.fillStyle = '#04060b';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.045)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= w; x += 47) {
      ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke();
    }
    for (let y = 0; y <= h; y += 42) {
      ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke();
    }

    // Center divider line
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(w / 2, 16);
    ctx.lineTo(w / 2, h - 16);
    ctx.stroke();
    ctx.restore();

    // Draw Left (Country A) & Right (Country B)
    const scale = 152;
    this.drawSingleCountry(ctx, countryA, w * 0.25, h * 0.56, scale, u, round.epicycles, activeA, beatPulse);
    this.drawSingleCountry(ctx, countryB, w * 0.75, h * 0.56, scale, u, round.epicycles, activeB, beatPulse);

    // Center VS pill
    ctx.save();
    ctx.fillStyle = '#0f172a';
    ctx.strokeStyle = '#ffffff55';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(w / 2, h / 2, 28, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.font = '900 22px system-ui, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(secIdx === 7 ? '🏆' : 'VS', w / 2, h / 2 + 1);
    ctx.restore();

    // Live Match Tally Bar (0 - 0 -> 1 - 0 -> 1 - 1 -> 2 - 1) right at bottom-center of split viewport!
    this.drawRoundTallyBar(ctx, battle, secIdx, w, h);

    // Render Live Sound Animation (Rounds 1..3 + Showdown) OR Final Scoreboard (Slot 7)
    if (secIdx === 7) {
      this.renderScoreboard(battle, secIdx, u);
    } else {
      const playingSide = activeA ? 'A' : 'B';
      this.renderLiveSoundGraph(battle, secIdx, playingSide, u);
    }
  }

  /**
   * Computes live cumulative phase wins (0-0 -> 1-0 -> 1-1 -> 2-1 -> final)
   * and draws a crisp glowing scoreboard pill + tug-of-war bar at the bottom of the VS viewport.
   */
  drawRoundTallyBar(ctx, battle, secIdx, w, h) {
    const { countryA, countryB, winner } = battle;
    let winsA = 0;
    let winsB = 0;

    // Phase 1 (Melody) scored after R1B (secIdx >= 2, or end of R1B)
    if (secIdx >= 2) {
      if (countryA.scores.melody >= countryB.scores.melody) winsA++;
      else winsB++;
    }
    // Phase 2 (Harmony) scored after R2B (secIdx >= 4)
    if (secIdx >= 4) {
      if (countryA.scores.harmony >= countryB.scores.harmony) winsA++;
      else winsB++;
    }
    // Phase 3 (Complexity) scored after R3B (secIdx >= 6)
    if (secIdx >= 6) {
      if (countryA.scores.complexity >= countryB.scores.complexity) winsA++;
      else winsB++;
    }
    // Final Showdown bonus point on Winner screen (secIdx >= 7)
    if (secIdx >= 7) {
      if (winner === 'A') winsA++;
      else winsB++;
    }

    const totalPts = winsA + winsB;
    const ratioA = totalPts === 0 ? 0.5 : winsA / totalPts;

    const barW = 360;
    const barH = 10;
    const barX = w / 2 - barW / 2;
    const barY = h - 22;

    // Tug-of-war bar
    ctx.save();
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW, barH, 5);
    ctx.fill();

    // Left (Country A) fill
    ctx.fillStyle = countryA.color;
    ctx.beginPath();
    ctx.roundRect(barX, barY, barW * ratioA, barH, [5, 0, 0, 5]);
    ctx.fill();

    // Right (Country B) fill
    ctx.fillStyle = countryB.color;
    ctx.beginPath();
    ctx.roundRect(barX + barW * ratioA, barY, barW * (1 - ratioA), barH, [0, 5, 5, 0]);
    ctx.fill();

    // Crisp Score Pill above the bar (e.g. "1  -  1")
    const pillW = 136;
    const pillH = 36;
    const pillX = w / 2 - pillW / 2;
    const pillY = barY - pillH - 8;

    ctx.fillStyle = 'rgba(8, 12, 22, 0.92)';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.25)';
    ctx.lineWidth = 1.8;
    ctx.beginPath();
    ctx.roundRect(pillX, pillY, pillW, pillH, 12);
    ctx.fill();
    ctx.stroke();

    ctx.font = '900 22px ui-monospace, SFMono-Regular, monospace';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = countryA.color;
    ctx.textAlign = 'right';
    ctx.fillText(String(winsA), w / 2 - 14, pillY + pillH / 2 + 1);

    ctx.fillStyle = 'rgba(255,255,255,0.65)';
    ctx.textAlign = 'center';
    ctx.fillText('-', w / 2, pillY + pillH / 2);

    ctx.fillStyle = countryB.color;
    ctx.textAlign = 'left';
    ctx.fillText(String(winsB), w / 2 + 14, pillY + pillH / 2 + 1);
    ctx.restore();
  }

  /**
   * Renders Solo-style live mathematical sound animation (melody note steps, bass/harmonic waves,
   * curvature spikes) for the currently playing contender, plus a compact live round-score bar!
   */
  renderLiveSoundGraph(battle, secIdx, playingSide, u) {
    const ctx = this.gCtx;
    const w = this.gCanvas.width;
    const h = this.gCanvas.height;
    const { countryA, countryB } = battle;
    const contender = playingSide === 'A' ? countryA : countryB;
    const { bp, color } = contender;

    ctx.clearRect(0, 0, w, h);

    // Compact live score strip at top of graph canvas
    ctx.save();
    ctx.font = '700 15px ui-monospace, monospace';
    ctx.textBaseline = 'middle';
    const melRev = secIdx >= 1;
    const harRev = secIdx >= 3;
    const curRev = secIdx >= 5;

    ctx.fillStyle = countryA.color;
    ctx.textAlign = 'left';
    ctx.fillText(
      `${countryA.name.toUpperCase()}  M:${melRev ? countryA.scores.melody : '?'}  H:${harRev ? countryA.scores.harmony : '?'}  C:${curRev ? countryA.scores.complexity : '?'}`,
      24,
      16
    );
    ctx.fillStyle = countryB.color;
    ctx.textAlign = 'right';
    ctx.fillText(
      `M:${melRev ? countryB.scores.melody : '?'}  H:${harRev ? countryB.scores.harmony : '?'}  C:${curRev ? countryB.scores.complexity : '?'}  ${countryB.name.toUpperCase()}`,
      w - 24,
      16
    );
    ctx.restore();

    const padL = 24;
    const padR = 24;
    const padT = 42;
    const padB = 18;
    const plotW = w - padL - padR;
    const plotH = h - padT - padB;
    const isBipolar = secIdx === 2 || secIdx === 3;
    const baseY = isBipolar ? padT + plotH * 0.5 : h - padB;

    // Axes
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(padL, padT);
    ctx.lineTo(padL, h - padB);
    ctx.moveTo(padL, baseY);
    ctx.lineTo(padL + plotW, baseY);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = 3.0;
    ctx.shadowColor = color;
    ctx.shadowBlur = 10;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    let headX = padL;
    let headY = baseY;

    if (secIdx === 0 || secIdx === 1) {
      // Round 1: Live Melody Step Graph with actual note labels (just like Solo mode!)
      const total = bp.melodyDigits.length;
      const active = u * total;
      const stepW = plotW / total;
      ctx.beginPath();
      ctx.font = '600 14px "Times New Roman", Georgia, serif';
      ctx.textAlign = 'center';
      for (let s = 0; s < Math.ceil(active); s++) {
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - ((bp.melodyDigits[s] + 1) / 10.5) * (plotH * 0.86);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
        ctx.save();
        ctx.shadowBlur = 0;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.fillText(bp.melodyLabels[s], x0 + stepW * 0.5, y - 8);
        ctx.restore();
      }
      ctx.stroke();
    } else if (secIdx === 2 || secIdx === 3) {
      // Round 2: Live Fourier Harmonic Waveform (bipolar contour x(t) + y(t))
      const samples = 256;
      const maxI = Math.max(1, Math.floor(samples * u));
      ctx.beginPath();
      for (let i = 0; i <= maxI; i++) {
        const uu = i / samples;
        const pt = bp.contour[Math.floor(uu * bp.contour.length) % bp.contour.length];
        const x = padL + uu * plotW;
        const val = (pt.x - pt.y) * 0.65;
        const y = baseY - val * (plotH * 0.44);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
        headX = x;
        headY = y;
      }
      ctx.stroke();
    } else {
      // Round 3 & Showdown: Live Curvature FM Spikes / Drop Spectrum
      const total = bp.curvatureSteps.length;
      const active = u * total;
      const stepW = plotW / total;
      ctx.beginPath();
      for (let s = 0; s < Math.ceil(active); s++) {
        const x0 = padL + s * stepW;
        const x1 = padL + Math.min(s + 1, active) * stepW;
        const y = baseY - Math.max(0.08, bp.curvatureSteps[s]) * (plotH * 0.86);
        if (s === 0) ctx.moveTo(x0, baseY);
        ctx.lineTo(x0, y);
        ctx.lineTo(x1, y);
        headX = x1;
        headY = y;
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

  renderScoreboard(battle, secIdx, u) {
    const ctx = this.gCtx;
    const w = this.gCanvas.width;
    const h = this.gCanvas.height;
    const { countryA, countryB, winner } = battle;

    ctx.clearRect(0, 0, w, h);

    // Reveal scores progressively across the rounds!
    const metrics = [
      { label: 'MELODY (y)', a: countryA.scores.melody, b: countryB.scores.melody, revealAt: 1 },
      { label: 'HARMONY (|cₖ|)', a: countryA.scores.harmony, b: countryB.scores.harmony, revealAt: 3 },
      { label: 'COMPLEXITY (κ)', a: countryA.scores.complexity, b: countryB.scores.complexity, revealAt: 5 },
      { label: 'FINAL SCORE', a: countryA.scores.total, b: countryB.scores.total, revealAt: 7, isTotal: true },
    ];

    const rowH = 52;
    const startY = 18;
    const center = w / 2;
    const maxBarW = 315;

    metrics.forEach((m, idx) => {
      const y = startY + idx * rowH;
      const revealed = secIdx >= m.revealAt;
      const anim = secIdx === m.revealAt ? Math.min(1, u * 2.2) : revealed ? 1 : 0;

      // Center metric label
      ctx.save();
      ctx.font = m.isTotal ? '800 17px system-ui, sans-serif' : '700 14px system-ui, sans-serif';
      ctx.fillStyle = m.isTotal ? '#2dd4bf' : 'rgba(255,255,255,0.68)';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(m.label, center, y + 18);

      // Background bars
      const barH = m.isTotal ? 24 : 16;
      const barY = y + 18 - barH / 2;
      const gap = 92;

      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fillRect(center - gap - maxBarW, barY, maxBarW, barH);
      ctx.fillRect(center + gap, barY, maxBarW, barH);

      if (anim > 0) {
        const wA = (m.a / 10) * maxBarW * anim;
        const wB = (m.b / 10) * maxBarW * anim;

        // Country A bar (grows left from center)
        ctx.fillStyle = countryA.color;
        if (m.isTotal && winner === 'A') {
          ctx.shadowColor = countryA.color;
          ctx.shadowBlur = 14;
        }
        ctx.fillRect(center - gap - wA, barY, wA, barH);
        ctx.shadowBlur = 0;

        // Country B bar (grows right from center)
        ctx.fillStyle = countryB.color;
        if (m.isTotal && winner === 'B') {
          ctx.shadowColor = countryB.color;
          ctx.shadowBlur = 14;
        }
        ctx.fillRect(center + gap, barY, wB, barH);
        ctx.shadowBlur = 0;

        // Numeric scores
        ctx.font = m.isTotal ? '800 22px ui-monospace, monospace' : '700 17px ui-monospace, monospace';
        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'right';
        ctx.fillText(m.a.toFixed(1), center - gap - maxBarW - 10, y + 19);
        ctx.textAlign = 'left';
        ctx.fillText(m.b.toFixed(1), center + gap + maxBarW + 10, y + 19);
      } else {
        ctx.font = '700 15px ui-monospace, monospace';
        ctx.fillStyle = 'rgba(255,255,255,0.28)';
        ctx.textAlign = 'right';
        ctx.fillText('?.?', center - gap - maxBarW - 10, y + 19);
        ctx.textAlign = 'left';
        ctx.fillText('?.?', center + gap + maxBarW + 10, y + 19);
      }
      ctx.restore();
    });
  }
}

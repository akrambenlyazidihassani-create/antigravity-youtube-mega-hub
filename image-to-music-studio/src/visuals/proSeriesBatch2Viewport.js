const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeInOutCubic(x) {
  const t = clamp(x, 0, 1);
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function hexToRgb(hex) {
  const c = (hex || '#38bdf8').replace('#', '');
  const n = parseInt(c, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export class Batch2Renderer {
  constructor() {
    this._vorCanvas = null;
    this._vorCtx = null;
  }

  render(ctx, w, h, bp, t, theme, drawBackdrop) {
    const id = bp.ideaId;
    const data = bp.data || {};
    if (id === 'voronoi_war') return this._renderVoronoiWar(ctx, w, h, data, t, theme, drawBackdrop);
    if (id === 'curve_racer') return this._renderCurveRacer(ctx, w, h, data, t, theme, drawBackdrop);
    if (id === 'sand_hourglass') return this._renderSandHourglass(ctx, w, h, data, t, theme, drawBackdrop);
    if (id === 'swarm_morph') return this._renderSwarmMorph(ctx, w, h, data, t, theme, drawBackdrop);
    return this._renderGravitySniper(ctx, w, h, data, t, theme, drawBackdrop);
  }

  // ==========================================================================
  // 6. VORONOI TERRITORY WAR
  // ==========================================================================
  _renderVoronoiWar(ctx, w, h, data, t, theme, drawBackdrop) {
    const frames = data.frames || [];
    const simFps = data.simFps || 30;
    const fIdx = clamp(Math.floor(t * simFps), 0, Math.max(0, frames.length - 1));
    const frame = frames[fIdx];
    drawBackdrop(ctx, w, h, theme, 0.25);
    if (!frame) return { metric: 'VORONOI WAR' };

    const alive = frame.teams.filter((tm) => tm.alive);
    const sz = Math.min(w * 0.84, h * 0.54);
    const ox = (w - sz) * 0.5;
    const oy = h * 0.45 - sz * 0.5;

    if (!this._vorCanvas) {
      this._vorCanvas = document.createElement('canvas');
      this._vorCanvas.width = 140;
      this._vorCanvas.height = 140;
      this._vorCtx = this._vorCanvas.getContext('2d');
    }
    const vw = 140;
    const vh = 140;
    const img = this._vorCtx.createImageData(vw, vh);
    const rgbs = alive.map((tm) => hexToRgb(tm.color));
    const isCircle = data.arenaShape !== 'square';
    const stormR = frame.stormR || 0.92;

    for (let py = 0; py < vh; py++) {
      const ny = (py / (vh - 1)) * 2 - 1;
      for (let px = 0; px < vw; px++) {
        const nx = (px / (vw - 1)) * 2 - 1;
        const idx = (py * vw + px) * 4;
        if (isCircle && nx * nx + ny * ny > stormR * stormR) {
          img.data[idx] = 8;
          img.data[idx + 1] = 12;
          img.data[idx + 2] = 24;
          img.data[idx + 3] = 255;
          continue;
        }
        let best = 0;
        let dBest = 1e9;
        let dSecond = 1e9;
        for (let k = 0; k < alive.length; k++) {
          const dx = nx - alive[k].x;
          const dy = ny - alive[k].y;
          const d = (dx * dx + dy * dy) / Math.max(0.3, alive[k].power);
          if (d < dBest) {
            dSecond = dBest;
            dBest = d;
            best = k;
          } else if (d < dSecond) {
            dSecond = d;
          }
        }
        const border = dSecond - dBest < 0.012;
        const rgb = rgbs[best] || [56, 189, 248];
        img.data[idx] = border ? 255 : Math.round(rgb[0] * 0.85);
        img.data[idx + 1] = border ? 255 : Math.round(rgb[1] * 0.85);
        img.data[idx + 2] = border ? 255 : Math.round(rgb[2] * 0.85);
        img.data[idx + 3] = 255;
      }
    }
    this._vorCtx.putImageData(img, 0, 0);

    ctx.save();
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(w * 0.5, oy + sz * 0.5, sz * 0.5 * stormR, 0, TAU);
      ctx.clip();
    }
    ctx.drawImage(this._vorCanvas, ox, oy, sz, sz);
    ctx.restore();

    // Arena ring border
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 5;
    if (isCircle) {
      ctx.beginPath();
      ctx.arc(w * 0.5, oy + sz * 0.5, sz * 0.5 * stormR, 0, TAU);
      ctx.stroke();
    } else {
      ctx.strokeRect(ox, oy, sz, sz);
    }

    // Country orb badges
    for (const tm of alive) {
      const tx = ox + ((tm.x + 1) * 0.5) * sz;
      const ty = oy + ((tm.y + 1) * 0.5) * sz;
      ctx.save();
      ctx.fillStyle = '#090d16';
      ctx.shadowColor = tm.color;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.arc(tx, ty, 26, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = '#ffffff';
      ctx.font = '900 18px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tm.id, tx, ty);
    }

    // Live % Domination Leaderboard Bars below arena
    const lbY = oy + sz + 34;
    const sorted = [...alive].sort((a, b) => b.pct - a.pct).slice(0, 4);
    const barW = sz;
    sorted.forEach((tm, idx) => {
      const by = lbY + idx * 34;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
      ctx.fillRect(ox, by, barW, 24);
      ctx.fillStyle = tm.color;
      ctx.fillRect(ox, by, barW * (tm.pct / 100), 24);
      ctx.fillStyle = '#ffffff';
      ctx.font = '800 17px monospace';
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${tm.flag} ${tm.name}`, ox + 10, by + 12);
      ctx.textAlign = 'right';
      ctx.fillText(`${tm.pct}%`, ox + barW - 10, by + 12);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const leader = sorted[0];
    return {
      metric: leader ? `LEADER: ${leader.flag} ${leader.name} (${leader.pct}%)  ·  ALIVE: ${alive.length}` : 'VORONOI WAR',
    };
  }

  // ==========================================================================
  // 7. GRAVITY-TRACK CURVE RACER
  // ==========================================================================
  _renderCurveRacer(ctx, w, h, data, t, theme, drawBackdrop) {
    const curves = data.curves || [];
    const frames = data.frames || [];
    const simFps = data.simFps || 60;
    const fIdx = clamp(Math.floor(t * simFps), 0, Math.max(0, frames.length - 1));
    const racers = frames[fIdx] || [];

    drawBackdrop(ctx, w, h, theme, 0.2);

    const padX = w * 0.1;
    const trackW = w - padX * 2;
    const topY = h * 0.24;
    const trackH = h * 0.56;

    // Finish line neon laser
    ctx.save();
    ctx.strokeStyle = '#fde047';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 16;
    ctx.setLineDash([12, 10]);
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(padX + trackW, topY - 24);
    ctx.lineTo(padX + trackW, topY + trackH + 24);
    ctx.stroke();
    ctx.restore();

    // Draw all 4 mathematical curves
    curves.forEach((c) => {
      ctx.save();
      ctx.strokeStyle = c.color;
      ctx.globalAlpha = 0.65;
      ctx.lineWidth = 6;
      ctx.beginPath();
      c.pts.forEach((pt, idx) => {
        const px = padX + pt.u * trackW;
        const py = topY + pt.y * trackH;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.stroke();
      ctx.restore();
    });

    // Draw glowing marbles + trails + live rank badges
    racers.forEach((r, ri) => {
      // Glowing trail
      ctx.save();
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = 0.5;
      ctx.lineWidth = 11;
      ctx.lineCap = 'round';
      ctx.beginPath();
      for (let k = Math.max(0, fIdx - 18); k <= fIdx; k++) {
        const pr = frames[k][ri];
        const tx = padX + pr.u * trackW;
        const ty = topY + pr.y * trackH;
        if (k === Math.max(0, fIdx - 18)) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.stroke();
      ctx.restore();

      const rx = padX + r.u * trackW;
      const ry = topY + r.y * trackH;

      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = r.color;
      ctx.shadowBlur = 26;
      ctx.beginPath();
      ctx.arc(rx, ry, 17, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = r.color;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();

      ctx.fillStyle = r.color;
      ctx.font = '900 18px Inter, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(`#${r.rank} ${r.name}`, rx, ry - 26);
    });
    ctx.textAlign = 'left';

    const first = racers.find((r) => r.rank === 1);
    return {
      metric: first ? `🏆 #1 LEADER: ${first.name} (${Math.round(first.u * 100)}%)` : 'GRAVITY CURVE RACE',
      hook: first && first.finished ? `🏆 ${first.name} WINS THE PHYSICS RACE!` : null,
    };
  }

  // ==========================================================================
  // 8. FALLING-SAND MUSICAL HOURGLASS
  // ==========================================================================
  _renderSandHourglass(ctx, w, h, data, t, theme, drawBackdrop) {
    const grains = data.grains || [];
    const revealEnd = data.revealEnd || 13;
    const completed = t >= revealEnd;
    drawBackdrop(ctx, w, h, theme, completed ? 0.8 : 0.25);

    const cx = w * 0.5;
    const topY = h * 0.2;
    const neckY = h * 0.42;
    const botBoxW = Math.min(w * 0.72, h * 0.42);
    const botBoxY = h * 0.48;

    // Glass upper funnel silhouette
    ctx.save();
    ctx.strokeStyle = 'rgba(226, 232, 240, 0.35)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(cx - botBoxW * 0.42, topY);
    ctx.lineTo(cx - 22, neckY);
    ctx.moveTo(cx + botBoxW * 0.42, topY);
    ctx.lineTo(cx + 22, neckY);
    ctx.stroke();

    // Glowing chime pegs below neck
    for (let k = -2; k <= 2; k++) {
      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(cx + k * 48, neckY + 34 + Math.abs(k) * 14, 7, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    // Bottom display chamber frame
    ctx.strokeStyle = completed ? '#fde047' : theme.accent;
    ctx.lineWidth = 4;
    ctx.strokeRect(cx - botBoxW * 0.5 - 10, botBoxY - 10, botBoxW + 20, botBoxW + 20);

    const cellSz = Math.max(4, botBoxW / 32);
    let landed = 0;

    for (let i = 0; i < grains.length; i++) {
      const g = grains[i];
      if (t < g.dropStart) continue;
      let gx;
      let gy;
      if (t >= g.landTime) {
        landed++;
        gx = cx + g.tx * (botBoxW * 0.48);
        gy = botBoxY + ((g.ty + 1) * 0.5) * botBoxW;
      } else {
        const u = clamp((t - g.dropStart) / Math.max(0.01, g.landTime - g.dropStart), 0, 1);
        const startX = cx + g.jitter * 30;
        const endX = cx + g.tx * (botBoxW * 0.48);
        const endY = botBoxY + ((g.ty + 1) * 0.5) * botBoxW;
        gx = startX + (endX - startX) * Math.pow(u, 1.3);
        gy = neckY + (endY - neckY) * u * u;
      }
      ctx.fillStyle = `rgb(${g.r},${g.g},${g.b})`;
      ctx.fillRect(gx - cellSz * 0.5, gy - cellSz * 0.5, cellSz, cellSz);
    }

    if (completed) {
      const shimmer = ((t - revealEnd) * 1.4) % 1;
      const sx = cx - botBoxW * 0.5 + shimmer * botBoxW;
      ctx.fillStyle = 'rgba(255, 255, 255, 0.25)';
      ctx.fillRect(sx - 18, botBoxY, 36, botBoxW);
    }

    const pct = Math.round((landed / Math.max(1, grains.length)) * 100);
    return {
      metric: `GRAINS SETTLED: ${landed} / ${grains.length} (${pct}%)`,
      hook: completed ? '✨ HIDDEN IMAGE 100% REVEALED!' : null,
    };
  }

  // ==========================================================================
  // 9. MAGNETIC FIREFLY SWARM MORPH
  // ==========================================================================
  _renderSwarmMorph(ctx, w, h, data, t, theme, drawBackdrop) {
    const s1 = data.stage1 || [];
    const s2 = data.stage2 || [];
    const s3 = data.stage3 || [];
    const m1 = data.morph1 || 5;
    const m2 = data.morph2 || 10.5;
    const chaos = data.chaos || 1.0;

    let pulse = 0;
    if (Math.abs(t - m1) < 0.5) pulse = 1 - Math.abs(t - m1) * 2;
    if (Math.abs(t - m2) < 0.5) pulse = Math.max(pulse, 1 - Math.abs(t - m2) * 2);
    drawBackdrop(ctx, w, h, theme, pulse);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const scale = Math.min(w * 0.42, h * 0.34);

    let fromArr = s1;
    let toArr = s2;
    let u = 0;
    let phaseLabel = 'PHASE 1: GALAXY VORTEX';
    if (t < m1) {
      fromArr = s1;
      toArr = s1;
      u = 0;
    } else if (t < m2) {
      fromArr = s1;
      toArr = s2;
      u = easeInOutCubic(clamp((t - m1) / 1.35, 0, 1));
      phaseLabel = 'PHASE 2: GOLDEN STAR MORPH';
    } else {
      fromArr = s2;
      toArr = s3;
      u = easeInOutCubic(clamp((t - m2) / 1.35, 0, 1));
      phaseLabel = 'PHASE 3: FINAL REVEAL';
    }

    const swirlAmp = Math.sin(u * Math.PI) * 0.28 * chaos;
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const n = Math.min(fromArr.length, toArr.length);
    for (let i = 0; i < n; i++) {
      const a = fromArr[i];
      const b = toArr[i];
      const bx = a.x + (b.x - a.x) * u;
      const by = a.y + (b.y - a.y) * u;
      const ang = t * 2.2 + i * 0.017;
      const ox = Math.cos(ang) * swirlAmp;
      const oy = Math.sin(ang) * swirlAmp;
      const px = cx + (bx + ox) * scale;
      const py = cy + (by + oy) * scale;
      const hue = a.hue + (b.hue - a.hue) * u;
      ctx.fillStyle = `hsla(${hue % 360}, 95%, 65%, 0.78)`;
      ctx.fillRect(px - 2.2, py - 2.2, 4.4, 4.4);
    }
    ctx.restore();

    if (pulse > 0.05) {
      ctx.strokeStyle = theme.accent2;
      ctx.globalAlpha = pulse;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(cx, cy, (1 - pulse) * scale * 1.4, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    return { metric: `${phaseLabel}  ·  ${n} FIREFLIES` };
  }

  // ==========================================================================
  // 10. GRAVITY-SLINGSHOT SNIPER
  // ==========================================================================
  _renderGravitySniper(ctx, w, h, data, t, theme, drawBackdrop) {
    const wells = data.wells || [];
    const target = data.target || { x: 0.76, y: -0.72, r: 0.085 };
    const shots = data.shots || [];

    const activeIdx = Math.min(shots.length - 1, Math.max(0, shots.findIndex((s) => t >= s.startT && t < s.endT)));
    const activeShot = shots[activeIdx] || shots[shots.length - 1];
    const segU = activeShot ? clamp((t - activeShot.startT) / Math.max(0.1, activeShot.endT - activeShot.startT), 0, 1) : 0;
    const bullseyeFlash = activeShot && activeShot.win && segU > 0.78 ? Math.max(0, 1 - (segU - 0.78) * 4.5) : 0;

    drawBackdrop(ctx, w, h, theme, bullseyeFlash);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const scale = Math.min(w * 0.44, h * 0.34);
    const toX = (nx) => cx + nx * scale;
    const toY = (ny) => cy + ny * scale;

    // Gravity wells with orbital lensing rings
    for (const gw of wells) {
      const gx = toX(gw.x);
      const gy = toY(gw.y);
      const gr = gw.r * scale;

      ctx.strokeStyle = `hsla(${gw.hue}, 85%, 62%, 0.22)`;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(gx, gy, gr * 2.2, 0, TAU);
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = `hsl(${gw.hue}, 80%, 52%)`;
      ctx.shadowColor = `hsl(${gw.hue}, 95%, 62%)`;
      ctx.shadowBlur = 24;
      ctx.beginPath();
      ctx.arc(gx, gy, gr, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Target Bullseye
    const tx = toX(target.x);
    const ty = toY(target.y);
    const tr = target.r * scale;
    ctx.strokeStyle = bullseyeFlash > 0.05 ? '#fde047' : '#ef4444';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.arc(tx, ty, tr, 0, TAU);
    ctx.stroke();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(tx, ty, tr * 0.36, 0, TAU);
    ctx.fill();

    // Ghost paths of previous near-misses
    for (let i = 0; i < activeIdx; i++) {
      const sh = shots[i];
      ctx.save();
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.32)';
      ctx.setLineDash([8, 8]);
      ctx.lineWidth = 3;
      ctx.beginPath();
      sh.path.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
        else ctx.lineTo(toX(pt.x), toY(pt.y));
      });
      ctx.stroke();
      ctx.restore();
    }

    // Active shot comet trail
    if (activeShot && activeShot.path.length > 1) {
      const maxPt = Math.min(activeShot.path.length - 1, Math.floor(clamp(segU / 0.82, 0, 1) * (activeShot.path.length - 1)));
      ctx.save();
      ctx.strokeStyle = activeShot.win ? '#fde047' : theme.accent;
      ctx.shadowColor = activeShot.win ? '#fde047' : theme.accent;
      ctx.shadowBlur = 18;
      ctx.lineWidth = 6;
      ctx.beginPath();
      for (let i = 0; i <= maxPt; i++) {
        const pt = activeShot.path[i];
        if (i === 0) ctx.moveTo(toX(pt.x), toY(pt.y));
        else ctx.lineTo(toX(pt.x), toY(pt.y));
      }
      ctx.stroke();

      const head = activeShot.path[maxPt];
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(toX(head.x), toY(head.y), 11, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    if (bullseyeFlash > 0.05) {
      ctx.strokeStyle = '#fde047';
      ctx.lineWidth = 8;
      ctx.beginPath();
      ctx.arc(tx, ty, tr + (1 - bullseyeFlash) * 160, 0, TAU);
      ctx.stroke();
    }

    return {
      metric: activeShot ? activeShot.label : 'GRAVITY SNIPER',
      hook: bullseyeFlash > 0.05 ? '🎯 BULLSEYE HIT ON THE BEAT!' : null,
    };
  }
}

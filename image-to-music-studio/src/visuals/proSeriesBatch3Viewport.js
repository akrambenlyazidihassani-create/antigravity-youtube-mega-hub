const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

export class Batch3Renderer {
  render(ctx, w, h, bp, t, theme, drawBackdrop) {
    const id = bp.ideaId;
    const data = bp.data || {};
    const dur = Math.max(1, bp.duration || 16);
    if (id === 'pendulum_sculptor') return this._renderPendulum(ctx, w, h, data, t, dur, theme, drawBackdrop);
    if (id === 'laser_chamber') return this._renderLaserChamber(ctx, w, h, data, t, theme, drawBackdrop);
    if (id === 'audio_canyon') return this._renderAudioCanyon(ctx, w, h, data, t, theme, drawBackdrop);
    if (id === 'cellular_synth') return this._renderCellularSynth(ctx, w, h, data, t, theme, drawBackdrop);
    return this._renderLeaderboardRace(ctx, w, h, data, t, dur, theme, drawBackdrop);
  }

  // ==========================================================================
  // 11. HARMONIC PENDULUM SONG SCULPTOR
  // ==========================================================================
  _renderPendulum(ctx, w, h, data, t, dur, theme, drawBackdrop) {
    const path = data.path || [];
    const arms = data.arms || [];
    const u = clamp(t / dur, 0, 1);
    drawBackdrop(ctx, w, h, theme, 0.28);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const scale = Math.min(w * 0.43, h * 0.34);

    // Subtle compass ring
    ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(cx, cy, scale * 0.92, 0, TAU);
    ctx.stroke();

    // Draw carved luminous mandala ink up to current progress
    const maxIdx = Math.min(path.length - 1, Math.floor(u * (path.length - 1)));
    if (maxIdx > 1) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      const segs = 12;
      const chunk = Math.max(1, Math.floor(maxIdx / segs));
      for (let s = 0; s < segs; s++) {
        const i0 = s * chunk;
        const i1 = s === segs - 1 ? maxIdx : Math.min(maxIdx, (s + 1) * chunk + 1);
        if (i0 >= i1) continue;
        ctx.beginPath();
        for (let i = i0; i <= i1; i++) {
          const px = cx + path[i].x * scale;
          const py = cy + path[i].y * scale;
          if (i === i0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        if (data.inkMode === 'prism') {
          ctx.strokeStyle = `hsla(${(s * 30 + 180) % 360}, 92%, 65%, 0.72)`;
        } else if (data.inkMode === 'cyber') {
          ctx.strokeStyle = s % 2 === 0 ? 'rgba(56, 189, 248, 0.72)' : 'rgba(244, 114, 182, 0.72)';
        } else {
          ctx.strokeStyle = 'rgba(251, 191, 36, 0.76)';
        }
        ctx.lineWidth = 3.2;
        ctx.stroke();
      }
      ctx.restore();
    }

    // Draw live mechanical linked pendulum arms
    const theta = u * TAU * 3.0;
    let ax = cx;
    let ay = cy;
    ctx.save();
    for (const a of arms) {
      const nx = ax + Math.cos(theta * a.freq + a.phase0) * a.len * scale;
      const ny = ay + Math.sin(theta * a.freq + a.phase0) * a.len * scale;
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.55)';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(ax, ay);
      ctx.lineTo(nx, ny);
      ctx.stroke();

      ctx.fillStyle = theme.accent;
      ctx.beginPath();
      ctx.arc(ax, ay, 5.5, 0, TAU);
      ctx.fill();
      ax = nx;
      ay = ny;
    }
    // Glowing pen nib
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 24;
    ctx.beginPath();
    ctx.arc(ax, ay, 9, 0, TAU);
    ctx.fill();
    ctx.restore();

    return {
      metric: `ARMS: ${arms.length}  ·  SYMMETRY: ${(data.ratioPreset || 'sacred').toUpperCase()}  ·  ${Math.round(u * 100)}% CARVED`,
    };
  }

  // ==========================================================================
  // 12. OPTICAL MIRROR-LASER CHAMBER
  // ==========================================================================
  _renderLaserChamber(ctx, w, h, data, t, theme, drawBackdrop) {
    const verts = data.verts || [];
    const points = data.points || [];
    let bounces = 0;
    for (let i = 1; i < points.length; i++) {
      if (points[i].t <= t) bounces++;
    }
    const pulse = bounces > 0 && points[bounces] ? Math.max(0, 1 - (t - points[bounces].t) * 6) : 0;
    drawBackdrop(ctx, w, h, theme, pulse * 0.6);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const scale = Math.min(w * 0.44, h * 0.34);

    // Reflective mirror chamber walls
    if (verts.length > 2) {
      ctx.save();
      ctx.beginPath();
      verts.forEach((v, idx) => {
        const px = cx + v.x * scale;
        const py = cy + v.y * scale;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = 'rgba(2, 6, 23, 0.72)';
      ctx.fill();
      ctx.strokeStyle = 'rgba(226, 232, 240, 0.65)';
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    }

    // Additive caustic laser segments
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (let i = 1; i <= bounces && i < points.length; i++) {
      const p0 = points[i - 1];
      const p1 = points[i];
      ctx.strokeStyle = `hsla(${p1.hue}, 96%, 62%, 0.58)`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx + p0.x * scale, cy + p0.y * scale);
      ctx.lineTo(cx + p1.x * scale, cy + p1.y * scale);
      ctx.stroke();
    }

    // Active traveling laser front
    if (bounces + 1 < points.length) {
      const pA = points[bounces];
      const pB = points[bounces + 1];
      const frac = clamp((t - pA.t) / Math.max(0.001, pB.t - pA.t), 0, 1);
      const hx = cx + (pA.x + (pB.x - pA.x) * frac) * scale;
      const hy = cy + (pA.y + (pB.y - pA.y) * frac) * scale;
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(cx + pA.x * scale, cy + pA.y * scale);
      ctx.lineTo(hx, hy);
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = `hsl(${pB.hue}, 95%, 65%)`;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(hx, hy, 8, 0, TAU);
      ctx.fill();
    }
    ctx.restore();

    return {
      metric: `REFLECTIONS: ${bounces} / ${Math.max(1, points.length - 1)}  ·  CHAMBER: ${(data.chamberShape || 'octagon').toUpperCase()}`,
    };
  }

  // ==========================================================================
  // 13. 3D AUDIO CANYON FLYOVER
  // ==========================================================================
  _renderAudioCanyon(ctx, w, h, data, t, theme, drawBackdrop) {
    const heightMul = data.terrainHeight || 1.1;
    const beatPulse = Math.pow(Math.max(0, Math.cos(t * Math.PI * 4)), 6);
    drawBackdrop(ctx, w, h, theme, beatPulse * 0.7);

    const horizonY = h * 0.44;
    const cx = w * 0.5 + (data.cameraMode === 'orbit' ? Math.sin(t * 0.9) * w * 0.08 : 0);

    // Synthwave horizon sun
    ctx.save();
    const sunR = Math.min(w, h) * 0.16;
    const sunGrad = ctx.createLinearGradient(cx, horizonY - sunR, cx, horizonY + sunR * 0.3);
    sunGrad.addColorStop(0, '#fde047');
    sunGrad.addColorStop(0.55, '#fb7185');
    sunGrad.addColorStop(1, '#a855f7');
    ctx.fillStyle = sunGrad;
    ctx.shadowColor = '#f43f5e';
    ctx.shadowBlur = 35;
    ctx.beginPath();
    ctx.arc(cx, horizonY - sunR * 0.25, sunR, 0, TAU);
    ctx.fill();
    ctx.restore();

    // Perspective 3D wireframe canyon slices
    const rows = 26;
    const cols = 22;
    const scrollZ = t * 5.2;

    for (let r = rows; r >= 1; r--) {
      const z = r - (scrollZ % 1);
      if (z <= 0.4) continue;
      const persp = 1 / (z * 0.14);
      const yBase = horizonY + 95 * persp;
      if (yBase > h + 80) continue;

      ctx.beginPath();
      for (let c = 0; c <= cols; c++) {
        const nx = (c / cols) * 2 - 1; // -1..1
        const worldZ = Math.floor(scrollZ) + r;
        const valley = Math.pow(Math.abs(nx), 1.65);
        const ridge =
          (Math.sin(nx * 7 + worldZ * 0.55) * 0.5 + Math.cos(nx * 13 - worldZ * 0.35) * 0.5 + 1) *
          valley *
          (62 + beatPulse * 34) *
          heightMul;
        const px = cx + nx * w * 0.26 * persp;
        const py = yBase - ridge * persp * 0.38;
        if (c === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      const alpha = clamp(1 - r / (rows + 2), 0.12, 0.95);
      ctx.strokeStyle = r % 3 === 0 ? theme.accent2 : theme.accent;
      ctx.globalAlpha = alpha;
      ctx.lineWidth = Math.max(1.2, persp * 0.9);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    return {
      metric: `CAMERA: ${(data.cameraMode || 'jet').toUpperCase()}  ·  PEAK GAIN: ${heightMul.toFixed(1)}x  ·  BEAT SYNC`,
    };
  }

  // ==========================================================================
  // 14. LIVING NAME / LOGO CELLULAR SYNTH
  // ==========================================================================
  _renderCellularSynth(ctx, w, h, data, t, theme, drawBackdrop) {
    const gens = data.generations || [];
    const cols = data.cols || 36;
    const rows = data.rows || 36;
    const rate = data.genRate || 4;
    const gIdx = clamp(Math.floor(t * rate), 0, Math.max(0, gens.length - 1));
    const grid = gens[gIdx];
    const pulse = Math.max(0, 1 - ((t * rate) % 1) * 2.5);

    drawBackdrop(ctx, w, h, theme, pulse * 0.45);

    const boardSz = Math.min(w * 0.84, h * 0.58);
    const ox = (w - boardSz) * 0.5;
    const oy = h * 0.51 - boardSz * 0.5;
    const cell = boardSz / cols;

    drawRoundedRect(ctx, ox - 12, oy - 12, boardSz + 24, boardSz + 24, 20);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.78)';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.lineWidth = 3;
    ctx.stroke();

    let aliveCount = 0;
    if (grid) {
      for (let y = 0; y < rows; y++) {
        for (let x = 0; x < cols; x++) {
          if (grid[y * cols + x]) {
            aliveCount++;
            const hue = (180 + x * 4 + y * 3 + gIdx * 6) % 360;
            ctx.fillStyle = `hsl(${hue}, 90%, 62%)`;
            ctx.fillRect(ox + x * cell + 1.5, oy + y * cell + 1.5, cell - 3, cell - 3);
          }
        }
      }
    }

    return {
      metric: `SEED: "${data.seedWord || 'MOROCCO'}"  ·  GEN #${gIdx + 1}  ·  ALIVE CELLS: ${aliveCount}`,
    };
  }

  // ==========================================================================
  // 15. CINEMATIC OVERTAKE LEADERBOARD RACE
  // ==========================================================================
  _renderLeaderboardRace(ctx, w, h, data, t, dur, theme, drawBackdrop) {
    const timeline = data.timeline || [];
    const u = clamp(t / dur, 0, 1);
    const idx = clamp(Math.floor(u * (timeline.length - 1)), 0, Math.max(0, timeline.length - 1));
    const snap = timeline[idx];
    drawBackdrop(ctx, w, h, theme, 0.25);
    if (!snap) return { metric: 'LEADERBOARD RACE' };

    const padX = w * 0.09;
    const chartW = w - padX * 2;
    const topY = h * 0.26;
    const rowH = Math.min(92, (h * 0.54) / Math.max(1, snap.vals.length));
    const maxVal = Math.max(10, snap.vals[0]?.val || 100);

    // Big Year Watermark
    ctx.fillStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.font = `900 ${Math.round(Math.min(w, h) * 0.12)}px monospace`;
    ctx.textAlign = 'right';
    ctx.fillText(String(snap.year), w - padX, h * 0.82);

    snap.vals.forEach((item, rank) => {
      const y = topY + rank * rowH;
      const bw = Math.max(90, (item.val / maxVal) * (chartW - 10));
      const barH = rowH * 0.68;

      drawRoundedRect(ctx, padX, y, bw, barH, 12);
      ctx.fillStyle = item.color;
      ctx.fill();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(barH * 0.42)}px Inter, sans-serif`;
      ctx.textAlign = 'left';
      ctx.textBaseline = 'middle';
      ctx.fillText(`${rank === 0 ? '👑 ' : `#${rank + 1} `}${item.flag} ${item.name}`, padX + 16, y + barH * 0.5);

      ctx.textAlign = 'right';
      ctx.font = `800 ${Math.round(barH * 0.4)}px monospace`;
      ctx.fillText(String(item.val), padX + bw - 14, y + barH * 0.5);
    });
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    const top = snap.vals[0];
    return {
      metric: `YEAR: ${snap.year}  ·  #1 LEADER: ${top ? `${top.flag} ${top.name} (${top.val})` : ''}`,
    };
  }
}

/**
 * Studio-Quality Viral Lab 10-Mode Canvas Renderer (9:16 & 16:9).
 * Every visual bounce, crossing, swap, chord pull, and calendar hit is 100% synchronized
 * with the exact audio events generated in viralLabMode.js!
 */
export class ViralLabRenderer {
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
    const dur = bp.totalDuration || 16;
    const u = Math.max(0, Math.min(1, t / Math.max(0.1, dur)));
    const sub = bp.subMode || 'pendulum_wave';

    switch (sub) {
      case 'pendulum_wave': return this.renderPendulumWave(ctx, W, H, bp, t);
      case 'marble_piano': return this.renderMarblePiano(ctx, W, H, bp, t);
      case 'google_calendar': return this.renderGoogleCalendar(ctx, W, H, bp, u);
      case 'sorting_music': return this.renderSortingMusic(ctx, W, H, bp, u);
      case 'string_art': return this.renderStringArt(ctx, W, H, bp, u);
      case 'flag_territory': return this.renderFlagTerritory(ctx, W, H, bp, u);
      case 'rubiks_mosaic': return this.renderRubiksMosaic(ctx, W, H, bp, u);
      case 'windows_icons': return this.renderWindowsIcons(ctx, W, H, bp, u);
      case 'css_code': return this.renderCssCode(ctx, W, H, bp, u);
      case 'matrix_ascii': return this.renderMatrixAscii(ctx, W, H, bp, u, t);
      default: return this.renderPendulumWave(ctx, W, H, bp, t);
    }
  }

  // 1. PENDULUM WAVE ORCHESTRA (Exact zero-crossing glow & luminous motion trails!)
  renderPendulumWave(ctx, W, H, bp, t) {
    const grad = ctx.createRadialGradient(W * 0.5, H * 0.45, 40, W * 0.5, H * 0.5, H * 0.65);
    grad.addColorStop(0, '#0f172a');
    grad.addColorStop(1, '#03060d');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🕰️ Pendulum Wave Orchestra', W * 0.5, 84);
    ctx.fillStyle = '#94a3b8';
    ctx.font = 'italic 400 26px Georgia, serif';
    ctx.fillText('θₙ(t) = θ₀ · cos(2π · (f₀ + n·Δf) · t)', W * 0.5, 132);

    const freqs = bp.pendulumFreqs || Array.from({ length: 18 }, (_, n) => 0.36 + n * 0.036);
    const N = freqs.length;
    const topY = 190;
    const spanY = H - 280;
    const cx = W * 0.5;
    const maxAmp = W * 0.42;

    // Center harmonic trigger laser line
    ctx.strokeStyle = 'rgba(56, 189, 248, 0.25)';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(cx, topY + spanY); ctx.stroke();

    // Connecting glowing sine ribbon through all pendulum bobs
    ctx.save();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let n = 0; n < N; n++) {
      const ang = Math.cos(Math.PI * 2 * freqs[n] * t);
      const y = topY + 55 + (n / (N - 1)) * (spanY - 85);
      const x = cx + ang * maxAmp;
      if (n === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.restore();

    for (let n = 0; n < N; n++) {
      const f = freqs[n];
      const ang = Math.cos(Math.PI * 2 * f * t);
      const y = topY + 55 + (n / (N - 1)) * (spanY - 85);
      const x = cx + ang * maxAmp;
      const hue = (n / N) * 280 + 185;
      const nearCenter = Math.abs(ang) < 0.09;

      // String from pivot
      ctx.strokeStyle = `hsla(${hue}, 85%, 65%, 0.28)`;
      ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(cx, topY); ctx.lineTo(x, y); ctx.stroke();

      // Luminous bob + crossing shockwave ring
      ctx.save();
      if (nearCenter) {
        ctx.strokeStyle = `hsla(${hue}, 95%, 75%, 0.85)`;
        ctx.lineWidth = 4;
        ctx.beginPath(); ctx.arc(x, y, 32, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.fillStyle = nearCenter ? '#ffffff' : `hsl(${hue}, 92%, 62%)`;
      ctx.shadowColor = `hsl(${hue}, 95%, 60%)`;
      ctx.shadowBlur = nearCenter ? 32 : 16;
      ctx.beginPath(); ctx.arc(x, y, nearCenter ? 21 : 15, 0, Math.PI * 2); ctx.fill();
      ctx.restore();
    }
  }

  // 2. GRAVITY MARBLE PIANO (Smooth downward scrolling camera + real parabolic arc + impact ripples!)
  renderMarblePiano(ctx, W, H, bp, t) {
    ctx.fillStyle = '#060913';
    ctx.fillRect(0, 0, W, H);

    const md = bp.marbleData;
    if (!md) return;
    const { bounceSec, platforms } = md;
    const step = Math.floor(t / bounceSec);
    const localU = (t % bounceSec) / bounceSec;
    const p0 = platforms[Math.min(platforms.length - 1, step)];
    const p1 = platforms[Math.min(platforms.length - 1, step + 1)];

    // True parabolic marble trajectory: x linear, y quadratic gravity arc
    const mxNorm = p0.xNorm + (p1.xNorm - p0.xNorm) * localU;
    const mx = mxNorm * W;
    const baseY = p0.yWorld + (p1.yWorld - p0.yWorld) * localU;
    const jumpArc = 4 * localU * (1 - localU) * 165; // Exact parabola h(u) = 4u(1-u)H
    const myWorld = baseY - jumpArc - 24;

    // Smooth scrolling camera keeping marble nicely centered at 44% viewport height
    const camY = baseY - H * 0.44;

    // Subtle parallax grid
    ctx.strokeStyle = 'rgba(255,255,255,0.04)';
    ctx.lineWidth = 1.5;
    const gridOff = -(camY % 90);
    for (let gy = gridOff; gy < H; gy += 90) {
      ctx.beginPath(); ctx.moveTo(0, gy); ctx.lineTo(W, gy); ctx.stroke();
    }

    // Draw visible platforms around camera
    for (const p of platforms) {
      const sy = p.yWorld - camY;
      if (sy < -80 || sy > H + 80) continue;
      const px = p.xNorm * W;
      const dtHit = t - p.tHit;
      const isHit = dtHit >= 0 && dtHit < 0.28;
      const recoil = isHit ? Math.sin((dtHit / 0.28) * Math.PI) * 10 : 0;

      ctx.save();
      ctx.translate(px, sy + recoil);
      ctx.rotate(p.tilt);
      ctx.fillStyle = isHit ? '#ffffff' : p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = isHit ? 34 : 12;
      ctx.beginPath();
      ctx.roundRect(-88, -11, 176, 22, 11);
      ctx.fill();
      ctx.restore();

      if (isHit) {
        const ringR = 24 + (dtHit / 0.28) * 90;
        ctx.save();
        ctx.strokeStyle = `rgba(255,255,255,${(1 - dtHit / 0.28).toFixed(2)})`;
        ctx.lineWidth = 3.5;
        ctx.beginPath(); ctx.arc(px, sy, ringR, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }
    }

    // Glowing marble trail (6 past points)
    for (let k = 6; k >= 1; k--) {
      const tk = Math.max(0, t - k * 0.018);
      const sk = Math.floor(tk / bounceSec);
      const uk = (tk % bounceSec) / bounceSec;
      const a0 = platforms[Math.min(platforms.length - 1, sk)];
      const a1 = platforms[Math.min(platforms.length - 1, sk + 1)];
      const tx = (a0.xNorm + (a1.xNorm - a0.xNorm) * uk) * W;
      const ty = a0.yWorld + (a1.yWorld - a0.yWorld) * uk - 4 * uk * (1 - uk) * 165 - 24 - camY;
      ctx.fillStyle = `rgba(56, 189, 248, ${(0.45 * (1 - k / 7)).toFixed(2)})`;
      ctx.beginPath(); ctx.arc(tx, ty, 20 * (1 - k / 9), 0, Math.PI * 2); ctx.fill();
    }

    // Main glowing marble
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = '#38bdf8';
    ctx.shadowBlur = 32;
    ctx.beginPath(); ctx.arc(mx, myWorld - camY, 22, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    // Clean top header overlay
    ctx.fillStyle = 'rgba(6, 9, 19, 0.78)';
    ctx.fillRect(0, 0, W, 150);
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 40px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🔮 Gravity Marble Run Piano', W * 0.5, 64);
    ctx.fillStyle = '#38bdf8';
    ctx.font = '700 26px Georgia, serif';
    ctx.fillText(`Bounce #${step + 1}  ·  f = ${Math.round(p0.freq)} Hz`, W * 0.5, 114);
  }

  // 3. GOOGLE CALENDAR MUSIC (32-Note Playable Week Grid!)
  renderGoogleCalendar(ctx, W, H, bp, u) {
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, W, H);

    const topH = 140;
    const leftW = 104;
    const days = ['MON', 'TUE', 'WED', 'THU', 'FRI', 'SAT', 'SUN'];
    const gridW = W - leftW - 24;
    const gridH = H - topH - 56;
    const colW = gridW / 7;
    const rowH = gridH / 12;

    // Authentic Google Calendar top bar
    ctx.fillStyle = '#1a73e8';
    ctx.fillRect(0, 0, W, 76);
    ctx.fillStyle = '#ffffff';
    ctx.font = '800 30px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(`📅 Google Calendar  —  ${bp.title} (32-Note Song)`, 28, 38);

    // Day headers & gridlines
    ctx.strokeStyle = '#e2e8f0';
    ctx.lineWidth = 1.5;
    days.forEach((d, i) => {
      const x = leftW + i * colW;
      ctx.fillStyle = '#475569';
      ctx.font = '800 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(d, x + colW * 0.5, 112);
      ctx.beginPath(); ctx.moveTo(x, topH); ctx.lineTo(x, H - 56); ctx.stroke();
    });
    for (let h = 0; h < 12; h++) {
      const y = topH + h * rowH;
      ctx.fillStyle = '#64748b';
      ctx.font = '600 18px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(`${8 + h}:00`, leftW - 14, y + 6);
      ctx.beginPath(); ctx.moveTo(leftW, y); ctx.lineTo(W - 24, y); ctx.stroke();
    }

    const blocks = bp.calendarBlocks || [];
    const playX = leftW + u * gridW;

    for (const blk of blocks) {
      const bx = leftW + blk.u0 * gridW;
      const bw = Math.max(26, blk.uW * gridW);
      const by = topH + blk.rowNorm * (gridH - rowH * 1.4) + 12;
      const bh = rowH * 1.05;
      const isHit = playX >= bx && playX <= bx + bw;
      const isPassed = playX > bx + bw;

      ctx.save();
      ctx.fillStyle = isHit ? '#111827' : blk.color;
      ctx.globalAlpha = isPassed ? 0.55 : 1.0;
      if (isHit) {
        ctx.shadowColor = blk.color;
        ctx.shadowBlur = 22;
      }
      ctx.beginPath();
      ctx.roundRect(bx, by, bw, bh, 9);
      ctx.fill();
      ctx.restore();

      if (isHit) {
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 18px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(blk.label, bx + bw * 0.5, by - 14);
      }
    }

    // Iconic red Google Calendar current-time line
    ctx.strokeStyle = '#ea4335';
    ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(playX, topH - 12); ctx.lineTo(playX, H - 56); ctx.stroke();
    ctx.fillStyle = '#ea4335';
    ctx.beginPath(); ctx.arc(playX, topH - 12, 11, 0, Math.PI * 2); ctx.fill();
  }

  // 4. MUSICAL SORTING ALGORITHMS (QuickSort + Emerald Verification Sweep!)
  renderSortingMusic(ctx, W, H, bp, u) {
    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);
    const frames = bp.sortFrames || [{ arr: [1, 2, 3], a: -1, b: -1, verifyIdx: -1 }];
    const idx = Math.min(frames.length - 1, Math.floor(u * frames.length));
    const frame = frames[idx];
    const arr = frame.arr;
    const N = arr.length;

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🌈 QuickSort Playing Music', W * 0.5, 86);
    ctx.fillStyle = frame.verifyIdx >= 0 ? '#4ade80' : '#94a3b8';
    ctx.font = '700 26px "Consolas", monospace';
    ctx.fillText(
      frame.verifyIdx >= 0 ? `✅ SORTED! Verifying ${frame.verifyIdx + 1}/${N}` : `O(n log n)  ·  Swap ${idx} / ${frames.length - N}`,
      W * 0.5,
      138
    );

    const padX = 48;
    const baseY = H - 110;
    const maxH = H - 300;
    const bw = (W - padX * 2) / N;

    for (let i = 0; i < N; i++) {
      const val = arr[i];
      const bh = (val / N) * maxH;
      const isVerified = frame.verifyIdx >= 0 && i <= frame.verifyIdx;
      const isActive = i === frame.a || i === frame.b;
      const hue = (val / N) * 310;
      ctx.fillStyle = isActive ? '#ffffff' : isVerified ? '#22c55e' : `hsl(${hue}, 88%, 58%)`;
      ctx.fillRect(padX + i * bw + 1.5, baseY - bh, Math.max(3, bw - 3), bh);
    }
  }

  // 5. STRING ART LOOM (780 High-Contrast Chords + Gallery Rim)
  renderStringArt(ctx, W, H, bp, u) {
    ctx.fillStyle = '#f7f3eb';
    ctx.fillRect(0, 0, W, H);
    const sa = bp.stringArt || { numNails: 96, chords: [] };
    const cx = W * 0.5;
    const cy = H * 0.53;
    const R = Math.min(W, H) * 0.42;
    const shown = Math.floor(Math.min(1, u / 0.88) * sa.chords.length);

    ctx.fillStyle = '#111827';
    ctx.font = '800 40px Georgia, serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🧵 1-Thread String Art — ${bp.title}`, W * 0.5, 82);

    const last = shown > 0 ? sa.chords[shown - 1] : [0, 0];
    ctx.fillStyle = '#525252';
    ctx.font = 'italic 600 26px Georgia, serif';
    ctx.fillText(`Nail #${last[0]} → Nail #${last[1]}   (${shown} / ${sa.chords.length} chords)`, W * 0.5, 132);

    // Warm gallery shadow circle
    ctx.save();
    ctx.fillStyle = '#ffffff';
    ctx.shadowColor = 'rgba(0,0,0,0.12)';
    ctx.shadowBlur = 32;
    ctx.beginPath(); ctx.arc(cx, cy, R + 16, 0, Math.PI * 2); ctx.fill();
    ctx.restore();

    const nailPt = (i) => {
      const a = (i / sa.numNails) * Math.PI * 2 - Math.PI / 2;
      return { x: cx + Math.cos(a) * R, y: cy + Math.sin(a) * R };
    };

    ctx.strokeStyle = 'rgba(17, 24, 39, 0.22)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    for (let i = 0; i < shown; i++) {
      const [a, b] = sa.chords[i];
      const p0 = nailPt(a);
      const p1 = nailPt(b);
      ctx.moveTo(p0.x, p0.y);
      ctx.lineTo(p1.x, p1.y);
    }
    ctx.stroke();

    if (shown > 0 && u < 0.90) {
      const p0 = nailPt(last[0]);
      const p1 = nailPt(last[1]);
      ctx.strokeStyle = '#dc2626';
      ctx.lineWidth = 3.5;
      ctx.beginPath(); ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.stroke();
    }

    ctx.fillStyle = '#1f2937';
    for (let i = 0; i < sa.numNails; i++) {
      const p = nailPt(i);
      ctx.beginPath(); ctx.arc(p.x, p.y, 3.2, 0, Math.PI * 2); ctx.fill();
    }
  }

  // 6. COUNTRY FLAG TERRITORY WAR (Real Vector Flag Emblems + Animated Dominance Bar)
  renderFlagTerritory(ctx, W, H, bp, u) {
    ctx.fillStyle = '#090d16';
    ctx.fillRect(0, 0, W, H);
    const sim = bp.territory;
    if (!sim) return;
    const snap = sim.snapshots[Math.min(sim.snapshots.length - 1, Math.floor(u * sim.snapshots.length))];
    const G = sim.G;

    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 42px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('🏳️ Country Flag Territory War', W * 0.5, 82);

    const boardSize = Math.min(W - 76, H - 340);
    const cell = boardSize / G;
    const ox = (W - boardSize) * 0.5;
    const oy = 140;

    for (let y = 0; y < G; y++) {
      for (let x = 0; x < G; x++) {
        const tm = sim.teams[snap.board[y * G + x]];
        ctx.fillStyle = tm.color;
        ctx.fillRect(ox + x * cell, oy + y * cell, cell + 0.6, cell + 0.6);
      }
    }
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.lineWidth = 3;
    ctx.strokeRect(ox, oy, boardSize, boardSize);

    // Draw crisp circular vector flag balls
    for (const b of snap.balls) {
      const tm = sim.teams[b.id];
      const bx = ox + (b.x + 0.5) * cell;
      const by = oy + (b.y + 0.5) * cell;
      const r = cell * 1.15;
      ctx.save();
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.clip();
      if (tm.iso === 'MAR') {
        ctx.fillStyle = '#c1272d'; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        ctx.fillStyle = '#006233'; ctx.beginPath(); ctx.arc(bx, by, r * 0.42, 0, Math.PI * 2); ctx.fill();
      } else if (tm.iso === 'FRA') {
        ctx.fillStyle = '#002395'; ctx.fillRect(bx - r, by - r, r * 0.68, r * 2);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - r * 0.33, by - r, r * 0.68, r * 2);
        ctx.fillStyle = '#ed2939'; ctx.fillRect(bx + r * 0.33, by - r, r * 0.68, r * 2);
      } else if (tm.iso === 'BRA') {
        ctx.fillStyle = '#009c3b'; ctx.fillRect(bx - r, by - r, r * 2, r * 2);
        ctx.fillStyle = '#ffdf00';
        ctx.beginPath(); ctx.moveTo(bx, by - r * 0.72); ctx.lineTo(bx + r * 0.75, by); ctx.lineTo(bx, by + r * 0.72); ctx.lineTo(bx - r * 0.75, by); ctx.closePath(); ctx.fill();
        ctx.fillStyle = '#002776'; ctx.beginPath(); ctx.arc(bx, by, r * 0.34, 0, Math.PI * 2); ctx.fill();
      } else {
        ctx.fillStyle = '#74acdf'; ctx.fillRect(bx - r, by - r, r * 2, r * 0.68);
        ctx.fillStyle = '#ffffff'; ctx.fillRect(bx - r, by - r * 0.33, r * 2, r * 0.68);
        ctx.fillStyle = '#74acdf'; ctx.fillRect(bx - r, by + r * 0.33, r * 2, r * 0.68);
        ctx.fillStyle = '#f6b40e'; ctx.beginPath(); ctx.arc(bx, by, r * 0.25, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.stroke();
    }

    // Animated stacked dominance bar + percentages
    const total = G * G;
    const barY = oy + boardSize + 36;
    let curX = ox;
    for (const tm of sim.teams) {
      const w = (snap.counts[tm.id] / total) * boardSize;
      ctx.fillStyle = tm.color;
      ctx.fillRect(curX, barY, w, 28);
      curX += w;
    }
    sim.teams.forEach((tm, idx) => {
      const pct = Math.round((snap.counts[tm.id] / total) * 100);
      const bx = ox + (idx % 2) * (boardSize * 0.52);
      const by = barY + 56 + Math.floor(idx / 2) * 48;
      ctx.fillStyle = tm.color;
      ctx.fillRect(bx, by, 22, 22);
      ctx.fillStyle = '#f8fafc';
      ctx.font = '800 24px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(`${tm.name}: ${pct}%`, bx + 32, by + 18);
    });
  }

  // 7. RUBIK'S CUBE MOSAIC (3D Beveled Tiles + Zoom-Out Reveal)
  renderRubiksMosaic(ctx, W, H, bp, u) {
    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, W, H);
    const cols = bp.cols || 36;
    const rows = bp.rows || 36;
    const rPixels = bp.rubikPixels || bp.pixels || [];
    const total = cols * rows;
    const solveU = Math.min(1, u / 0.78);
    const revU = u <= 0.78 ? 0 : (u - 0.78) / 0.22;
    const solved = Math.floor(solveU * total);

    const fit = Math.min((W - 60) / cols, (H - 210) / rows);
    const zoom = 1 + (1 - revU) * 0.45;
    const cell = fit * zoom;
    const ox = (W - cols * cell) * 0.5;
    const oy = 120 + (H - 180 - rows * cell) * 0.5;

    ctx.save();
    ctx.beginPath(); ctx.rect(0, 108, W, H - 108); ctx.clip();
    for (let i = 0; i < total; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const x = ox + c * cell;
      const y = oy + r * cell;
      const [R, G, B] = i < solved ? rPixels[i] : [32, 32, 40];
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.beginPath();
      ctx.roundRect(x + 1.5, y + 1.5, cell - 3, cell - 3, Math.max(3, cell * 0.16));
      ctx.fill();
    }
    ctx.strokeStyle = '#000000';
    ctx.lineWidth = 4;
    for (let c = 0; c <= cols; c += 3) {
      ctx.beginPath(); ctx.moveTo(ox + c * cell, oy); ctx.lineTo(ox + c * cell, oy + rows * cell); ctx.stroke();
    }
    for (let r = 0; r <= rows; r += 3) {
      ctx.beginPath(); ctx.moveTo(ox, oy + r * cell); ctx.lineTo(ox + cols * cell, oy + r * cell); ctx.stroke();
    }
    ctx.restore();

    ctx.fillStyle = '#09090b';
    ctx.fillRect(0, 0, W, 108);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 38px system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`🧊 ${Math.round((cols / 3) * (rows / 3))} Rubik's Cubes → ${bp.title}`, W * 0.5, 66);
  }

  // 8. WINDOWS DESKTOP ICONS ART
  renderWindowsIcons(ctx, W, H, bp, u) {
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, '#0f4c81');
    grad.addColorStop(0.5, '#1e88e5');
    grad.addColorStop(1, '#0d2b4e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, W, H);

    const taskH = 66;
    const cols = bp.cols || 32;
    const rows = bp.rows || 32;
    const pixels = bp.pixels || [];
    const total = cols * rows;
    const revealCount = Math.floor(Math.min(1, u / 0.8) * total);

    const pad = 44;
    const cell = Math.min((W - pad * 2) / cols, (H - taskH - pad * 2 - 90) / rows);
    const ox = (W - cols * cell) * 0.5;
    const oy = 95 + (H - taskH - 95 - rows * cell) * 0.5;

    ctx.fillStyle = '#ffffff';
    ctx.font = '800 34px "Segoe UI", system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`💻 Drawing ${bp.title} With ${total} Windows Folders`, W * 0.5, 58);

    let lastX = ox, lastY = oy;
    for (let i = 0; i < revealCount; i++) {
      const c = i % cols;
      const r = Math.floor(i / cols);
      const [R, G, B] = pixels[i] || [250, 204, 21];
      const x = ox + c * cell;
      const y = oy + r * cell;
      const fw = cell * 0.86;
      const fh = cell * 0.74;
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(x, y + fh * 0.14, fw * 0.42, fh * 0.18);
      ctx.fillRect(x, y + fh * 0.28, fw, fh * 0.72);
      ctx.strokeStyle = 'rgba(0,0,0,0.24)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x, y + fh * 0.28, fw, fh * 0.72);
      lastX = x + fw * 0.5;
      lastY = y + fh * 0.5;
    }

    // White Windows pointer cursor dragging icons into place!
    if (revealCount < total) {
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.strokeStyle = '#000000';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(lastX, lastY);
      ctx.lineTo(lastX, lastY + 26);
      ctx.lineTo(lastX + 8, lastY + 20);
      ctx.lineTo(lastX + 18, lastY + 20);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
    ctx.fillRect(0, H - taskH, W, taskH);
    ctx.fillStyle = '#38bdf8';
    ctx.fillRect(W * 0.5 - 16, H - taskH + 17, 14, 14);
    ctx.fillRect(W * 0.5 + 2, H - taskH + 17, 14, 14);
    ctx.fillRect(W * 0.5 - 16, H - taskH + 35, 14, 14);
    ctx.fillRect(W * 0.5 + 2, H - taskH + 35, 14, 14);
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '600 20px "Segoe UI", sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(`${revealCount} folders · Ready`, W - 26, H - taskH * 0.5 + 6);
  }

  // 9. LIVE CSS CODE PORTRAIT
  renderCssCode(ctx, W, H, bp, u) {
    const isWide = W > H;
    ctx.fillStyle = '#1e1e1e';
    ctx.fillRect(0, 0, W, H);
    const cols = bp.cols || 32;
    const rows = bp.rows || 32;
    const pixels = bp.pixels || [];
    const total = cols * rows;
    const painted = Math.floor(Math.min(1, u / 0.85) * total);

    const codeRect = isWide ? { x: 24, y: 76, w: W * 0.44, h: H - 100 } : { x: 24, y: 76, w: W - 48, h: H * 0.36 };
    const prevRect = isWide ? { x: W * 0.48, y: 76, w: W * 0.50, h: H - 100 } : { x: 24, y: H * 0.44, w: W - 48, h: H * 0.52 };

    ctx.fillStyle = '#252526';
    ctx.fillRect(0, 0, W, 56);
    ctx.fillStyle = '#cccccc';
    ctx.font = '700 22px "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`👨‍💻  VS Code — ${bp.title}.css (${painted} pixels)`, 24, 36);

    ctx.save();
    ctx.fillStyle = '#141414';
    ctx.beginPath(); ctx.roundRect(codeRect.x, codeRect.y, codeRect.w, codeRect.h, 12); ctx.fill();
    ctx.clip();
    const linesToShow = Math.floor(codeRect.h / 28) - 2;
    const startIdx = Math.max(0, painted - linesToShow);
    ctx.font = '600 18px "Consolas", "Courier New", monospace';
    for (let i = 0; i < linesToShow && startIdx + i < painted; i++) {
      const idx = startIdx + i;
      const c = idx % cols;
      const r = Math.floor(idx / cols);
      const [R, G, B] = pixels[idx] || [255, 255, 255];
      const ly = codeRect.y + 34 + i * 28;
      ctx.fillStyle = '#64748b';
      ctx.fillText(String(idx + 1).padStart(4, ' '), codeRect.x + 14, ly);
      ctx.fillStyle = '#9cdcfe';
      ctx.fillText(`  ${c}px ${r}px 0`, codeRect.x + 76, ly);
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillText(` rgb(${R},${G},${B}),`, codeRect.x + 215, ly);
    }
    ctx.restore();

    ctx.fillStyle = '#0f172a';
    ctx.beginPath(); ctx.roundRect(prevRect.x, prevRect.y, prevRect.w, prevRect.h, 14); ctx.fill();
    const cell = Math.min((prevRect.w - 48) / cols, (prevRect.h - 48) / rows);
    const ox = prevRect.x + (prevRect.w - cols * cell) * 0.5;
    const oy = prevRect.y + (prevRect.h - rows * cell) * 0.5;
    for (let i = 0; i < painted; i++) {
      const [R, G, B] = pixels[i];
      ctx.fillStyle = `rgb(${R},${G},${B})`;
      ctx.fillRect(ox + (i % cols) * cell, oy + Math.floor(i / cols) * cell, cell + 0.5, cell + 0.5);
    }
  }

  // 10. MATRIX ASCII TERMINAL
  renderMatrixAscii(ctx, W, H, bp, u, t) {
    ctx.fillStyle = '#020b04';
    ctx.fillRect(0, 0, W, H);
    const cols = bp.cols || 32;
    const rows = bp.rows || 32;
    const pixels = bp.pixels || [];
    const ramp = ' .:-=+*#%@';
    const total = cols * rows;
    const shown = Math.floor(Math.min(1, u / 0.85) * total);

    const cell = Math.min((W - 60) / cols, (H - 180) / rows);
    const ox = (W - cols * cell) * 0.5;
    const oy = 110 + (H - 160 - rows * cell) * 0.5;

    // Subtle falling binary rain in background
    ctx.fillStyle = 'rgba(34, 197, 94, 0.12)';
    ctx.font = '700 18px "Consolas", monospace';
    for (let k = 0; k < 24; k++) {
      const rx = (k * 53) % W;
      const ry = ((t * 180 + k * 97) % H);
      ctx.fillText(k % 2 === 0 ? '1' : '0', rx, ry);
    }

    ctx.fillStyle = '#22c55e';
    ctx.font = '700 26px "Consolas", monospace';
    ctx.textAlign = 'left';
    ctx.fillText(`root@matrix:~$ ./draw_ascii --target="${bp.title}" [${Math.round(u * 100)}%]`, 34, 62);

    ctx.font = `700 ${Math.max(10, Math.floor(cell * 0.92))}px "Consolas", monospace`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < shown; i++) {
      const [R, G, B] = pixels[i];
      const luma = (0.299 * R + 0.587 * G + 0.114 * B) / 255;
      const ch = ramp[Math.min(ramp.length - 1, Math.floor(luma * ramp.length))];
      const bright = Math.round(90 + luma * 165);
      ctx.fillStyle = `rgb(20, ${bright}, 70)`;
      ctx.fillText(ch, ox + (i % cols + 0.5) * cell, oy + (Math.floor(i / cols) + 0.5) * cell);
    }
  }
}

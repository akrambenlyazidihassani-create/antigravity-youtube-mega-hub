import { VISUAL_THEMES } from '../math/originalIdeasMode.js';
import { Batch2Renderer } from './proSeriesBatch2Viewport.js';
import { Batch3Renderer } from './proSeriesBatch3Viewport.js';

const BATCH2_RENDER_IDS = new Set([
  'voronoi_war',
  'curve_racer',
  'sand_hourglass',
  'swarm_morph',
  'gravity_sniper',
]);

const BATCH3_RENDER_IDS = new Set([
  'pendulum_sculptor',
  'laser_chamber',
  'audio_canyon',
  'cellular_synth',
  'leaderboard_race',
]);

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

export class OriginalIdeasRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.batch2 = new Batch2Renderer();
    this.batch3 = new Batch3Renderer();
  }

  _getTheme(bp) {
    return VISUAL_THEMES[bp?.theme] || VISUAL_THEMES.cyber;
  }

  _drawBackdrop(ctx, w, h, theme, pulse = 0) {
    const grad = ctx.createRadialGradient(w * 0.5, h * 0.48, 20, w * 0.5, h * 0.5, Math.max(w, h) * 0.8);
    grad.addColorStop(0, theme.bg0);
    grad.addColorStop(1, theme.bg1);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle studio grid
    ctx.strokeStyle = theme.grid;
    ctx.lineWidth = 1;
    const step = Math.round(Math.min(w, h) / 15);
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    // Center ambient aura responding to audio/collision pulse
    ctx.save();
    ctx.globalAlpha = 0.08 + clamp(pulse, 0, 1) * 0.14;
    const aura = ctx.createRadialGradient(w * 0.5, h * 0.5, 10, w * 0.5, h * 0.5, Math.min(w, h) * 0.45);
    aura.addColorStop(0, theme.accent);
    aura.addColorStop(1, 'transparent');
    ctx.fillStyle = aura;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  _drawHud(ctx, w, h, bp, t, theme, metricText, hookText) {
    const isLandscape = w > h;
    const pad = Math.round(Math.min(w, h) * 0.036);
    const titleSz = Math.round(Math.min(w, h) * (isLandscape ? 0.036 : 0.038));
    const subSz = Math.round(titleSz * 0.62);

    // Top centered header pill
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillStyle = theme.ink;
    ctx.font = `900 ${titleSz}px Inter, system-ui, sans-serif`;
    ctx.fillText(bp.title || bp.name || 'PRO SERIES STUDIO', w * 0.5, pad, w - pad * 2);

    if (hookText) {
      ctx.fillStyle = theme.accent;
      ctx.font = `700 ${subSz}px Inter, system-ui, sans-serif`;
      ctx.fillText(hookText, w * 0.5, pad + titleSz * 1.24, w - pad * 2);
    }

    // Bottom live metric + timeline bar
    const dur = Math.max(1, bp.duration || 16);
    const pct = clamp(t / dur, 0, 1);
    const barY = h - pad - 18;
    const barW = w - pad * 2;

    if (metricText) {
      ctx.fillStyle = theme.muted;
      ctx.font = `700 ${Math.round(subSz * 0.95)}px monospace`;
      ctx.textBaseline = 'bottom';
      ctx.fillText(metricText, w * 0.5, barY - 12, barW);
    }

    drawRoundedRect(ctx, pad, barY, barW, 8, 4);
    ctx.fillStyle = 'rgba(255,255,255,0.12)';
    ctx.fill();
    drawRoundedRect(ctx, pad, barY, barW * pct, 8, 4);
    ctx.fillStyle = theme.accent;
    ctx.fill();
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
  }

  renderAtTime(blueprint, t) {
    if (!this.canvas || !this.ctx || !blueprint) return;
    const w = blueprint.canvasW || this.canvas.width || 1080;
    const h = blueprint.canvasH || this.canvas.height || 1920;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }
    const ctx = this.ctx;
    const theme = this._getTheme(blueprint);
    const id = blueprint.ideaId;
    const data = blueprint.data || {};
    const dur = Math.max(1, blueprint.duration || 16);

    let metric = `${t.toFixed(1)}s / ${dur.toFixed(0)}s`;
    let hook = blueprint.hook || '';

    if (BATCH2_RENDER_IDS.has(id)) {
      const res = this.batch2.render(ctx, w, h, blueprint, t, theme, this._drawBackdrop.bind(this));
      if (res?.metric) metric = res.metric;
      if (res?.hook) hook = res.hook;
    } else if (BATCH3_RENDER_IDS.has(id)) {
      const res = this.batch3.render(ctx, w, h, blueprint, t, theme, this._drawBackdrop.bind(this));
      if (res?.metric) metric = res.metric;
      if (res?.hook) hook = res.hook;
    } else if (id === 'pinball_composer') {
      metric = this._renderPinball(ctx, w, h, data, t, theme);
    } else if (id === 'blade_arena') {
      metric = this._renderBladeArena(ctx, w, h, data, t, theme);
    } else if (id === 'glass_shatter') {
      const res = this._renderGlassShatter(ctx, w, h, data, t, theme);
      metric = res.metric;
      if (res.hook) hook = res.hook;
    } else if (id === 'polyrhythm_planetarium') {
      const res = this._renderPlanetarium(ctx, w, h, data, t, theme);
      metric = res.metric;
      if (res.hook) hook = res.hook;
    } else {
      metric = this._renderPolygonEscape(ctx, w, h, data, t, theme);
    }

    this._drawHud(ctx, w, h, blueprint, t, theme, metric, hook);
  }

  // ==========================================================================
  // 1. SONG-DRIVEN PINBALL COMPOSER
  // ==========================================================================
  _renderPinball(ctx, w, h, data, t, theme) {
    const frames = data.frames || [];
    const pegs = data.pegs || [];
    const hits = data.hits || [];
    const simFps = data.simFps || 60;

    let recentPulse = 0;
    let notesPlayed = 0;
    const recentHits = [];
    for (const hit of hits) {
      if (hit.t <= t) {
        notesPlayed++;
        const age = t - hit.t;
        if (age < 0.45) {
          recentHits.push({ ...hit, age });
          recentPulse = Math.max(recentPulse, 1 - age / 0.45);
        }
      }
    }

    this._drawBackdrop(ctx, w, h, theme, recentPulse);

    const arenaSize = Math.min(w * 0.86, h * 0.66);
    const cx = w * 0.5;
    const cy = h * 0.51;
    const half = arenaSize * 0.5;
    const toX = (nx) => cx + nx * half;
    const toY = (ny) => cy + ny * half;

    // Arena glass frame
    drawRoundedRect(ctx, cx - half, cy - half, arenaSize, arenaSize, 26);
    ctx.fillStyle = 'rgba(2, 6, 23, 0.58)';
    ctx.fill();
    ctx.strokeStyle = theme.accent;
    ctx.globalAlpha = 0.35 + recentPulse * 0.45;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;

    // Bottom trampoline neon bar
    ctx.strokeStyle = theme.accent2;
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(toX(-0.88), toY(0.9));
    ctx.lineTo(toX(0.88), toY(0.9));
    ctx.stroke();

    // Draw Pegs with hit-glow resonance
    const pegGlow = new Map();
    for (const rh of recentHits) {
      if (rh.pegId >= 0) {
        const g = Math.max(0, 1 - rh.age / 0.38);
        pegGlow.set(rh.pegId, Math.max(pegGlow.get(rh.pegId) || 0, g));
      }
    }

    for (const p of pegs) {
      const px = toX(p.x);
      const py = toY(p.y);
      const pr = p.r * half;
      const glow = pegGlow.get(p.id) || 0;

      if (glow > 0.02) {
        ctx.save();
        ctx.strokeStyle = `hsla(${p.hue}, 95%, 68%, ${glow * 0.85})`;
        ctx.lineWidth = 4;
        ctx.beginPath();
        ctx.arc(px, py, pr + (1 - glow) * 34, 0, TAU);
        ctx.stroke();
        ctx.restore();
      }

      ctx.fillStyle = glow > 0.05 ? `hsl(${p.hue}, 95%, 74%)` : 'rgba(148, 163, 184, 0.32)';
      ctx.beginPath();
      ctx.arc(px, py, pr * (1 + glow * 0.25), 0, TAU);
      ctx.fill();
      ctx.strokeStyle = `hsla(${p.hue}, 88%, 62%, ${0.45 + glow * 0.55})`;
      ctx.lineWidth = 2.5;
      ctx.stroke();
    }

    // Glowing ball trails + interpolated ball positions
    const fFloat = clamp(t * simFps, 0, Math.max(0, frames.length - 1));
    const f0 = Math.floor(fFloat);
    const f1 = Math.min(frames.length - 1, f0 + 1);
    const frac = fFloat - f0;

    if (frames[f0]) {
      const bCount = frames[f0].length;
      for (let bi = 0; bi < bCount; bi++) {
        // Motion trail (last 22 frames)
        ctx.beginPath();
        const trailLen = 22;
        for (let k = Math.max(0, f0 - trailLen); k <= f0; k++) {
          const pt = frames[k][bi];
          const tx = toX(pt.x);
          const ty = toY(pt.y);
          if (k === Math.max(0, f0 - trailLen)) ctx.moveTo(tx, ty);
          else ctx.lineTo(tx, ty);
        }
        ctx.strokeStyle = frames[f0][bi].color;
        ctx.globalAlpha = 0.45;
        ctx.lineWidth = 10;
        ctx.lineCap = 'round';
        ctx.stroke();
        ctx.globalAlpha = 1;

        const a = frames[f0][bi];
        const b = frames[f1][bi] || a;
        const bx = toX(a.x + (b.x - a.x) * frac);
        const by = toY(a.y + (b.y - a.y) * frac);

        ctx.save();
        ctx.shadowColor = a.color;
        ctx.shadowBlur = 24;
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(bx, by, 0.048 * half, 0, TAU);
        ctx.fill();
        ctx.strokeStyle = a.color;
        ctx.lineWidth = 5;
        ctx.stroke();
        ctx.restore();
      }
    }

    return `NOTES PLAYED: ${notesPlayed}  ·  LAYOUT: ${(data.layout || 'plinko').toUpperCase()}  ·  MELODY: ${(data.melodyKey || '').toUpperCase()}`;
  }

  // ==========================================================================
  // 2. BLADE-SPINNER SURVIVAL ARENA
  // ==========================================================================
  _renderBladeArena(ctx, w, h, data, t, theme) {
    const frames = data.frames || [];
    const clashes = data.clashes || [];
    const simFps = data.simFps || 60;

    let clashPulse = 0;
    const sparks = [];
    for (const c of clashes) {
      if (c.t <= t && t - c.t < 0.35) {
        const age = t - c.t;
        clashPulse = Math.max(clashPulse, 1 - age / 0.35);
        sparks.push({ ...c, age });
      }
    }

    this._drawBackdrop(ctx, w, h, theme, clashPulse);

    const fIdx = clamp(Math.floor(t * simFps), 0, Math.max(0, frames.length - 1));
    const frame = frames[fIdx];
    if (!frame) return 'BLADE ARENA';

    const cx = w * 0.5;
    const cy = h * 0.51;
    const scale = Math.min(w * 0.44, h * 0.34);
    const arenaPx = frame.arenaR * scale;

    // Outer shrinking storm zone + bright combat ring
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, arenaPx, 0, TAU);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.72)';
    ctx.fill();
    ctx.strokeStyle = theme.accent2;
    ctx.shadowColor = theme.accent2;
    ctx.shadowBlur = 20 + clashPulse * 25;
    ctx.lineWidth = 6;
    ctx.stroke();
    ctx.restore();

    // Inner concentric arena rings
    for (let r = 0.33; r <= 0.67; r += 0.33) {
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.16)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, arenaPx * r, 0, TAU);
      ctx.stroke();
    }

    // Draw spinning blades
    const style = data.bladeStyle || 'saw';
    const teeth = style === 'star' ? 6 : style === 'scythe' ? 4 : style === 'shield' ? 8 : 10;

    for (const ft of frame.fighters) {
      if (!ft.alive) continue;
      const fx = cx + ft.x * scale;
      const fy = cy + ft.y * scale;
      const fr = ft.r * scale;

      ctx.save();
      ctx.translate(fx, fy);
      ctx.rotate(ft.angle);

      // Blade teeth silhouette
      ctx.beginPath();
      for (let k = 0; k < teeth * 2; k++) {
        const ang = (k / (teeth * 2)) * TAU;
        const rad = k % 2 === 0 ? fr * 1.15 : fr * 0.74;
        const px = Math.cos(ang) * rad;
        const py = Math.sin(ang) * rad;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = ft.color;
      ctx.shadowColor = ft.color;
      ctx.shadowBlur = ft.hp < 35 ? 30 : 14;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();
      ctx.restore();

      // Center cap with country/fighter ID
      ctx.fillStyle = '#090d16';
      ctx.beginPath();
      ctx.arc(fx, fy, fr * 0.54, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = ft.accent || '#ffffff';
      ctx.lineWidth = 3;
      ctx.stroke();

      ctx.fillStyle = '#ffffff';
      ctx.font = `900 ${Math.round(fr * 0.38)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(ft.id, fx, fy);

      // Clean floating HP bar above blade
      const barW = fr * 1.7;
      const barH = 8;
      ctx.fillStyle = 'rgba(0,0,0,0.65)';
      ctx.fillRect(fx - barW / 2, fy - fr * 1.38, barW, barH);
      ctx.fillStyle = ft.hp > 40 ? '#22c55e' : '#ef4444';
      ctx.fillRect(fx - barW / 2, fy - fr * 1.38, barW * clamp(ft.hp / 100, 0, 1), barH);
    }

    // Sparks & KO shockwaves
    for (const sp of sparks) {
      const sx = cx + sp.x * scale;
      const sy = cy + sp.y * scale;
      const prog = sp.age / 0.35;
      ctx.strokeStyle = sp.type === 'ko' ? '#fde047' : sp.color || '#ffffff';
      ctx.globalAlpha = 1 - prog;
      ctx.lineWidth = sp.type === 'ko' ? 8 : 4;
      ctx.beginPath();
      ctx.arc(sx, sy, 12 + prog * (sp.type === 'ko' ? 160 : 72), 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    const alive = frame.fighters.filter((f) => f.alive);
    if (alive.length === 1) {
      const win = alive[0];
      ctx.fillStyle = '#fde047';
      ctx.font = `900 ${Math.round(Math.min(w, h) * 0.048)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.fillText(`🏆 WINNER: ${win.flag} ${win.name}!`, cx, cy - arenaPx - 46);
    }
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';

    return `SURVIVORS: ${alive.length} / ${frame.fighters.length}  ·  ARENA RADIUS: ${Math.round(frame.arenaR * 100)}%`;
  }

  // ==========================================================================
  // 3. ACOUSTIC RESONANCE GLASS-SHATTER
  // ==========================================================================
  _renderGlassShatter(ctx, w, h, data, t, theme) {
    const breakTime = data.breakTime || 10;
    const targetHz = data.targetHz || 880;
    const broken = t >= breakTime;
    const u = clamp(t / breakTime, 0, 1);
    const curHz = broken ? targetHz : 140 + (targetHz - 140) * Math.pow(u, 1.55);
    const vibAmp = broken ? 0 : Math.pow(u, 2.4) * 18;
    const flash = broken ? Math.max(0, 1 - (t - breakTime) * 3.5) : 0;

    this._drawBackdrop(ctx, w, h, theme, broken ? flash : u * 0.5);

    const cx = w * 0.5;
    const cy = h * 0.49;
    const objR = Math.min(w * 0.34, h * 0.25);

    // Expanding acoustic resonance rings from speaker emitter
    for (let k = 0; k < 4; k++) {
      const ringProg = ((t * (1.2 + u * 2.5) + k * 0.25) % 1);
      ctx.strokeStyle = broken ? '#f43f5e' : theme.accent;
      ctx.globalAlpha = (1 - ringProg) * (broken ? 0.2 : 0.42);
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(cx, cy, objR * 0.4 + ringProg * objR * 1.45, 0, TAU);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    const matColors = {
      crystal: { fill: 'rgba(186, 230, 253, 0.28)', stroke: '#e0f2fe' },
      ice: { fill: 'rgba(56, 189, 248, 0.32)', stroke: '#7dd3fc' },
      gold: { fill: 'rgba(251, 191, 36, 0.34)', stroke: '#fde68a' },
      obsidian: { fill: 'rgba(168, 85, 247, 0.3)', stroke: '#e9d5ff' },
    };
    const mat = matColors[data.material] || matColors.crystal;

    const shards = data.shards || [];
    const dtBreak = broken ? (t - breakTime) * 0.58 : 0; // cinematic slow-mo fracture!

    ctx.save();
    for (const sh of shards) {
      const shakeX = broken ? 0 : Math.sin(t * 75 + sh.shimmer * 20) * vibAmp;
      const shakeY = broken ? 0 : Math.cos(t * 68 + sh.shimmer * 15) * vibAmp * 0.7;
      const sx = cx + (sh.cx + sh.vx * dtBreak) * objR * 1.25 + shakeX;
      const sy = cy + (sh.cy + sh.vy * dtBreak + 1.4 * dtBreak * dtBreak) * objR * 1.25 + shakeY;

      ctx.save();
      ctx.translate(sx, sy);
      ctx.rotate(sh.rotSpeed * dtBreak);
      ctx.beginPath();
      sh.poly.forEach((pt, idx) => {
        const px = pt[0] * objR * 1.25;
        const py = pt[1] * objR * 1.25;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.fillStyle = mat.fill;
      ctx.fill();
      ctx.strokeStyle = mat.stroke;
      ctx.globalAlpha = broken ? clamp(1 - dtBreak * 0.28, 0.15, 1) : 0.45 + u * 0.55;
      ctx.lineWidth = broken ? 2.5 : 1.5 + u * 2;
      ctx.stroke();
      ctx.restore();
    }
    ctx.restore();

    // Frequency Readout Pill
    ctx.textAlign = 'center';
    ctx.fillStyle = broken ? '#fb7185' : theme.accent;
    ctx.font = `900 ${Math.round(Math.min(w, h) * 0.058)}px monospace`;
    ctx.fillText(`${Math.round(curHz)} Hz`, cx, cy + objR * 1.42);
    ctx.textAlign = 'left';

    return {
      metric: broken ? `💥 RESONANT SHATTER AT ${Math.round(targetHz)} Hz` : `SWEEPING ACOUSTIC FREQUENCY → TARGET ${Math.round(targetHz)} Hz`,
      hook: broken ? '💥 STRUCTURAL FAILURE — BASS DROP!' : null,
    };
  }

  // ==========================================================================
  // 4. POLY-RHYTHM PLANETARIUM
  // ==========================================================================
  _renderPlanetarium(ctx, w, h, data, t, theme) {
    const planets = data.planets || [];
    const alignT = data.alignTime || 14;
    const alignDist = Math.abs(t - alignT);
    const alignGlow = Math.max(0, 1 - alignDist / 0.9);

    this._drawBackdrop(ctx, w, h, theme, alignGlow);

    const cx = w * 0.5;
    const cy = h * 0.51;
    const maxR = Math.min(w * 0.42, h * 0.34);

    // Golden laser trigger line (12 o'clock)
    ctx.save();
    ctx.strokeStyle = alignGlow > 0.2 ? '#fde047' : theme.accent;
    ctx.shadowColor = '#fde047';
    ctx.shadowBlur = 12 + alignGlow * 35;
    ctx.lineWidth = 4 + alignGlow * 4;
    ctx.beginPath();
    ctx.moveTo(cx, cy);
    ctx.lineTo(cx, cy - maxR * 1.06);
    ctx.stroke();
    ctx.restore();

    // Central luminous star
    ctx.save();
    ctx.fillStyle = '#fef08a';
    ctx.shadowColor = '#f59e0b';
    ctx.shadowBlur = 28 + alignGlow * 30;
    ctx.beginPath();
    ctx.arc(cx, cy, 18 + alignGlow * 8, 0, TAU);
    ctx.fill();
    ctx.restore();

    const pts = [];
    for (const p of planets) {
      const pr = p.radius * maxR;
      ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.arc(cx, cy, pr, 0, TAU);
      ctx.stroke();

      const phase = (t / p.period) % 1;
      const ang = phase * TAU - Math.PI / 2;
      const px = cx + Math.cos(ang) * pr;
      const py = cy + Math.sin(ang) * pr;
      pts.push({ x: px, y: py, hue: p.hue });

      // Crossing flash near top laser line
      const hitDist = Math.min(phase, 1 - phase);
      const hitGlow = Math.max(0, 1 - hitDist * 14);

      // Orbital arc trail
      ctx.strokeStyle = `hsla(${p.hue}, 90%, 66%, 0.45)`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(cx, cy, pr, ang - 0.35, ang);
      ctx.stroke();

      ctx.save();
      ctx.fillStyle = hitGlow > 0.2 ? '#ffffff' : `hsl(${p.hue}, 92%, 68%)`;
      ctx.shadowColor = `hsl(${p.hue}, 95%, 65%)`;
      ctx.shadowBlur = 10 + hitGlow * 22;
      ctx.beginPath();
      ctx.arc(px, py, 8 + hitGlow * 5, 0, TAU);
      ctx.fill();
      ctx.restore();
    }

    // Geometric constellation web connecting adjacent planets
    if (pts.length > 1) {
      ctx.strokeStyle = alignGlow > 0.2 ? 'rgba(253, 224, 71, 0.7)' : 'rgba(56, 189, 248, 0.28)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.stroke();
    }

    const countdown = Math.max(0, alignT - t);
    return {
      metric: countdown > 0.1 ? `PLANETS: ${planets.length}  ·  ALIGNMENT IN ${countdown.toFixed(1)}s` : `✨ 100% GRAND ALIGNMENT ACHIEVED`,
      hook: countdown <= 0.15 ? '✨ PERFECT MATHEMATICAL ALIGNMENT!' : null,
    };
  }

  // ==========================================================================
  // 5. MORPHING POLYGON ESCAPE
  // ==========================================================================
  _renderPolygonEscape(ctx, w, h, data, t, theme) {
    const frames = data.frames || [];
    const bounces = data.bounces || [];
    const simFps = data.simFps || 60;

    let pulse = 0;
    const flashes = [];
    for (const b of bounces) {
      if (b.t <= t && t - b.t < 0.32) {
        const age = t - b.t;
        pulse = Math.max(pulse, 1 - age / 0.32);
        flashes.push({ ...b, age });
      }
    }

    this._drawBackdrop(ctx, w, h, theme, pulse);

    const fIdx = clamp(Math.floor(t * simFps), 0, Math.max(0, frames.length - 1));
    const frame = frames[fIdx];
    if (!frame) return 'MORPHING POLYGON';

    const cx = w * 0.5;
    const cy = h * 0.51;
    const scale = Math.min(w * 0.43, h * 0.33);
    const polyR = 0.78 * scale;

    if (!frame.shattered) {
      ctx.save();
      ctx.beginPath();
      for (let k = 0; k < frame.sides; k++) {
        const a = frame.polyAngle + (k / frame.sides) * TAU;
        const px = cx + Math.cos(a) * polyR;
        const py = cy + Math.sin(a) * polyR;
        if (k === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(15, 23, 42, 0.65)';
      ctx.fill();
      ctx.strokeStyle = theme.accent;
      ctx.shadowColor = theme.accent;
      ctx.shadowBlur = 14 + pulse * 26;
      ctx.lineWidth = 6;
      ctx.stroke();
      ctx.restore();

      // Big subtle watermark side count in center
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.font = `900 ${Math.round(scale * 0.62)}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(frame.sides), cx, cy);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    } else {
      // Shatter burst edges flying outward
      const dtS = t - (frame.shatteredAt || t);
      ctx.strokeStyle = '#fde047';
      ctx.globalAlpha = Math.max(0, 1 - dtS * 0.7);
      ctx.lineWidth = 5;
      for (let k = 0; k < frame.sides; k++) {
        const a = frame.polyAngle + (k / frame.sides) * TAU;
        const a2 = frame.polyAngle + ((k + 1) / frame.sides) * TAU;
        const out = dtS * 380;
        const mx = Math.cos((a + a2) * 0.5) * out;
        const my = Math.sin((a + a2) * 0.5) * out;
        ctx.beginPath();
        ctx.moveTo(cx + Math.cos(a) * polyR + mx, cy + Math.sin(a) * polyR + my);
        ctx.lineTo(cx + Math.cos(a2) * polyR + mx, cy + Math.sin(a2) * polyR + my);
        ctx.stroke();
      }
      ctx.globalAlpha = 1;
    }

    // Impact sparks
    for (const fl of flashes) {
      const fx = cx + fl.x * scale;
      const fy = cy + fl.y * scale;
      const prog = fl.age / 0.32;
      ctx.strokeStyle = theme.accent2;
      ctx.globalAlpha = 1 - prog;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(fx, fy, 10 + prog * 68, 0, TAU);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }

    // Glowing Balls + short trail
    frame.balls.forEach((b, bi) => {
      ctx.beginPath();
      for (let k = Math.max(0, fIdx - 16); k <= fIdx; k++) {
        const pb = frames[k].balls[bi];
        const tx = cx + pb.x * scale;
        const ty = cy + pb.y * scale;
        if (k === Math.max(0, fIdx - 16)) ctx.moveTo(tx, ty);
        else ctx.lineTo(tx, ty);
      }
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = 0.42;
      ctx.lineWidth = 10;
      ctx.lineCap = 'round';
      ctx.stroke();
      ctx.globalAlpha = 1;

      const bx = cx + b.x * scale;
      const by = cy + b.y * scale;
      ctx.save();
      ctx.fillStyle = '#ffffff';
      ctx.shadowColor = b.color;
      ctx.shadowBlur = 22;
      ctx.beginPath();
      ctx.arc(bx, by, b.r * scale, 0, TAU);
      ctx.fill();
      ctx.strokeStyle = b.color;
      ctx.lineWidth = 5;
      ctx.stroke();
      ctx.restore();
    });

    return frame.shattered
      ? `💥 POLYGON SHATTERED AT ${frame.sides} SIDES!`
      : `SIDES: ${frame.sides} / ${data.maxSides || 28}  ·  BOUNCES: ${frame.balls.reduce((s, b) => s + b.score, 0)}`;
  }
}

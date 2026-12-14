import { RING_GEOM, ringColor, parseLyrics } from '../math/ringEscapeMode.js';

function mulberry32(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const easeOut = (x) => 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3);
const easeIn = (x) => Math.pow(Math.max(0, Math.min(1, x)), 2);

/**
 * Renders the Ring Escape format exactly like the reference:
 * near-black background, dense thin pastel rings with jagged gap channels,
 * big grey counter in the hole, "STREAK xN" label, white ball with a beaded trail,
 * lightning crackles + thin ripple on each bounce, then the optional outro.
 */
export class RingEscapeRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.images = [];
    this.imagesKey = '';
  }

  syncImages(urls) {
    const list = Array.isArray(urls) ? urls : [];
    const key = list.map((u) => `${u.length}:${u.slice(-24)}`).join('|');
    if (key === this.imagesKey) return;
    this.imagesKey = key;
    this.images = list.map((url) => {
      const entry = { img: new Image(), silhouette: null, ready: false };
      entry.img.onload = () => {
        entry.ready = true;
        entry.silhouette = this.buildSilhouette(entry.img);
      };
      entry.img.src = url;
      return entry;
    });
  }

  /** If the photo has transparency (cut-out PNG), build the dark silhouette used at the drop. */
  buildSilhouette(img) {
    const maxS = 900;
    const s = Math.min(1, maxS / Math.max(img.naturalWidth, img.naturalHeight));
    const w = Math.max(1, Math.round(img.naturalWidth * s));
    const h = Math.max(1, Math.round(img.naturalHeight * s));
    const c = document.createElement('canvas');
    c.width = w;
    c.height = h;
    const x = c.getContext('2d');
    x.drawImage(img, 0, 0, w, h);
    let transparent = 0;
    try {
      const data = x.getImageData(0, 0, w, h).data;
      for (let i = 3; i < data.length; i += 16) if (data[i] < 24) transparent++;
      if (transparent / (data.length / 16) < 0.04) return null;
    } catch {
      return null;
    }
    x.globalCompositeOperation = 'source-in';
    x.fillStyle = '#2c2c2e';
    x.fillRect(0, 0, w, h);
    return c;
  }

  ensureSize(bp) {
    const w = bp.canvasW || 1920;
    const h = bp.canvasH || 1080;
    if (this.canvas.width !== w) this.canvas.width = w;
    if (this.canvas.height !== h) this.canvas.height = h;
  }

  renderAtTime(bp, t) {
    if (!bp.sim) return;
    this.ensureSize(bp);
    this.syncImages(bp.revealImages);
    const ctx = this.ctx;
    const W = this.canvas.width;
    const H = this.canvas.height;
    const u = Math.min(W, H) / 1080;
    const cx = W / 2;
    const cy = H * (W > H ? 0.56 : 0.5);
    const geo = { W, H, u, cx, cy };

    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.filter = 'none';
    ctx.fillStyle = '#07080d';
    ctx.fillRect(0, 0, W, H);

    if (t < bp.dropTime) {
      this.renderRingScene(bp, t, geo, {});
    } else {
      this.renderOutro(bp, t, geo);
    }
  }

  sampleSnap(bp, t) {
    const sim = bp.sim;
    const f = Math.max(0, Math.min(sim.snapCount - 1, t * sim.simFps));
    const i0 = Math.floor(f);
    const i1 = Math.min(sim.snapCount - 1, i0 + 1);
    const fr = f - i0;
    return {
      i0,
      bx: sim.snapBx[i0] + (sim.snapBx[i1] - sim.snapBx[i0]) * fr,
      by: sim.snapBy[i0] + (sim.snapBy[i1] - sim.snapBy[i0]) * fr,
      off: sim.snapOff[i0] + (sim.snapOff[i1] - sim.snapOff[i0]) * fr,
      k: sim.snapK[i0],
      streak: sim.snapStreak[i0],
    };
  }

  renderRings(bp, t, geo, s, { expand = 0, alpha = 1 } = {}) {
    const ctx = this.ctx;
    const sim = bp.sim;
    const G = RING_GEOM;
    const { W, H, u, cx, cy } = geo;
    const maxR = Math.hypot(W, H) * 0.5 + 20;
    ctx.save();
    ctx.globalAlpha = alpha;
    ctx.lineCap = 'butt';
    ctx.lineWidth = G.lineW * u * (1 + expand * 0.6);
    for (let j = s.k; j < sim.N; j++) {
      const baseR = (G.R0 + (j - s.off) * G.spacing) * u;
      const r = baseR * (1 + expand * (1.6 + (j - s.k) * 0.01));
      if (r > maxR) break;
      if (r < 4) continue;
      const c = sim.phi[j] + sim.omega[j] * t;
      const hw = sim.halfW[j];
      const [cr, cg, cb] = ringColor(bp.theme, j);
      ctx.strokeStyle = `rgb(${cr},${cg},${cb})`;
      ctx.beginPath();
      ctx.arc(cx, cy, r, c + hw, c + Math.PI * 2 - hw);
      ctx.stroke();
    }
    ctx.restore();
  }

  renderRingScene(bp, t, geo, { ringAlpha = 1, hudAlpha = 1, ballAlpha = 1 } = {}) {
    const ctx = this.ctx;
    const sim = bp.sim;
    const G = RING_GEOM;
    const { u, cx, cy } = geo;
    const tt = Math.min(t, bp.dropTime);
    const s = this.sampleSnap(bp, tt);

    this.renderRings(bp, t, geo, s, { alpha: ringAlpha });

    // Counter (big grey, behind the ball) + STREAK label
    if (hudAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = hudAlpha;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 ${Math.round(172 * u)}px "Arial Black", "Segoe UI Black", system-ui, sans-serif`;
      ctx.fillStyle = 'rgba(132, 132, 140, 0.62)';
      ctx.fillText(Math.max(0, bp.startRings - s.k).toLocaleString('en-US'), cx, cy);
      if (s.streak >= 2) {
        ctx.font = `800 ${Math.round(24 * u)}px "Segoe UI", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(236, 236, 240, 0.92)';
        ctx.fillText(`STREAK x${s.streak}`, cx, cy + 100 * u);
      }
      ctx.restore();
    }

    // Bounce FX: thin ripple + lightning crackles (as in the reference)
    const evs = sim.events;
    for (let i = 0; i < evs.length; i++) {
      const ev = evs[i];
      if (ev.t > tt) break;
      if (ev.type !== 'bounce') continue;
      const age = tt - ev.t;
      if (age > 0.42) continue;
      this.drawCrackle(bp, ev, age, geo, i, s.k);
    }

    if (ballAlpha <= 0.01) return;
    // Continuous tapered comet trail (dense sub-samples between 60 fps snapshots) + white ball
    ctx.save();
    ctx.globalAlpha = ballAlpha;
    const trailSnaps = 7;
    const sub = 4;
    const fExact = Math.max(0, Math.min(sim.snapCount - 1, tt * sim.simFps));
    for (let n = trailSnaps * sub; n >= 1; n--) {
      const fi = Math.max(0, fExact - n / sub);
      const a0 = Math.floor(fi);
      const a1 = Math.min(sim.snapCount - 1, a0 + 1);
      const fr = fi - a0;
      const px = cx + (sim.snapBx[a0] + (sim.snapBx[a1] - sim.snapBx[a0]) * fr) * u;
      const py = cy + (sim.snapBy[a0] + (sim.snapBy[a1] - sim.snapBy[a0]) * fr) * u;
      const q = 1 - n / (trailSnaps * sub + 1);
      ctx.fillStyle = `rgba(236, 238, 246, ${(0.05 + 0.32 * q * q).toFixed(3)})`;
      ctx.beginPath();
      ctx.arc(px, py, G.ballR * u * (0.25 + 0.7 * q), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.shadowColor = 'rgba(255,255,255,0.85)';
    ctx.shadowBlur = 14 * u;
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(cx + s.bx * u, cy + s.by * u, G.ballR * u, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  drawCrackle(bp, ev, age, geo, seedIdx, k) {
    const ctx = this.ctx;
    const { u, cx, cy } = geo;
    const p = age / 0.42;
    const alpha = 1 - p;
    const x = cx + ev.x * u;
    const y = cy + ev.y * u;
    const [cr, cg, cb] = ringColor(bp.theme, k);

    ctx.save();
    ctx.strokeStyle = `rgba(255,255,255,${(0.42 * alpha).toFixed(3)})`;
    ctx.lineWidth = 1.6 * u;
    ctx.beginPath();
    ctx.arc(x, y, (24 + 74 * easeOut(p)) * u, 0, Math.PI * 2);
    ctx.stroke();

    const rnd = mulberry32(seedIdx * 9973 + 17);
    const branches = 3 + Math.floor(rnd() * 2);
    const reveal = Math.min(1, age / 0.07);
    for (let b = 0; b < branches; b++) {
      const side = b % 3;
      let dir =
        side === 0 ? ev.a + Math.PI / 2 : side === 1 ? ev.a - Math.PI / 2 : ev.a + Math.PI;
      dir += (rnd() - 0.5) * 1.1;
      const segs = 7;
      const shown = Math.max(1, Math.ceil(segs * reveal));
      let px = x;
      let py = y;
      const pts = [[px, py]];
      for (let sgi = 0; sgi < segs; sgi++) {
        dir += (rnd() - 0.5) * 1.3;
        const len = (20 + rnd() * 20) * u;
        px += Math.cos(dir) * len;
        py += Math.sin(dir) * len;
        if (sgi < shown) pts.push([px, py]);
      }
      // coloured glow + white core
      for (const [lw, col] of [
        [6.5 * u, `rgba(${cr},${cg},${cb},${(0.4 * alpha).toFixed(3)})`],
        [2.4 * u, `rgba(246,240,255,${(0.95 * alpha).toFixed(3)})`],
      ]) {
        ctx.strokeStyle = col;
        ctx.lineWidth = lw;
        ctx.lineJoin = 'round';
        ctx.beginPath();
        ctx.moveTo(pts[0][0], pts[0][1]);
        for (let q = 1; q < pts.length; q++) ctx.lineTo(pts[q][0], pts[q][1]);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  drawCover(img, geo, zoom = 1, panX = 0, panY = 0, alpha = 1, blurPx = 0) {
    const ctx = this.ctx;
    const { W, H } = geo;
    const sc = Math.max(W / img.naturalWidth, H / img.naturalHeight) * zoom;
    const dw = img.naturalWidth * sc;
    const dh = img.naturalHeight * sc;
    ctx.save();
    ctx.globalAlpha = alpha;
    if (blurPx > 0.4) ctx.filter = `blur(${blurPx.toFixed(1)}px)`;
    ctx.drawImage(img, (W - dw) / 2 + panX, (H - dh) / 2 + panY, dw, dh);
    ctx.restore();
  }

  renderLyrics(bp, dt, geo) {
    const tokens = parseLyrics(bp.lyrics, bp.wordDur);
    if (!tokens.length) return;
    let idx = -1;
    for (let i = 0; i < tokens.length; i++) if (dt >= tokens[i].t) idx = i;
    if (idx < 0) return;
    const tok = tokens[idx];
    const isLast = idx === tokens.length - 1;
    const local = dt - tok.t;
    const life = isLast ? 3.0 : tokens[idx + 1].t - tok.t;
    if (local > life) return;
    const fadeIn = Math.min(1, local / 0.14);
    const fadeOut = isLast ? Math.min(1, Math.max(0, (life - local) / 0.4)) : 1;
    const ctx = this.ctx;
    const { u, cx, H } = geo;
    ctx.save();
    ctx.globalAlpha = fadeIn * fadeOut;
    ctx.translate(cx, H / 2);
    const sc = 1.08 - 0.08 * easeOut(local / 0.25);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    const size = tok.word.length > 12 ? 92 : tok.word.length > 7 ? 112 : 136;
    ctx.font = `500 ${Math.round(size * u)}px Georgia, "Times New Roman", serif`;
    ctx.shadowColor = 'rgba(0,0,0,0.7)';
    ctx.shadowBlur = 26 * u;
    ctx.fillStyle = '#ffffff';
    ctx.fillText(tok.word, 0, 0);
    ctx.restore();
  }

  renderOutro(bp, t, geo) {
    const ctx = this.ctx;
    const dt = t - bp.dropTime;
    const { W, H, u, cx, cy } = geo;
    const ready = this.images.filter((e) => e.ready);
    const mode = bp.outroMode === 'breakout' || (bp.outroMode !== 'reveal' && !ready.length) ? 'breakout' : 'reveal';

    if (mode === 'reveal' && ready.length) {
      const sil = ready[0].silhouette;
      const silDur = sil ? 0.45 : 0;
      const fadeDur = 0.4;
      if (dt < silDur + fadeDur) {
        // Rings keep spinning while the silhouette appears, then the photo blurs in
        this.renderRingScene(bp, t, geo, { hudAlpha: 1, ballAlpha: 1 });
        if (sil) {
          const a = Math.min(1, dt / 0.12);
          const sc = Math.min((H * 0.8) / sil.height, (W * 0.8) / sil.width) * (0.95 + 0.08 * Math.min(1, dt / silDur));
          ctx.save();
          ctx.globalAlpha = a;
          ctx.drawImage(sil, cx - (sil.width * sc) / 2, cy - (sil.height * sc) / 2, sil.width * sc, sil.height * sc);
          ctx.restore();
        }
      }
      if (dt >= silDur) {
        const local = dt - silDur;
        const n = ready.length;
        const idx = Math.floor(local / bp.cutDur) % n;
        const inCut = local % bp.cutDur;
        const first = local < bp.cutDur;
        const alpha = first ? Math.min(1, local / fadeDur) : 1;
        const blur = (first ? Math.max(0, 1 - local / 0.55) * 22 : Math.max(0, 1 - inCut / 0.18) * 10) * u;
        const zoom = 1.03 + 0.07 * (inCut / bp.cutDur);
        this.drawCover(ready[idx].img, geo, zoom, Math.sin(idx * 2.1) * 18 * u, 0, alpha, blur);
      }
    } else {
      // Breakout: every remaining ring blasts outward, ball flies free, then the ring
      // field drifts back dimmed behind the full song (and optional lyrics).
      const p = Math.min(1, dt / 1.1);
      const s = this.sampleSnap(bp, bp.dropTime);
      if (dt > 0.9) {
        const back = Math.min(1, (dt - 0.9) / 1.2) * 0.38;
        this.renderRings(bp, t, geo, { ...s, off: s.k - Math.max(0, 6 - (dt - 0.9) * 5) }, { alpha: back });
      }
      if (p < 1) {
        this.renderRings(bp, t, geo, s, { expand: easeIn(p), alpha: 1 - p });
        ctx.save();
        ctx.globalAlpha = 1 - p;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = `900 ${Math.round(172 * u)}px "Arial Black", "Segoe UI Black", system-ui, sans-serif`;
        ctx.fillStyle = 'rgba(132,132,140,0.62)';
        ctx.fillText(Math.max(0, bp.startRings - s.k).toLocaleString('en-US'), cx, cy);
        const d = Math.hypot(s.bx, s.by) || 1;
        const fly = dt * 2200;
        ctx.fillStyle = '#fff';
        ctx.shadowColor = '#fff';
        ctx.shadowBlur = 16 * u;
        ctx.beginPath();
        ctx.arc(cx + (s.bx + (s.bx / d) * fly) * u, cy + (s.by + (s.by / d) * fly) * u, RING_GEOM.ballR * u, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
      if (dt < 0.14) {
        ctx.fillStyle = `rgba(255,255,255,${(0.35 * (1 - dt / 0.14)).toFixed(3)})`;
        ctx.fillRect(0, 0, W, H);
      }
    }
    this.renderLyrics(bp, dt, geo);
  }
}

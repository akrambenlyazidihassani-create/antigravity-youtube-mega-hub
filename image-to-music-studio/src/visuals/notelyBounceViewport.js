const TAU = Math.PI * 2;

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function drawRoundedRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w * 0.5, h * 0.5);
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.arcTo(x + w, y, x + w, y + h, rr);
  ctx.arcTo(x + w, y + h, x, y + h, rr);
  ctx.arcTo(x, y + h, x, y, rr);
  ctx.arcTo(x, y, x + w, y, rr);
  ctx.closePath();
}

function samplePositionAt(segments, t) {
  if (!segments || !segments.length) return { x: 0, y: 0, vx: 1, vy: 1, segIdx: 0 };
  if (t <= segments[0].t0) {
    const s = segments[0];
    return { x: s.x0, y: s.y0, vx: s.vx, vy: s.vy, segIdx: 0 };
  }
  const last = segments[segments.length - 1];
  if (t >= last.t1) {
    return { x: last.x1, y: last.y1, vx: last.vx, vy: last.vy, segIdx: segments.length - 1 };
  }
  // Binary search for fast O(log N) lookup
  let lo = 0;
  let hi = segments.length - 1;
  while (lo <= hi) {
    const mid = (lo + hi) >> 1;
    const s = segments[mid];
    if (t < s.t0) hi = mid - 1;
    else if (t > s.t1) lo = mid + 1;
    else {
      const u = clamp((t - s.t0) / Math.max(1e-5, s.t1 - s.t0), 0, 1);
      return {
        x: s.x0 + (s.x1 - s.x0) * u,
        y: s.y0 + (s.y1 - s.y0) * u,
        vx: s.vx,
        vy: s.vy,
        segIdx: mid,
      };
    }
  }
  return { x: last.x1, y: last.y1, vx: last.vx, vy: last.vy, segIdx: segments.length - 1 };
}

export class NotelyBounceRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this._tileCache = new Map();
    this._customWallUrl = null;
    this._customWallImg = null;
    this._customWallPattern = null;
  }

  _syncCustomWall(url) {
    if (url === this._customWallUrl) return;
    this._customWallUrl = url;
    this._customWallImg = null;
    this._customWallPattern = null;
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      if (this._customWallUrl === url) {
        this._customWallImg = img;
        this._customWallPattern = null;
      }
    };
    img.src = url;
  }

  _getProceduralTile(style) {
    if (this._tileCache.has(style)) return this._tileCache.get(style);
    const sz = 256;
    const c = document.createElement('canvas');
    c.width = sz;
    c.height = sz;
    const g = c.getContext('2d');

    // Seeded deterministic painter so texture never flickers
    let s = 1234567;
    const rnd = () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };

    if (style === 'cyber') {
      g.fillStyle = '#0d1326';
      g.fillRect(0, 0, sz, sz);
      g.strokeStyle = 'rgba(56, 189, 248, 0.14)';
      g.lineWidth = 1.5;
      for (let i = 0; i < sz; i += 32) {
        g.beginPath(); g.moveTo(i, 0); g.lineTo(i, sz); g.stroke();
        g.beginPath(); g.moveTo(0, i); g.lineTo(sz, i); g.stroke();
      }
      for (let i = 0; i < 40; i++) {
        g.fillStyle = i % 2 === 0 ? 'rgba(56,189,248,0.22)' : 'rgba(244,114,182,0.2)';
        g.beginPath();
        g.arc(rnd() * sz, rnd() * sz, 2 + rnd() * 4, 0, TAU);
        g.fill();
      }
    } else if (style === 'nebula') {
      const gr = g.createLinearGradient(0, 0, sz, sz);
      gr.addColorStop(0, '#1e1136');
      gr.addColorStop(0.5, '#121833');
      gr.addColorStop(1, '#26143a');
      g.fillStyle = gr;
      g.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 90; i++) {
        g.fillStyle = `hsla(${220 + rnd() * 110}, 85%, ${65 + rnd() * 30}%, ${0.25 + rnd() * 0.55})`;
        g.beginPath();
        g.arc(rnd() * sz, rnd() * sz, 1 + rnd() * 2.8, 0, TAU);
        g.fill();
      }
    } else if (style === 'marble') {
      g.fillStyle = '#231c24';
      g.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 65; i++) {
        g.fillStyle = `rgba(${180 + Math.floor(rnd() * 60)}, ${150 + Math.floor(rnd() * 50)}, ${120 + Math.floor(rnd() * 40)}, 0.08)`;
        g.beginPath();
        g.arc(rnd() * sz, rnd() * sz, 14 + rnd() * 36, 0, TAU);
        g.fill();
      }
      g.strokeStyle = 'rgba(253, 224, 71, 0.14)';
      g.lineWidth = 2;
      for (let i = 0; i < 8; i++) {
        g.beginPath();
        g.moveTo(0, rnd() * sz);
        g.bezierCurveTo(sz * 0.33, rnd() * sz, sz * 0.66, rnd() * sz, sz, rnd() * sz);
        g.stroke();
      }
    } else {
      // 'painted' — signature warm golden-brown textured art wall with light paint splatters (matching @notelysounds!)
      g.fillStyle = '#6b573c';
      g.fillRect(0, 0, sz, sz);
      for (let i = 0; i < 220; i++) {
        const x = rnd() * sz;
        const y = rnd() * sz;
        const rad = 10 + rnd() * 34;
        const palette = [
          'rgba(145, 114, 74, 0.24)',
          'rgba(82, 66, 48, 0.26)',
          'rgba(182, 148, 102, 0.18)',
          'rgba(55, 58, 66, 0.22)',
        ];
        g.fillStyle = palette[i % palette.length];
        g.beginPath();
        g.arc(x, y, rad, 0, TAU);
        g.fill();
      }
      // Subtle white paint splatters & speckles
      for (let i = 0; i < 18; i++) {
        const sx = rnd() * sz;
        const sy = rnd() * sz;
        g.fillStyle = 'rgba(252, 246, 232, 0.78)';
        g.beginPath();
        g.arc(sx, sy, 2.2 + rnd() * 5.2, 0, TAU);
        g.fill();
        for (let k = 0; k < 3; k++) {
          g.beginPath();
          g.arc(sx + (rnd() - 0.5) * 18, sy + (rnd() - 0.5) * 18, 1 + rnd() * 2.2, 0, TAU);
          g.fill();
        }
      }
    }

    this._tileCache.set(style, c);
    return c;
  }

  _getTrailColor(u, trailStyle) {
    // u = 0 (oldest tail) -> 1 (nearest to square)
    if (trailStyle === 'gold') {
      const h = 28 + u * 32; // deep amber -> bright gold
      return { fill: `hsl(${h}, 92%, ${42 + u * 18}%)`, rim: `hsl(${h + 8}, 100%, 78%)` };
    }
    if (trailStyle === 'emerald') {
      const h = 150 + u * 45; // emerald -> cyan
      return { fill: `hsl(${h}, 86%, ${38 + u * 18}%)`, rim: `hsl(${h}, 100%, 76%)` };
    }
    // 'rainbow' — signature @notelysounds Cyan -> Royal Blue -> Violet -> Magenta -> Hot Pink!
    const h = 195 + u * 135; // 195 (cyan) -> 240 (blue) -> 285 (purple) -> 330 (hot pink)
    return {
      fill: `hsl(${h % 360}, 86%, ${46 + u * 10}%)`,
      rim: `hsl(${(h + 10) % 360}, 100%, 80%)`,
    };
  }

  renderAtTime(blueprint, t) {
    if (!this.canvas || !this.ctx || !blueprint || !blueprint.maze) return;
    const w = blueprint.canvasW || this.canvas.width || 1080;
    const h = blueprint.canvasH || this.canvas.height || 1920;
    if (this.canvas.width !== w || this.canvas.height !== h) {
      this.canvas.width = w;
      this.canvas.height = h;
    }

    const ctx = this.ctx;
    const { segments, pads, corridorRects, squareSize } = blueprint.maze;
    const half = squareSize * 0.5;
    this._syncCustomWall(blueprint.wallImageUrl || null);

    // Smooth camera: average square position over a 0.32s window around t so camera glides cinematically!
    const cur = samplePositionAt(segments, t);
    let camX = 0;
    let camY = 0;
    const camSamples = 7;
    for (let i = 0; i < camSamples; i++) {
      const st = t - 0.12 + (i / (camSamples - 1)) * 0.28;
      const sp = samplePositionAt(segments, clamp(st, 0, blueprint.duration || 24));
      camX += sp.x;
      camY += sp.y;
    }
    camX /= camSamples;
    camY /= camSamples;

    // 1. Draw tiled wall texture locked in world coordinates so the wall scrolls naturally with the maze!
    ctx.save();
    let pat = null;
    if (this._customWallImg) {
      if (!this._customWallPattern) {
        this._customWallPattern = ctx.createPattern(this._customWallImg, 'repeat');
      }
      pat = this._customWallPattern;
    } else {
      const tile = this._getProceduralTile(blueprint.wallStyle || 'painted');
      pat = ctx.createPattern(tile, 'repeat');
    }
    ctx.translate(w * 0.5 - camX, h * 0.5 - camY);
    ctx.fillStyle = pat || '#5a4932';
    ctx.fillRect(camX - w * 0.6, camY - h * 0.6, w * 1.2, h * 1.2);

    // Viewport culling bounds in world space
    const viewMinX = camX - w * 0.62;
    const viewMaxX = camX + w * 0.62;
    const viewMinY = camY - h * 0.62;
    const viewMaxY = camY + h * 0.62;

    const visibleRects = [];
    for (let i = 0; i < corridorRects.length; i++) {
      const r = corridorRects[i];
      if (r.x + r.w < viewMinX || r.x > viewMaxX || r.y + r.h < viewMinY || r.y > viewMaxY) continue;
      visibleRects.push(r);
    }

    // 2. Pass 1: Continuous warm glowing white border around the union of all carved corridors
    ctx.save();
    ctx.fillStyle = '#fff9eb';
    ctx.shadowColor = 'rgba(255, 232, 190, 0.85)';
    ctx.shadowBlur = 22;
    const borderPx = 3.5;
    for (let i = 0; i < visibleRects.length; i++) {
      const r = visibleRects[i];
      ctx.fillRect(r.x - borderPx, r.y - borderPx, r.w + borderPx * 2, r.h + borderPx * 2);
    }
    ctx.restore();

    // 3. Pass 2: Pitch-black carved corridor interior (eliminates all interior seams cleanly!)
    ctx.fillStyle = '#070709';
    for (let i = 0; i < visibleRects.length; i++) {
      const r = visibleRects[i];
      ctx.fillRect(r.x, r.y, r.w, r.h);
    }

    // 4. Draw triple-stripe neon bumper pads & impact sparks
    for (let i = 0; i < pads.length; i++) {
      const p = pads[i];
      if (p.x < viewMinX - 80 || p.x > viewMaxX + 80 || p.y < viewMinY - 80 || p.y > viewMaxY + 80) continue;
      const age = t - p.t;
      const isHit = age >= 0 && age < 0.35;
      const flash = isHit ? 1 - age / 0.35 : 0;

      ctx.save();
      ctx.strokeStyle = flash > 0.25 ? '#ffffff' : p.color;
      ctx.shadowColor = p.color;
      ctx.shadowBlur = isHit ? 26 : 10;
      ctx.lineCap = 'round';

      if (p.axis === 'y') {
        // Horizontal floor/ceiling triple-stripe neon pad
        const x0 = p.x - p.len * 0.5;
        const x1 = p.x + p.len * 0.5;
        const dir = p.side === 'bottom' ? -1 : 1;
        for (let line = 0; line < 3; line++) {
          ctx.lineWidth = line === 0 ? 4.5 : 2.5;
          ctx.globalAlpha = line === 0 ? 1 : 0.72 - line * 0.16;
          ctx.beginPath();
          ctx.moveTo(x0, p.y + dir * line * 6);
          ctx.lineTo(x1, p.y + dir * line * 6);
          ctx.stroke();
        }
      } else {
        // Vertical left/right wall triple-stripe neon pad
        const y0 = p.y - p.len * 0.5;
        const y1 = p.y + p.len * 0.5;
        const dir = p.side === 'right' ? -1 : 1;
        for (let line = 0; line < 3; line++) {
          ctx.lineWidth = line === 0 ? 4.5 : 2.5;
          ctx.globalAlpha = line === 0 ? 1 : 0.72 - line * 0.16;
          ctx.beginPath();
          ctx.moveTo(p.x + dir * line * 6, y0);
          ctx.lineTo(p.x + dir * line * 6, y1);
          ctx.stroke();
        }
      }

      // Impact sparks bursting away from pad on hit
      if (isHit) {
        ctx.globalAlpha = flash;
        ctx.fillStyle = '#ffffff';
        for (let sp = 0; sp < 6; sp++) {
          const ang = (sp / 6) * TAU + i * 1.3;
          const dist = (1 - flash) * 58;
          ctx.beginPath();
          ctx.arc(p.x + Math.cos(ang) * dist, p.y + Math.sin(ang) * dist, 3.2 * flash + 1, 0, TAU);
          ctx.fill();
        }
      }
      ctx.restore();
    }

    // 5. Signature Stacked Rounded-Square Rainbow Afterimage Trail!
    const trailDur = 1.45;
    const trailCount = 72;
    for (let k = 0; k < trailCount; k++) {
      const u = k / (trailCount - 1); // 0 = tail end, 1 = right behind square
      const st = t - trailDur * (1 - u);
      if (st < 0) continue;
      const pt = samplePositionAt(segments, st);
      const col = this._getTrailColor(u, blueprint.trailStyle || 'rainbow');
      const alpha = 0.25 + u * 0.75;

      ctx.save();
      ctx.globalAlpha = alpha;
      drawRoundedRect(ctx, pt.x - half, pt.y - half, squareSize, squareSize, 10);
      ctx.fillStyle = col.fill;
      ctx.fill();
      ctx.strokeStyle = col.rim;
      ctx.lineWidth = 2.4;
      ctx.stroke();
      ctx.restore();
    }

    // 6. Character Head (Christmas Cat with Santa Hat / Cute Cat / Snowman / Classic Blue Square)
    let bouncePop = 0;
    for (let i = 0; i < pads.length; i++) {
      const age = t - pads[i].t;
      if (age >= 0 && age < 0.14) {
        bouncePop = Math.max(bouncePop, 1 - age / 0.14);
      }
    }
    const sx = 1 + bouncePop * 0.14;
    const sy = 1 - bouncePop * 0.1;
    const charStyle = blueprint.characterStyle || 'christmas_cat';

    ctx.save();
    ctx.translate(cur.x, cur.y);
    ctx.scale(sx, sy);

    const lookX = Math.sign(cur.vx || 1) * 3.6;
    const lookY = Math.sign(cur.vy || 1) * 2.8;

    if (charStyle === 'christmas_cat' || charStyle === 'cat') {
      const isXmas = charStyle === 'christmas_cat';
      // Pointy cat ears behind head
      const drawEar = (sign) => {
        ctx.save();
        ctx.beginPath();
        ctx.moveTo(sign * (half * 0.78), -half * 0.52);
        ctx.lineTo(sign * (half * 0.94), -half * 1.24);
        ctx.lineTo(sign * (half * 0.2), -half * 0.88);
        ctx.closePath();
        ctx.fillStyle = '#fb923c';
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 3;
        ctx.stroke();

        // Pink inner ear
        ctx.beginPath();
        ctx.moveTo(sign * (half * 0.72), -half * 0.65);
        ctx.lineTo(sign * (half * 0.83), -half * 1.06);
        ctx.lineTo(sign * (half * 0.34), -half * 0.84);
        ctx.closePath();
        ctx.fillStyle = '#fda4af';
        ctx.fill();
        ctx.restore();
      };
      drawEar(-1);
      drawEar(1);

      // Cute rounded ginger-cream cat head
      ctx.shadowColor = isXmas ? 'rgba(239, 68, 68, 0.75)' : 'rgba(251, 146, 60, 0.8)';
      ctx.shadowBlur = 18;
      const catGrad = ctx.createLinearGradient(0, -half, 0, half);
      catGrad.addColorStop(0, '#fdba74');
      catGrad.addColorStop(1, '#f97316');
      drawRoundedRect(ctx, -half, -half, squareSize, squareSize, 18);
      ctx.fillStyle = catGrad;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Subtle tabby forehead stripes
      ctx.fillStyle = 'rgba(194, 65, 12, 0.45)';
      ctx.fillRect(-10, -half + 4, 4, 11);
      ctx.fillRect(-2, -half + 3, 4, 14);
      ctx.fillRect(6, -half + 4, 4, 11);

      // Big expressive directional cat eyes
      const eyeOffX = 14;
      const eyeY = -3;
      const eyeR = 11;
      [-eyeOffX, eyeOffX].forEach((ex) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, eyeY, eyeR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(ex + lookX, eyeY + lookY, 5.4, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookX - 2, eyeY + lookY - 2, 2.0, 0, TAU);
        ctx.fill();
      });

      // Rosy blush cheeks
      ctx.fillStyle = 'rgba(251, 113, 133, 0.45)';
      ctx.beginPath(); ctx.ellipse(-22, 10, 6.5, 4, 0, 0, TAU); ctx.fill();
      ctx.beginPath(); ctx.ellipse(22, 10, 6.5, 4, 0, 0, TAU); ctx.fill();

      // Tiny pink triangle nose
      ctx.fillStyle = '#fb7185';
      ctx.beginPath();
      ctx.moveTo(-4.5, 7);
      ctx.lineTo(4.5, 7);
      ctx.lineTo(0, 12.5);
      ctx.closePath();
      ctx.fill();

      // Cute cat mouth — opens into a singing "o" meow mouth on every bounce!
      ctx.strokeStyle = '#431407';
      ctx.lineWidth = 2.4;
      ctx.lineCap = 'round';
      if (bouncePop > 0.25) {
        ctx.fillStyle = '#e11d48';
        ctx.beginPath();
        ctx.ellipse(0, 18.5, 5.5, 4.2 + bouncePop * 3.5, 0, 0, TAU);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.beginPath();
        ctx.arc(-4.5, 16, 4.5, 0, Math.PI * 0.85);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(4.5, 16, 4.5, Math.PI * 0.15, Math.PI);
        ctx.stroke();
      }

      // Crisp whiskers on both cheeks
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2;
      [-1, 1].forEach((side) => {
        ctx.beginPath();
        ctx.moveTo(side * 24, 6); ctx.lineTo(side * 42, 2);
        ctx.moveTo(side * 24, 12); ctx.lineTo(side * 43, 12);
        ctx.moveTo(side * 24, 18); ctx.lineTo(side * 41, 22);
        ctx.stroke();
      });

      // Festive Red & White Santa Christmas Hat!
      if (isXmas) {
        const bobY = -bouncePop * 6;
        ctx.save();
        ctx.translate(0, -half + 2 + bobY);
        ctx.rotate(-0.14 + Math.sin(t * 6) * 0.04);

        // Red curved Santa cone
        ctx.beginPath();
        ctx.moveTo(-half * 0.88, 2);
        ctx.quadraticCurveTo(-4, -46, 26, -34);
        ctx.quadraticCurveTo(36, -24, 34, -14);
        ctx.quadraticCurveTo(18, -22, half * 0.84, 2);
        ctx.closePath();
        const hatGrad = ctx.createLinearGradient(-20, -40, 20, 4);
        hatGrad.addColorStop(0, '#ef4444');
        hatGrad.addColorStop(1, '#b91c1c');
        ctx.fillStyle = hatGrad;
        ctx.fill();
        ctx.strokeStyle = '#ffffff';
        ctx.lineWidth = 2.4;
        ctx.stroke();

        // Fluffy white fur brim
        ctx.fillStyle = '#ffffff';
        ctx.shadowColor = 'rgba(255,255,255,0.6)';
        ctx.shadowBlur = 8;
        drawRoundedRect(ctx, -half * 0.96, -8, squareSize * 0.96, 15, 8);
        ctx.fill();

        // Bouncy white pom-pom at hat tip
        ctx.beginPath();
        ctx.arc(35, -14 - bouncePop * 5, 9.5, 0, TAU);
        ctx.fill();
        ctx.restore();
      }
    } else if (charStyle === 'snowman') {
      ctx.shadowColor = 'rgba(186, 230, 253, 0.85)';
      ctx.shadowBlur = 18;
      drawRoundedRect(ctx, -half, -half, squareSize, squareSize, 20);
      ctx.fillStyle = '#f8fafc';
      ctx.fill();
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.shadowBlur = 0;

      // Coal eyes + orange carrot nose + red scarf brim
      [-13, 13].forEach((ex) => {
        ctx.fillStyle = '#0f172a';
        ctx.beginPath();
        ctx.arc(ex + lookX * 0.6, -5 + lookY * 0.5, 5.5, 0, TAU);
        ctx.fill();
      });
      ctx.fillStyle = '#f97316';
      ctx.beginPath();
      ctx.moveTo(0, 1); ctx.lineTo(18, 6); ctx.lineTo(0, 10); ctx.closePath(); ctx.fill();
      ctx.fillStyle = '#dc2626';
      drawRoundedRect(ctx, -half + 2, half - 12, squareSize - 4, 10, 4);
      ctx.fill();
    } else {
      // Classic Blue Square
      ctx.shadowColor = 'rgba(56, 189, 248, 0.85)';
      ctx.shadowBlur = 18;
      const bodyGrad = ctx.createLinearGradient(0, -half, 0, half);
      bodyGrad.addColorStop(0, '#38bdf8');
      bodyGrad.addColorStop(1, '#1d74f5');
      drawRoundedRect(ctx, -half, -half, squareSize, squareSize, 12);
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 3.2;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const eyeOffX = 13;
      const eyeY = -3;
      const eyeR = 11.5;
      [-eyeOffX, eyeOffX].forEach((ex) => {
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex, eyeY, eyeR, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#090d16';
        ctx.beginPath();
        ctx.arc(ex + lookX, eyeY + lookY, 5.2, 0, TAU);
        ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.beginPath();
        ctx.arc(ex + lookX - 1.8, eyeY + lookY - 1.8, 1.8, 0, TAU);
        ctx.fill();
      });
    }
    ctx.restore();

    ctx.restore();

    // 7. Gentle festive falling snowflakes overlay in Christmas modes
    if (charStyle === 'christmas_cat' || charStyle === 'snowman') {
      ctx.save();
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      for (let i = 0; i < 36; i++) {
        const sx2 = ((i * 197.3 + Math.sin(t * 0.9 + i) * 35) % w + w) % w;
        const sy2 = ((i * 113.7 + t * (55 + (i % 5) * 18)) % h + h) % h;
        const r2 = 2 + (i % 3) * 1.3;
        ctx.beginPath();
        ctx.arc(sx2, sy2, r2, 0, TAU);
        ctx.fill();
      }
      ctx.restore();
    }
  }
}

/**
 * 5 Viral Interactive TikTok Live Arcade Modes (Ideas #11–#15):
 *  11. flag_battle        — Comment Your Country -> Live Flag Territory Battle
 *  12. star_constellation — Type Your Name -> Fourier Star Constellation
 *  13. rings_boss         — Chat Controls 1 Ball Escaping 100 Rings (LEFT/RIGHT/BOOST)
 *  14. excel_battle       — Shared Multiplayer Excel Pixel Art Canvas
 *  15. math_dj            — Live Math DJ (Chat mutates y = y1 + y2 + kick in real time)
 */

export const LIVE_ARCADE_MODES = [
  { id: 'flag_battle', label: '🏳️ 11. Flag Battle Live' },
  { id: 'star_constellation', label: '✨ 12. Fourier Star Constellation' },
  { id: 'rings_boss', label: '⭕ 13. 100 Rings Boss Live' },
  { id: 'excel_battle', label: '📊 14. Shared Excel Battle Live' },
  { id: 'math_dj', label: '🎛️ 15. Live Math DJ (y = y₁+y₂)' },
  { id: 'gravity_planets', label: '🪐 16. Orbital Gravity Simulator' },
  { id: 'live_jigsaw', label: '🧩 17. Live Jigsaw Photo Race' },
  { id: 'dna_helix', label: '🧬 18. Genetic DNA Synth Mutation' },
  { id: 'tug_of_war', label: '🪢 19. Country Tug-of-War Rope' },
  { id: 'domino_chain', label: '🁢 20. Mega Domino Topple Chain' },
];

const FLAG_TEAMS = [
  { keys: ['mar', 'morocco', 'maroc', 'المغرب', '🇲🇦'], name: 'MAR', color: '#c1272d' },
  { keys: ['fra', 'france', 'فرنسا', '🇫🇷'], name: 'FRA', color: '#1d4ed8' },
  { keys: ['dza', 'algeria', 'algerie', 'الجزائر', '🇩🇿'], name: 'DZA', color: '#15803d' },
  { keys: ['bra', 'brazil', 'bresil', 'البرازيل', '🇧🇷'], name: 'BRA', color: '#eab308' },
  { keys: ['arg', 'argentina', '🇦🇷'], name: 'ARG', color: '#38bdf8' },
  { keys: ['usa', 'us', 'america', '🇺🇸'], name: 'USA', color: '#9333ea' },
];

export class LiveArcadeEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.W = 1080;
    this.H = 1920;
    this.gameMode = 'flag_battle';
    this.isRunning = false;
    this.autoDemo = false;
    this.rafId = 0;
    this.lastMs = 0;
    this.t = 0;
    this.demoAccum = 0;
    this.audioCtx = null;

    this.resetState();
  }

  resetState() {
    // 11. Flag Battle state
    this.gridN = 20;
    this.flagBoard = new Uint8Array(this.gridN * this.gridN);
    for (let i = 0; i < this.flagBoard.length; i++) {
      this.flagBoard[i] = i % 4;
    }
    this.fighters = [0, 1, 2, 3].map((id) => ({
      teamId: id,
      x: 200 + (id % 2) * 680,
      y: 420 + Math.floor(id / 2) * 680,
      vx: (id % 2 === 0 ? 1 : -1) * 240,
      vy: (id < 2 ? 1 : -1) * 210,
      r: 36,
      user: FLAG_TEAMS[id].name,
    }));

    // 12. Fourier Star Constellation state
    this.stars = [];

    // 13. 100 Rings Boss state
    this.ringsRemaining = 100;
    this.ball = { x: 540, y: 960, vx: 260, vy: -310 };
    this.ringAngle = 0;

    // 14. Shared Excel Battle state
    this.exCols = 24;
    this.exRows = 28;
    this.exCells = new Array(this.exCols * this.exRows).fill(null);
    this.exLeaders = new Map();
    this.exLastCell = { c: 12, r: 14, color: '#107c41', user: '@viewer' };

    // 15. Live Math DJ state
    this.djFreq1 = 2;
    this.djFreq2 = 5;
    this.djAmp2 = 0.7;
    this.djSpeed = 1.0;
    this.djDropT = 0;
    this.djLastCmd = 'y = sin(2x) + 0.7·sin(5x)';

    // 16. Orbital Gravity Simulator state
    this.planets = [
      { name: 'VENUS', r: 170, ang: 0.4, speed: 1.4, size: 18, color: '#fbbf24' },
      { name: 'TERRA', r: 255, ang: 2.1, speed: 1.0, size: 22, color: '#38bdf8' },
      { name: 'MARS', r: 340, ang: 4.3, speed: 0.72, size: 17, color: '#f87171' },
    ];
    this.blackHoleT = 0;

    // 17. Live Jigsaw Race state
    this.jigsawTotal = 64;
    this.jigsawGrid = new Array(this.jigsawTotal).fill(false);
    this.jigsawPlaced = 0;
    this.jigsawLastUser = '@viewer';

    // 18. Genetic DNA Synth state
    this.dnaRungs = Array.from({ length: 16 }, (_, i) => ({
      pair: i % 2 === 0 ? 'A-T' : 'G-C',
      hue: i % 2 === 0 ? 195 : 320,
      user: '',
    }));

    // 19. Country Tug-of-War Rope state
    this.ropePos = 0; // -1..1
    this.ropeVel = 0;
    this.tugLeftScore = 0;
    this.tugRightScore = 0;
    this.tugLastUser = '@viewer';

    // 20. Mega Domino Topple Chain state
    this.dominoes = Array.from({ length: 42 }, (_, i) => ({
      idx: i,
      fallen: false,
      angle: 0,
      hue: (i * 11) % 360,
    }));
    this.dominoFalling = false;
    this.dominoFallIdx = 0;
  }

  setGameMode(modeId) {
    this.gameMode = modeId;
    this.resetState();
    this.render();
  }

  playBlip(freq = 440, dur = 0.14) {
    try {
      if (!this.audioCtx) this.audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (this.audioCtx.state === 'suspended') this.audioCtx.resume();
      const now = this.audioCtx.currentTime;
      const osc = this.audioCtx.createOscillator();
      const g = this.audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);
      g.gain.setValueAtTime(0.14, now);
      g.gain.exponentialRampToValueAtTime(0.001, now + dur);
      osc.connect(g);
      g.connect(this.audioCtx.destination);
      osc.start(now);
      osc.stop(now + dur + 0.02);
    } catch {}
  }

  handleChat(user, text) {
    const clean = (text || '').trim();
    const low = clean.toLowerCase();
    if (!clean) return;

    if (this.gameMode === 'flag_battle') {
      let teamId = Math.floor(Math.random() * FLAG_TEAMS.length);
      FLAG_TEAMS.forEach((tm, idx) => {
        if (tm.keys.some((k) => low.includes(k))) teamId = idx;
      });
      this.fighters.push({
        teamId,
        x: 160 + Math.random() * 760,
        y: 360 + Math.random() * 900,
        vx: (Math.random() - 0.5) * 520,
        vy: (Math.random() - 0.5) * 520,
        r: 30,
        user: user || '@viewer',
      });
      if (this.fighters.length > 22) this.fighters.shift();
      this.playBlip(330 + teamId * 65);
    } else if (this.gameMode === 'star_constellation') {
      this.stars.push({
        x: 140 + Math.random() * 800,
        y: 260 + Math.random() * 1240,
        name: clean.slice(0, 14).toUpperCase(),
        user: user || '@viewer',
        hue: (clean.charCodeAt(0) * 37) % 360,
        r: 22 + (clean.length % 18),
        life: 60,
      });
      if (this.stars.length > 24) this.stars.shift();
      this.playBlip(392 + (clean.length % 7) * 55, 0.25);
    } else if (this.gameMode === 'rings_boss') {
      if (low.includes('left')) this.ball.vx -= 280;
      else if (low.includes('right')) this.ball.vx += 280;
      else if (low.includes('boost') || low.includes('drop')) {
        this.ball.vx *= 1.35;
        this.ball.vy *= 1.35;
        this.ringsRemaining = Math.max(0, this.ringsRemaining - 3);
      } else {
        this.ball.vy -= 260;
      }
      this.playBlip(523.25);
    } else if (this.gameMode === 'excel_battle') {
      const hue = (clean.charCodeAt(0) * 47 + clean.length * 29) % 360;
      const color = `hsl(${hue}, 82%, 52%)`;
      const cx = Math.floor(Math.random() * this.exCols);
      const cy = Math.floor(Math.random() * this.exRows);
      for (let dy = -1; dy <= 1; dy++) {
        for (let dx = -1; dx <= 1; dx++) {
          const nx = cx + dx;
          const ny = cy + dy;
          if (nx >= 0 && nx < this.exCols && ny >= 0 && ny < this.exRows) {
            this.exCells[ny * this.exCols + nx] = color;
          }
        }
      }
      this.exLastCell = { c: cx, r: cy, color, user: user || '@viewer' };
      this.exLeaders.set(user || '@viewer', (this.exLeaders.get(user || '@viewer') || 0) + 9);
      this.playBlip(330 + (hue / 360) * 440);
    } else if (this.gameMode === 'math_dj') {
      if (low.includes('bass')) this.djFreq1 = 1 + (this.djFreq1 % 5);
      else if (low.includes('melody')) this.djFreq2 = 3 + ((this.djFreq2 + 2) % 9);
      else if (low.includes('fast')) this.djSpeed = Math.min(3.0, this.djSpeed + 0.4);
      else if (low.includes('slow')) this.djSpeed = Math.max(0.4, this.djSpeed - 0.3);
      else if (low.includes('drop')) this.djDropT = 3.0;
      else this.djAmp2 = 0.4 + ((clean.length % 6) * 0.14);
      this.djLastCmd = `y = sin(${this.djFreq1}x) + ${this.djAmp2.toFixed(1)}·sin(${this.djFreq2}x)  [${user}]`;
      this.playBlip(261.6 * Math.pow(2, (this.djFreq2 % 12) / 12), 0.22);
    } else if (this.gameMode === 'gravity_planets') {
      const idx = this.planets.length;
      this.planets.push({
        name: clean.slice(0, 8).toUpperCase(),
        r: 130 + ((idx * 55) % 290),
        ang: Math.random() * Math.PI * 2,
        speed: 0.55 + (idx % 5) * 0.28,
        size: 14 + (clean.length % 12),
        color: `hsl(${(clean.charCodeAt(0) * 43) % 360}, 85%, 64%)`,
      });
      if (this.planets.length > 18) this.planets.shift();
      this.playBlip(220 + (this.planets.length % 8) * 65, 0.2);
    } else if (this.gameMode === 'live_jigsaw') {
      const remaining = [];
      for (let i = 0; i < this.jigsawTotal; i++) if (!this.jigsawGrid[i]) remaining.push(i);
      const count = Math.min(remaining.length, 3);
      for (let k = 0; k < count; k++) {
        const pick = remaining[Math.floor(Math.random() * remaining.length)];
        this.jigsawGrid[pick] = true;
      }
      this.jigsawPlaced = this.jigsawGrid.filter(Boolean).length;
      if (this.jigsawPlaced >= this.jigsawTotal) {
        this.jigsawGrid.fill(false);
        this.jigsawPlaced = 0;
      }
      this.jigsawLastUser = user || '@viewer';
      this.playBlip(349.23 + this.jigsawPlaced * 7, 0.16);
    } else if (this.gameMode === 'dna_helix') {
      const idx = Math.floor(Math.random() * this.dnaRungs.length);
      const pairs = ['A-T', 'T-A', 'G-C', 'C-G'];
      this.dnaRungs[idx] = {
        pair: pairs[clean.length % pairs.length],
        hue: (clean.charCodeAt(0) * 53) % 360,
        user: (user || '@viewer').slice(0, 12),
      };
      this.playBlip(293.66 + (idx % 8) * 48, 0.18);
    } else if (this.gameMode === 'tug_of_war') {
      const goLeft = low.includes('mar') || low.includes('left') || low.includes('1') || clean.length % 2 === 0;
      if (goLeft) {
        this.ropeVel -= 0.28;
        this.tugLeftScore++;
      } else {
        this.ropeVel += 0.28;
        this.tugRightScore++;
      }
      this.tugLastUser = `${user || '@viewer'} → ${goLeft ? 'TEAM LEFT' : 'TEAM RIGHT'}`;
      this.playBlip(goLeft ? 392 : 523.25, 0.16);
    } else if (this.gameMode === 'domino_chain') {
      if (low.includes('topple') || low.includes('drop') || low.includes('go')) {
        this.dominoFalling = true;
      } else {
        this.dominoes.push({
          idx: this.dominoes.length,
          fallen: false,
          angle: 0,
          hue: (clean.charCodeAt(0) * 39) % 360,
        });
        if (this.dominoes.length > 64) this.dominoes.shift();
      }
      this.playBlip(440 + (this.dominoes.length % 10) * 32, 0.12);
    }
  }

  triggerGift(user = '@legend') {
    if (this.gameMode === 'rings_boss') {
      this.ringsRemaining = Math.max(0, this.ringsRemaining - 5);
    } else if (this.gameMode === 'math_dj') {
      this.djDropT = 4.5;
    } else if (this.gameMode === 'gravity_planets') {
      this.blackHoleT = 3.5;
    } else if (this.gameMode === 'domino_chain') {
      this.dominoFalling = true;
    } else if (this.gameMode === 'tug_of_war') {
      this.ropeVel -= 0.75;
    } else {
      this.handleChat(user, 'MOROCCO DROP');
    }
    this.playBlip(784, 0.3);
  }

  start() {
    if (this.isRunning) return;
    this.isRunning = true;
    this.lastMs = performance.now();
    const step = (now) => {
      if (!this.isRunning) return;
      const dt = Math.min(0.05, Math.max(0.001, (now - this.lastMs) / 1000));
      this.lastMs = now;
      this.update(dt);
      this.render();
      this.rafId = requestAnimationFrame(step);
    };
    this.rafId = requestAnimationFrame(step);
  }

  stop() {
    this.isRunning = false;
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend().catch(() => {});
    }
  }

  update(dt) {
    this.t += dt;
    if (this.autoDemo) {
      this.demoAccum += dt;
      if (this.demoAccum > 1.6) {
        this.demoAccum = 0;
        const demos = ['MOROCCO 🇲🇦', 'FRANCE 🇫🇷', 'SARAH', 'BOOST', 'BASS', 'DROP', 'BRAZIL 🇧🇷', 'MELODY'];
        this.handleChat(`@user_${Math.floor(Math.random() * 99)}`, demos[Math.floor(Math.random() * demos.length)]);
      }
    }

    if (this.gameMode === 'flag_battle') {
      const ox = 80, oy = 320, size = 920;
      const cell = size / this.gridN;
      for (const f of this.fighters) {
        f.x += f.vx * dt;
        f.y += f.vy * dt;
        if (f.x < ox + f.r) { f.x = ox + f.r; f.vx = Math.abs(f.vx); }
        if (f.x > ox + size - f.r) { f.x = ox + size - f.r; f.vx = -Math.abs(f.vx); }
        if (f.y < oy + f.r) { f.y = oy + f.r; f.vy = Math.abs(f.vy); }
        if (f.y > oy + size - f.r) { f.y = oy + size - f.r; f.vy = -Math.abs(f.vy); }
        const gx = Math.floor((f.x - ox) / cell);
        const gy = Math.floor((f.y - oy) / cell);
        if (gx >= 0 && gx < this.gridN && gy >= 0 && gy < this.gridN) {
          this.flagBoard[gy * this.gridN + gx] = f.teamId;
        }
      }
    } else if (this.gameMode === 'star_constellation') {
      for (const s of this.stars) s.life -= dt;
      this.stars = this.stars.filter((s) => s.life > 0);
    } else if (this.gameMode === 'rings_boss') {
      this.ringAngle += dt * 1.4;
      this.ball.vy += 420 * dt;
      this.ball.x += this.ball.vx * dt;
      this.ball.y += this.ball.vy * dt;
      const cx = this.W * 0.5;
      const cy = this.H * 0.52;
      const d = Math.hypot(this.ball.x - cx, this.ball.y - cy);
      const maxR = 260;
      if (d > maxR) {
        const nx = (this.ball.x - cx) / d;
        const ny = (this.ball.y - cy) / d;
        const ang = Math.atan2(ny, nx);
        const diff = Math.abs(((ang - this.ringAngle + Math.PI * 3) % (Math.PI * 2)) - Math.PI);
        if (diff < 0.35 && this.ringsRemaining > 0) {
          this.ringsRemaining--;
          this.playBlip(659, 0.16);
        }
        const dot = this.ball.vx * nx + this.ball.vy * ny;
        this.ball.vx -= 2 * dot * nx;
        this.ball.vy -= 2 * dot * ny;
        this.ball.x = cx + nx * maxR;
        this.ball.y = cy + ny * maxR;
      }
    } else if (this.gameMode === 'math_dj') {
      if (this.djDropT > 0) this.djDropT = Math.max(0, this.djDropT - dt);
    } else if (this.gameMode === 'gravity_planets') {
      if (this.blackHoleT > 0) this.blackHoleT = Math.max(0, this.blackHoleT - dt);
      for (const p of this.planets) {
        p.ang += p.speed * dt * (this.blackHoleT > 0 ? 2.4 : 1);
        if (this.blackHoleT > 0) p.r = Math.max(60, p.r - 40 * dt);
      }
    } else if (this.gameMode === 'tug_of_war') {
      this.ropePos += this.ropeVel * dt;
      this.ropeVel *= Math.pow(0.25, dt);
      if (Math.abs(this.ropePos) >= 1) {
        if (this.ropePos <= -1) this.tugLeftScore += 10;
        else this.tugRightScore += 10;
        this.ropePos = 0;
        this.ropeVel = 0;
        this.playBlip(880, 0.25);
      }
    } else if (this.gameMode === 'domino_chain') {
      if (this.dominoFalling && this.dominoFallIdx < this.dominoes.length) {
        const d = this.dominoes[this.dominoFallIdx];
        if (!d.fallen) {
          d.fallen = true;
          this.playBlip(260 + this.dominoFallIdx * 18, 0.08);
        }
        this.dominoFallIdx++;
        if (this.dominoFallIdx >= this.dominoes.length) {
          this.dominoFalling = false;
        }
      }
      for (const d of this.dominoes) {
        if (d.fallen && d.angle < 1.28) d.angle = Math.min(1.28, d.angle + dt * 5.2);
      }
    }
  }

  render() {
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }

    ctx.fillStyle = '#070b14';
    ctx.fillRect(0, 0, W, H);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f8fafc';
    ctx.font = '900 44px system-ui, sans-serif';

    if (this.gameMode === 'flag_battle') {
      ctx.fillText('🏳️ COMMENT YOUR COUNTRY TO BATTLE!', W * 0.5, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText('MAR · FRA · DZA · BRA · ARG · USA   |   🎁 Gift = Meteor', W * 0.5, 165);

      const ox = 80, oy = 320, size = 920;
      const cell = size / this.gridN;
      for (let y = 0; y < this.gridN; y++) {
        for (let x = 0; x < this.gridN; x++) {
          const tm = FLAG_TEAMS[this.flagBoard[y * this.gridN + x] % FLAG_TEAMS.length];
          ctx.fillStyle = tm.color;
          ctx.fillRect(ox + x * cell, oy + y * cell, cell - 1, cell - 1);
        }
      }
      for (const f of this.fighters) {
        const tm = FLAG_TEAMS[f.teamId % FLAG_TEAMS.length];
        ctx.fillStyle = '#ffffff';
        ctx.beginPath(); ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2); ctx.fill();
        ctx.strokeStyle = tm.color; ctx.lineWidth = 5; ctx.stroke();
        ctx.fillStyle = '#111'; ctx.font = '800 18px system-ui'; ctx.fillText(tm.name, f.x, f.y + 6);
      }
    } else if (this.gameMode === 'star_constellation') {
      ctx.fillText('✨ TYPE YOUR NAME → BECOME A STAR', W * 0.5, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText('Fourier Epicycle Star Sky · Every name stays 60s', W * 0.5, 165);

      for (const s of this.stars) {
        const ox = s.x + Math.cos(this.t * 2.5 + s.hue) * s.r;
        const oy = s.y + Math.sin(this.t * 2.5 + s.hue) * s.r;
        ctx.strokeStyle = `hsla(${s.hue}, 90%, 65%, 0.45)`;
        ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(s.x, s.y, s.r, 0, Math.PI * 2); ctx.stroke();
        ctx.fillStyle = `hsl(${s.hue}, 95%, 70%)`;
        ctx.beginPath(); ctx.arc(ox, oy, 7, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff';
        ctx.font = '800 26px system-ui';
        ctx.fillText(s.name, s.x, s.y - s.r - 12);
      }
    } else if (this.gameMode === 'rings_boss') {
      ctx.fillText(`⭕ ESCAPE ${this.ringsRemaining} RINGS LIVE!`, W * 0.5, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 26px system-ui, sans-serif';
      ctx.fillText('Type LEFT / RIGHT / BOOST  ·  🎁 Gift = -5 Rings', W * 0.5, 165);

      const cx = W * 0.5, cy = H * 0.52;
      for (let i = 0; i < Math.min(12, this.ringsRemaining); i++) {
        const r = 260 + i * 24;
        ctx.strokeStyle = `hsl(${(i * 28 + this.t * 40) % 360}, 90%, 60%)`;
        ctx.lineWidth = 8;
        ctx.beginPath();
        ctx.arc(cx, cy, r, this.ringAngle + i * 0.12 + 0.32, this.ringAngle + i * 0.12 + Math.PI * 2 - 0.32);
        ctx.stroke();
      }
      ctx.fillStyle = '#38bdf8';
      ctx.beginPath(); ctx.arc(this.ball.x, this.ball.y, 18, 0, Math.PI * 2); ctx.fill();
    } else if (this.gameMode === 'excel_battle') {
      ctx.fillStyle = '#107c41';
      ctx.fillRect(0, 0, W, 175);
      ctx.fillStyle = '#ffffff';
      ctx.fillText('📊 LIVE SHARED EXCEL PIXEL BATTLE', W * 0.5, 86);
      ctx.font = '600 24px "Consolas", monospace';
      ctx.fillText(`Last: ${this.exLastCell.user} painted R${this.exLastCell.r + 1}C${this.exLastCell.c + 1}`, W * 0.5, 140);

      const cell = 38;
      const ox = (W - this.exCols * cell) * 0.5;
      const oy = 220;
      ctx.fillStyle = '#ffffff';
      ctx.fillRect(ox, oy, this.exCols * cell, this.exRows * cell);
      for (let r = 0; r < this.exRows; r++) {
        for (let c = 0; c < this.exCols; c++) {
          const col = this.exCells[r * this.exCols + c];
          if (col) {
            ctx.fillStyle = col;
            ctx.fillRect(ox + c * cell, oy + r * cell, cell, cell);
          }
          ctx.strokeStyle = '#d1d5db';
          ctx.lineWidth = 1;
          ctx.strokeRect(ox + c * cell, oy + r * cell, cell, cell);
        }
      }
    } else if (this.gameMode === 'math_dj') {
      ctx.fillStyle = this.djDropT > 0 ? '#000000' : '#eaeaea';
      ctx.fillRect(0, 0, W, H);
      const ink = this.djDropT > 0 ? '#ffffff' : '#111111';
      ctx.fillStyle = ink;
      ctx.fillText('🎛️ LIVE MATH DJ — CHAT CONTROLS THE EQUATION', W * 0.5, 110);
      ctx.font = '700 26px system-ui';
      ctx.fillStyle = '#dc2626';
      ctx.fillText('Type: BASS · MELODY · FAST · SLOW · DROP', W * 0.5, 165);

      const cy = H * 0.5;
      ctx.strokeStyle = ink;
      ctx.lineWidth = 4;
      ctx.beginPath();
      for (let i = 0; i <= 360; i++) {
        const u = i / 360;
        const x = 70 + u * (W - 140);
        const ph = u * Math.PI * 4 - this.t * 4 * this.djSpeed;
        const y = cy - (Math.sin(ph * this.djFreq1) * 140 + this.djAmp2 * Math.sin(ph * this.djFreq2) * 120);
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.stroke();

      ctx.fillStyle = ink;
      ctx.font = 'italic 700 32px Georgia, serif';
      ctx.fillText(this.djLastCmd, W * 0.5, H * 0.78);
    } else if (this.gameMode === 'gravity_planets') {
      ctx.fillText('🪐 ORBITAL GRAVITY SIMULATOR', W * 0.5, 110);
      ctx.fillStyle = '#94a3b8';
      ctx.font = '700 26px system-ui';
      ctx.fillText('Type any planet name to launch · 🎁 Gift = Black Hole!', W * 0.5, 165);
      const cx = W * 0.5, cy = H * 0.5;
      ctx.fillStyle = this.blackHoleT > 0 ? '#000000' : '#facc15';
      ctx.beginPath(); ctx.arc(cx, cy, this.blackHoleT > 0 ? 64 : 52, 0, Math.PI * 2); ctx.fill();
      if (this.blackHoleT > 0) {
        ctx.strokeStyle = '#a855f7'; ctx.lineWidth = 6; ctx.stroke();
      }
      for (const p of this.planets) {
        ctx.strokeStyle = 'rgba(148,163,184,0.22)'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(cx, cy, p.r, 0, Math.PI * 2); ctx.stroke();
        const px = cx + Math.cos(p.ang) * p.r;
        const py = cy + Math.sin(p.ang) * p.r;
        ctx.fillStyle = p.color;
        ctx.beginPath(); ctx.arc(px, py, p.size, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 20px system-ui';
        ctx.fillText(p.name, px, py - p.size - 8);
      }
    } else if (this.gameMode === 'live_jigsaw') {
      ctx.fillText(`🧩 LIVE JIGSAW PHOTO RACE (${this.jigsawPlaced}/${this.jigsawTotal})`, W * 0.5, 110);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 26px system-ui';
      ctx.fillText(`Type anything to place 3 tiles · Last: ${this.jigsawLastUser}`, W * 0.5, 165);
      const sz = 800, ox = (W - sz) / 2, oy = 320, cell = sz / 8;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const i = r * 8 + c;
          const locked = this.jigsawGrid[i];
          ctx.fillStyle = locked ? `hsl(${(c * 24 + r * 32) % 360}, 78%, 55%)` : '#111827';
          ctx.fillRect(ox + c * cell + 3, oy + r * cell + 3, cell - 6, cell - 6);
          ctx.strokeStyle = locked ? '#ffffff' : '#334155';
          ctx.lineWidth = 2;
          ctx.strokeRect(ox + c * cell + 3, oy + r * cell + 3, cell - 6, cell - 6);
        }
      }
    } else if (this.gameMode === 'dna_helix') {
      ctx.fillText('🧬 GENETIC DNA SYNTH MUTATION', W * 0.5, 110);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 26px system-ui';
      ctx.fillText('Every chat message mutates a codon & harmonic!', W * 0.5, 165);
      const cx = W * 0.5, topY = 280, span = 1260;
      this.dnaRungs.forEach((rg, i) => {
        const y = topY + (i / (this.dnaRungs.length - 1)) * span;
        const ph = this.t * 2.2 + i * 0.48;
        const xOff = Math.sin(ph) * 260;
        ctx.strokeStyle = `hsl(${rg.hue}, 85%, 60%)`;
        ctx.lineWidth = 6;
        ctx.beginPath(); ctx.moveTo(cx - xOff, y); ctx.lineTo(cx + xOff, y); ctx.stroke();
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath(); ctx.arc(cx - xOff, y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#f472b6';
        ctx.beginPath(); ctx.arc(cx + xOff, y, 16, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ffffff'; ctx.font = '700 22px monospace';
        ctx.fillText(rg.user ? `${rg.pair} (${rg.user})` : rg.pair, cx, y - 12);
      });
    } else if (this.gameMode === 'tug_of_war') {
      ctx.fillText('🪢 COUNTRY TUG-OF-WAR ROPE', W * 0.5, 110);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 26px system-ui';
      ctx.fillText('Type LEFT (Team A) or RIGHT (Team B) to pull!', W * 0.5, 165);
      ctx.fillStyle = '#ef4444'; ctx.font = '900 40px system-ui';
      ctx.fillText(`LEFT TEAM: ${this.tugLeftScore}`, W * 0.25, 360);
      ctx.fillStyle = '#3b82f6';
      ctx.fillText(`RIGHT TEAM: ${this.tugRightScore}`, W * 0.75, 360);
      const cy = H * 0.54;
      ctx.strokeStyle = '#334155'; ctx.lineWidth = 6;
      ctx.beginPath(); ctx.moveTo(W * 0.5, cy - 220); ctx.lineTo(W * 0.5, cy + 220); ctx.stroke();
      const knotX = W * 0.5 + this.ropePos * 360;
      ctx.strokeStyle = '#d97706'; ctx.lineWidth = 18;
      ctx.beginPath(); ctx.moveTo(80, cy); ctx.lineTo(W - 80, cy); ctx.stroke();
      ctx.fillStyle = '#facc15';
      ctx.beginPath(); ctx.arc(knotX, cy, 34, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#e2e8f0'; ctx.font = '700 28px system-ui';
      ctx.fillText(`Last Pull: ${this.tugLastUser}`, W * 0.5, cy + 290);
    } else if (this.gameMode === 'domino_chain') {
      ctx.fillText(`🁢 MEGA DOMINO TOPPLE (${this.dominoes.length} TILES)`, W * 0.5, 110);
      ctx.fillStyle = '#94a3b8'; ctx.font = '700 26px system-ui';
      ctx.fillText('Type to stack more · Type TOPPLE or 🎁 Gift to knock down!', W * 0.5, 165);
      const cols = 10;
      const startX = 130, startY = 360, gapX = 90, gapY = 220;
      this.dominoes.forEach((d, idx) => {
        const row = Math.floor(idx / cols);
        const col = row % 2 === 0 ? idx % cols : cols - 1 - (idx % cols);
        const x = startX + col * gapX;
        const y = startY + row * gapY;
        ctx.save();
        ctx.translate(x, y + 60);
        ctx.rotate(d.angle);
        ctx.fillStyle = d.fallen ? '#475569' : `hsl(${d.hue}, 82%, 58%)`;
        ctx.fillRect(-14, -90, 28, 90);
        ctx.strokeStyle = '#f8fafc'; ctx.lineWidth = 2;
        ctx.strokeRect(-14, -90, 28, 90);
        ctx.restore();
      });
    }
  }
}

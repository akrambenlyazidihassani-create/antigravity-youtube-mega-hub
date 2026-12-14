import {
  RING_MELODIES,
  RING_THEMES,
  REFERENCE_UP_MOMENTS,
  REFERENCE_DROP_TIME,
  REFERENCE_PRE_DROP_SILENCE,
  createRingEscapeBlueprint,
  computeWaveformPeaks,
  getRingSourceAudio,
  autoDetectUpMoments,
  autoDetectDrop,
  buildUpEnvelope,
} from './math/ringEscapeMode.js';

/**
 * Ring Escape editor panel.
 * hooks: { loadBlueprint(bp), seekTo(t), playFrom(t), getCurrentTime(), getActive(), getBrand() }
 */
export function initRingEscapeUI(panel, hooks) {
  const S = {
    songName: null,
    customAudio: null,
    demoId: 'stay_with_me',
    aspect: 'landscape',
    songStart: 0,
    upMoments: REFERENCE_UP_MOMENTS.map((m) => ({ ...m })),
    dropTime: REFERENCE_DROP_TIME,
    preDropSilence: REFERENCE_PRE_DROP_SILENCE,
    afterDrop: 8,
    muffledVol: 55,
    muffleHz: 650,
    upVol: 85,
    upRelease: 0.35,
    tickVol: 0,
    dropImpact: true,
    startRings: 5000,
    theme: 'viral',
    ringSpeed: 1.0,
    seed: 1337,
    outroMode: 'auto',
    lyrics: '',
    wordDur: 0.5,
    cutDur: 2.0,
    revealImages: [],
  };

  const opt = (list) => list.map((x) => `<option value="${x.id}">${x.name}</option>`).join('');
  panel.innerHTML = `
    <div class="ctrl-section-label">⭕ Ring Escape — muffled song, opens UP on every streak</div>

    <label class="ring-upload-btn" for="re-song"><input id="re-song" type="file" accept="audio/*,.mp3,.wav,.m4a,.ogg" hidden />
      <span id="re-song-label">🎵 Upload your song (MP3 / WAV / M4A)</span></label>
    <div id="re-lib-row" class="ring-grid-2" style="display:none">
      <select id="re-lib" class="select-input" title="Songs you downloaded in ClipVault"><option value="">📚 Use a song from ClipVault downloads…</option></select>
      <button id="re-lib-refresh" class="ring-mini-btn" type="button">↻ Refresh list</button>
    </div>
    <div class="ring-grid-2">
      <select id="re-demo" class="select-input" title="Built-in demo song (used when no song is uploaded)">${opt(RING_MELODIES)}</select>
      <select id="re-aspect" class="select-input">
        <option value="landscape">🖥️ 16:9 · 1920×1080 (like reference)</option>
        <option value="portrait">📱 9:16 · 1080×1920 (Shorts)</option>
      </select>
    </div>

    <div class="ring-sub-label">🎚️ Timeline — <span class="re-k re-k-up">gold</span> = sound UP (streak) · <span class="re-k re-k-drop">cyan</span> = drop (100%) · click = seek · double-click = add UP · drag markers</div>
    <canvas id="re-wave" class="ring-waveform" width="720" height="120"></canvas>
    <div class="ring-btn-row">
      <button id="re-add" class="ring-mini-btn accent" title="Add a Sound-UP moment at the playhead (key M)">+ UP at playhead (M)</button>
      <button id="re-auto" class="ring-mini-btn" title="Detect accents in your song and place UP moments + drop">🎯 Auto from song</button>
      <button id="re-ref" class="ring-mini-btn" title="Exact timing measured on the reference video">↺ Reference timing</button>
      <button id="re-test" class="ring-mini-btn accent" title="Play 2.5 s before the drop">🔊 Test drop</button>
    </div>
    <div class="ring-sub-label">🔊 Sound-UP moments (each = a real streak through the rings)</div>
    <div class="ring-up-head"><span>time (s)</span><span>rings</span><span>intensity %</span><span></span><span></span></div>
    <div id="re-ups" class="ring-phases-list"></div>

    <div class="ring-grid-3">
      <label class="mini-label">Drop / 100% at (s)<input id="re-drop" class="text-input" type="number" step="0.05" min="2" /></label>
      <label class="mini-label">Silence before drop<input id="re-dip" class="text-input" type="number" step="0.05" min="0" max="2" /></label>
      <label class="mini-label">Length after drop<input id="re-after" class="text-input" type="number" step="0.5" min="1" max="60" /></label>
    </div>
    <button id="re-drop-here" class="ring-mini-btn" title="Set the drop at the playhead (key D)">📍 Set drop at playhead (D)</button>

    <div class="ring-sub-label">🎧 Sound</div>
    <div class="ring-grid-2">
      <label class="mini-label">Muffled volume <strong id="re-mv-l"></strong><input id="re-mv" type="range" min="10" max="100" step="5" /></label>
      <label class="mini-label">Muffle filter <strong id="re-hz-l"></strong><input id="re-hz" type="range" min="250" max="2500" step="50" /></label>
      <label class="mini-label">UP volume <strong id="re-uv-l"></strong><input id="re-uv" type="range" min="20" max="100" step="5" /></label>
      <label class="mini-label">UP release <strong id="re-rel-l"></strong><input id="re-rel" type="range" min="0.1" max="1.5" step="0.05" /></label>
      <label class="mini-label">Bounce ticks <strong id="re-tick-l"></strong><input id="re-tick" type="range" min="0" max="100" step="5" /></label>
      <label class="mini-label">Song starts at (s)<input id="re-start" class="text-input" type="number" step="0.5" min="0" /></label>
    </div>
    <label class="mini-label re-check"><input id="re-impact" type="checkbox" /> Impact hit at the drop</label>

    <div class="ring-sub-label">🎨 Look</div>
    <div class="ring-grid-3">
      <label class="mini-label">Start count<input id="re-count" class="text-input" type="number" step="100" min="50" max="10000" /></label>
      <label class="mini-label">Ring speed<input id="re-speed" class="text-input" type="number" step="0.1" min="0.2" max="3" /></label>
      <label class="mini-label">Variation seed<input id="re-seed" class="text-input" type="number" step="1" /></label>
    </div>
    <select id="re-theme" class="select-input">${opt(RING_THEMES)}</select>

    <div class="ring-sub-label">🎬 After the drop (optional)</div>
    <select id="re-outro" class="select-input">
      <option value="auto">Auto — photos if added, else rings blast away</option>
      <option value="reveal">Photo reveal (silhouette → blur-in → photos)</option>
      <option value="breakout">Rings blast away (no photos)</option>
    </select>
    <label class="ring-upload-btn" for="re-photos"><input id="re-photos" type="file" accept="image/*" multiple hidden />
      <span id="re-photos-label">🖼️ Add photos (cut-out PNG = silhouette effect)</span></label>
    <input id="re-lyrics" class="text-input" type="text" placeholder="Lyrics: Stay@0 with@0.4 me@0.8   or   Stay | with | me   (optional)" />
    <div class="ring-grid-2">
      <label class="mini-label">Word duration (s)<input id="re-wdur" class="text-input" type="number" step="0.05" min="0.1" /></label>
      <label class="mini-label">Photo cut every (s)<input id="re-cut" class="text-input" type="number" step="0.1" min="0.3" /></label>
    </div>
    <div id="re-stats" class="ring-stats"></div>
  `;

  const $ = (id) => panel.querySelector(`#${id}`);
  const els = {
    song: $('re-song'), songLabel: $('re-song-label'), demo: $('re-demo'), aspect: $('re-aspect'),
    wave: $('re-wave'), add: $('re-add'), auto: $('re-auto'), ref: $('re-ref'), test: $('re-test'),
    ups: $('re-ups'), drop: $('re-drop'), dip: $('re-dip'), after: $('re-after'), dropHere: $('re-drop-here'),
    mv: $('re-mv'), hz: $('re-hz'), uv: $('re-uv'), rel: $('re-rel'), tick: $('re-tick'), start: $('re-start'),
    impact: $('re-impact'), count: $('re-count'), speed: $('re-speed'), seed: $('re-seed'), theme: $('re-theme'),
    outro: $('re-outro'), photos: $('re-photos'), photosLabel: $('re-photos-label'), lyrics: $('re-lyrics'),
    wdur: $('re-wdur'), cut: $('re-cut'), stats: $('re-stats'),
  };

  let peaks = null;
  let upEnv = null;
  let rebuildTimer = null;

  function syncInputs() {
    els.demo.value = S.demoId;
    els.aspect.value = S.aspect;
    els.drop.value = S.dropTime.toFixed(2);
    els.dip.value = S.preDropSilence.toFixed(2);
    els.after.value = String(S.afterDrop);
    els.mv.value = S.muffledVol; $('re-mv-l').textContent = `${S.muffledVol}%`;
    els.hz.value = S.muffleHz; $('re-hz-l').textContent = `${S.muffleHz} Hz`;
    els.uv.value = S.upVol; $('re-uv-l').textContent = `${S.upVol}%`;
    els.rel.value = S.upRelease; $('re-rel-l').textContent = `${S.upRelease.toFixed(2)} s`;
    els.tick.value = S.tickVol; $('re-tick-l').textContent = S.tickVol ? `${S.tickVol}%` : 'off';
    els.start.value = String(S.songStart);
    els.impact.checked = S.dropImpact;
    els.count.value = String(S.startRings);
    els.speed.value = String(S.ringSpeed);
    els.seed.value = String(S.seed);
    els.theme.value = S.theme;
    els.outro.value = S.outroMode;
    els.lyrics.value = S.lyrics;
    els.wdur.value = String(S.wordDur);
    els.cut.value = String(S.cutDur);
  }

  function sortUps() {
    S.upMoments.sort((a, b) => a.t - b.t);
  }

  function renderUpList() {
    els.ups.innerHTML = '';
    const hits = hooks.getActive()?.sim?.markerHits || [];
    if (!S.upMoments.length) {
      els.ups.innerHTML = '<div class="ring-empty">No UP moments — the song stays muffled until the drop. Press M while playing to add one.</div>';
    }
    S.upMoments.forEach((m, idx) => {
      const row = document.createElement('div');
      row.className = 'ring-phase-row type-pass ring-up-row';
      const num = (val, step, min, max, title, onChange) => {
        const i = document.createElement('input');
        i.type = 'number';
        i.step = step;
        i.min = min;
        i.max = max;
        i.value = val;
        i.title = title;
        i.addEventListener('change', () => onChange(Number(i.value)));
        return i;
      };
      const tIn = num(m.t.toFixed(2), '0.05', '0.3', '600', 'When the sound goes UP (streak starts)', (v) => { m.t = Math.max(0.3, v); sortUps(); rebuild(); });
      const rIn = num(m.rings, '1', '1', '200', 'How many rings the ball breaks in this streak', (v) => { m.rings = Math.max(1, Math.round(v)); rebuild(); });
      const iIn = num(m.intensity, '5', '10', '100', 'How much the sound opens (100 = fully UP)', (v) => { m.intensity = Math.max(10, Math.min(100, v)); rebuild(); });
      const play = document.createElement('button');
      play.className = 'ring-phase-btn';
      play.textContent = '▶';
      const hit = hits.find((h) => Math.abs(h.t - m.t) < 1e-6);
      if (hit && hit.actual != null && Math.abs(hit.actual - m.t) > 0.08) {
        tIn.title = `Streak actually starts at ${hit.actual.toFixed(2)}s (closest real bounce)`;
        tIn.style.borderColor = '#f59e0b';
      } else if (hit && hit.actual == null) {
        tIn.title = 'No bounce could reach this moment — move it a little';
        tIn.style.borderColor = '#f43f5e';
      }
      play.title = hit && hit.actual != null ? `Listen (streak at ${hit.actual.toFixed(2)}s)` : 'Listen from 1.5 s before';
      play.addEventListener('click', () => hooks.playFrom(Math.max(0, m.t - 1.5)));
      const del = document.createElement('button');
      del.className = 'ring-phase-btn';
      del.textContent = '✕';
      del.title = 'Remove';
      del.addEventListener('click', () => { S.upMoments.splice(idx, 1); rebuild(); });
      row.append(tIn, rIn, iIn, play, del);
      els.ups.appendChild(row);
    });
  }

  function drawWave(playT = hooks.getCurrentTime()) {
    const bp = hooks.getActive();
    if (!bp || bp.mode !== 'rings') return;
    const c = els.wave;
    const ctx = c.getContext('2d');
    const W = c.width;
    const H = c.height;
    const total = bp.totalDuration;
    const X = (tt) => (tt / total) * W;
    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = '#060911';
    ctx.fillRect(0, 0, W, H);

    // after-drop zone + silence zone
    ctx.fillStyle = 'rgba(45,212,191,0.16)';
    ctx.fillRect(X(bp.dropTime), 0, W - X(bp.dropTime), H);
    ctx.fillStyle = 'rgba(244,63,94,0.22)';
    ctx.fillRect(X(bp.dropTime - bp.preDropSilence), 0, X(bp.dropTime) - X(bp.dropTime - bp.preDropSilence), H);

    // song waveform, coloured by the resulting loudness (muffled grey / UP gold / full cyan)
    if (peaks) {
      const n = peaks.length;
      const bw = W / n;
      for (let i = 0; i < n; i++) {
        const tt = ((i + 0.5) / n) * total;
        let col = 'rgba(148,163,184,0.45)';
        if (tt >= bp.dropTime) col = '#2dd4bf';
        else if (tt >= bp.dropTime - bp.preDropSilence) col = 'rgba(244,63,94,0.35)';
        else if (upEnv) {
          const e = upEnv[Math.min(upEnv.length - 1, Math.floor(tt * 240))];
          if (e > 0.08) col = `rgba(251,191,36,${(0.45 + 0.55 * e).toFixed(2)})`;
        }
        const bh = Math.max(2, peaks[i] * (H - 30));
        ctx.fillStyle = col;
        ctx.fillRect(i * bw + 0.5, (H - bh) / 2 + 6, Math.max(1, bw - 1), bh);
      }
    }

    // UP markers
    ctx.font = '700 15px system-ui, sans-serif';
    ctx.textAlign = 'center';
    S.upMoments.forEach((m) => {
      const x = X(m.t);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(x, 16);
      ctx.lineTo(x, H);
      ctx.stroke();
      ctx.fillStyle = '#fbbf24';
      ctx.fillText(`x${m.rings}`, x, 14);
    });
    // drop marker
    const xd = X(bp.dropTime);
    ctx.strokeStyle = '#2dd4bf';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(xd, 0);
    ctx.lineTo(xd, H);
    ctx.stroke();
    ctx.fillStyle = '#2dd4bf';
    ctx.textAlign = 'left';
    ctx.fillText('DROP 100%', Math.min(W - 90, xd + 5), H - 6);

    // playhead
    const xp = X(playT);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(xp, 0);
    ctx.lineTo(xp, H);
    ctx.stroke();
  }

  function updateStats(bp) {
    const st = bp.sim.stats;
    const planned = S.upMoments.filter((m) => m.t < bp.dropTime - 0.2).length;
    els.stats.textContent = `${planned} UP moments · ${st.streaks} streaks · ${st.broken} rings broken · counter ${bp.startRings.toLocaleString('en-US')} → ${st.finalCount.toLocaleString('en-US')}`;
  }

  function rebuild({ keepTime = true } = {}) {
    clearTimeout(rebuildTimer);
    sortUps();
    const bp = createRingEscapeBlueprint({ ...S, brandName: hooks.getBrand() });
    const prev = hooks.getActive();
    const prevT = prev && prev.mode === 'rings' ? hooks.getCurrentTime() : 0;
    bp.previewT = keepTime && prevT > 0 ? Math.min(prevT, bp.totalDuration - 0.05) : 2.2;
    const src = getRingSourceAudio(bp);
    peaks = computeWaveformPeaks(src.left, src.sampleRate, bp.customAudio ? bp.songStart : 0, bp.totalDuration, 240);
    upEnv = buildUpEnvelope(bp);
    hooks.loadBlueprint(bp);
    renderUpList();    syncInputs();
    updateStats(bp);
    drawWave(bp.previewT);
  }

  function rebuildSoon() {
    clearTimeout(rebuildTimer);
    rebuildTimer = setTimeout(() => rebuild(), 140);
  }

  function addUpAt(tt) {
    const bp = hooks.getActive();
    if (!bp || bp.mode !== 'rings') return;
    if (tt >= S.dropTime - 0.3) return;
    S.upMoments.push({ t: Number(Math.max(0.3, tt).toFixed(2)), rings: 30, intensity: 90 });
    rebuild();
  }

  function setDrop(tt) {
    S.dropTime = Number(Math.max(2, tt).toFixed(2));
    S.upMoments = S.upMoments.filter((m) => m.t < S.dropTime - 0.3);
    rebuild();
  }

  // --- Song loading (file upload or ClipVault library)
  async function loadSongBuffer(buf, displayName) {
    els.songLabel.textContent = `⏳ Decoding ${displayName}...`;
    try {
      const tmp = new (window.AudioContext || window.webkitAudioContext)();
      const dec = await tmp.decodeAudioData(buf);
      await tmp.close();
      const left = new Float32Array(dec.getChannelData(0));
      const right = dec.numberOfChannels > 1 ? new Float32Array(dec.getChannelData(1)) : left;
      S.customAudio = { left, right, sampleRate: dec.sampleRate, duration: dec.duration };
      S.songName = displayName.replace(/\.[^.]+$/, '');
      S.songStart = 0;
      // Smart defaults from the song itself
      const drop = autoDetectDrop(left, dec.sampleRate, 0, 6, Math.min(45, dec.duration - 4));
      if (drop) S.dropTime = Number(drop.toFixed(2));
      S.afterDrop = Math.max(3, Math.min(15, Math.floor(dec.duration - S.dropTime)));
      S.upMoments = autoDetectUpMoments(left, dec.sampleRate, 0, S.dropTime);
      els.songLabel.textContent = `✅ ${displayName} (${dec.duration.toFixed(1)}s) — drop & UP moments auto-placed, adjust below`;
      rebuild({ keepTime: false });
    } catch (err) {
      console.error(err);
      els.songLabel.textContent = `❌ Could not decode: ${err.message}`;
    }
  }

  els.song.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    await loadSongBuffer(await file.arrayBuffer(), file.name);
  });

  if (hooks.library) {
    const libRow = $('re-lib-row');
    const libSel = $('re-lib');
    libRow.style.display = '';
    const refreshLib = async () => {
      try {
        const names = await hooks.library.list();
        libSel.innerHTML = `<option value="">📚 Use a song from ClipVault downloads (${names.length})…</option>` +
          names.map((n) => `<option value="${n.replace(/"/g, '&quot;')}">${n}</option>`).join('');
      } catch (err) {
        console.error(err);
      }
    };
    libSel.addEventListener('change', async () => {
      const name = libSel.value;
      if (!name) return;
      els.songLabel.textContent = `⏳ Loading ${name}...`;
      await loadSongBuffer(await hooks.library.fetch(name), name);
    });
    $('re-lib-refresh').addEventListener('click', refreshLib);
    refreshLib();
  }


  els.demo.addEventListener('change', () => {
    S.demoId = els.demo.value;
    S.customAudio = null;
    S.songName = null;
    els.songLabel.textContent = '🎵 Upload your song (MP3 / WAV / M4A)';
    rebuild();
  });
  els.aspect.addEventListener('change', () => { S.aspect = els.aspect.value; rebuild(); });

  // --- Timeline interactions
  let drag = null;
  const timeAt = (ev) => {
    const r = els.wave.getBoundingClientRect();
    const bp = hooks.getActive();
    return Math.max(0, Math.min(1, (ev.clientX - r.left) / Math.max(1, r.width))) * bp.totalDuration;
  };
  els.wave.addEventListener('pointerdown', (ev) => {
    const bp = hooks.getActive();
    if (!bp || bp.mode !== 'rings') return;
    const tt = timeAt(ev);
    const tol = (bp.totalDuration / els.wave.getBoundingClientRect().width) * 7;
    if (Math.abs(tt - bp.dropTime) < tol) drag = { kind: 'drop' };
    else {
      const m = S.upMoments.find((x) => Math.abs(x.t - tt) < tol);
      drag = m ? { kind: 'up', m } : null;
    }
    if (drag) els.wave.setPointerCapture(ev.pointerId);
    else hooks.seekTo(tt);
  });
  els.wave.addEventListener('pointermove', (ev) => {
    if (!drag) return;
    const tt = timeAt(ev);
    if (drag.kind === 'drop') S.dropTime = Number(Math.max(2, tt).toFixed(2));
    else drag.m.t = Number(Math.max(0.3, Math.min(S.dropTime - 0.3, tt)).toFixed(2));
    const bp = hooks.getActive();
    if (drag.kind === 'drop') bp.dropTime = S.dropTime;
    drawWave();
  });
  els.wave.addEventListener('pointerup', () => {
    if (!drag) return;
    drag = null;
    rebuild();
  });
  els.wave.addEventListener('dblclick', (ev) => addUpAt(timeAt(ev)));
  els.wave.addEventListener('contextmenu', (ev) => {
    ev.preventDefault();
    const bp = hooks.getActive();
    const tt = timeAt(ev);
    const tol = (bp.totalDuration / els.wave.getBoundingClientRect().width) * 7;
    const i = S.upMoments.findIndex((x) => Math.abs(x.t - tt) < tol);
    if (i >= 0) { S.upMoments.splice(i, 1); rebuild(); }
  });

  els.add.addEventListener('click', () => addUpAt(hooks.getCurrentTime()));
  els.dropHere.addEventListener('click', () => setDrop(hooks.getCurrentTime()));
  els.ref.addEventListener('click', () => {
    S.upMoments = REFERENCE_UP_MOMENTS.map((m) => ({ ...m }));
    S.dropTime = REFERENCE_DROP_TIME;
    S.preDropSilence = REFERENCE_PRE_DROP_SILENCE;
    rebuild();
  });
  els.auto.addEventListener('click', () => {
    const bp = hooks.getActive();
    const src = getRingSourceAudio(bp);
    if (S.customAudio) {
      const drop = autoDetectDrop(src.left, src.sampleRate, S.songStart, 6, Math.min(45, S.customAudio.duration - S.songStart - 3));
      if (drop) S.dropTime = Number(drop.toFixed(2));
    }
    S.upMoments = autoDetectUpMoments(src.left, src.sampleRate, S.customAudio ? S.songStart : 0, S.dropTime);
    rebuild();
  });
  els.test.addEventListener('click', () => hooks.playFrom(Math.max(0, S.dropTime - 2.5)));

  const numBind = (el, key, { min = -Infinity, max = Infinity, live = false } = {}) => {
    el.addEventListener(live ? 'input' : 'change', () => {
      const v = Number(el.value);
      if (!Number.isFinite(v)) return;
      S[key] = Math.max(min, Math.min(max, v));
      syncLabels();
      if (live) rebuildSoon();
      else rebuild();
    });
  };
  const syncLabels = () => {
    $('re-mv-l').textContent = `${S.muffledVol}%`;
    $('re-hz-l').textContent = `${S.muffleHz} Hz`;
    $('re-uv-l').textContent = `${S.upVol}%`;
    $('re-rel-l').textContent = `${Number(S.upRelease).toFixed(2)} s`;
    $('re-tick-l').textContent = S.tickVol ? `${S.tickVol}%` : 'off';
  };
  els.drop.addEventListener('change', () => setDrop(Number(els.drop.value) || S.dropTime));
  numBind(els.dip, 'preDropSilence', { min: 0, max: 2 });
  numBind(els.after, 'afterDrop', { min: 1, max: 60 });
  numBind(els.mv, 'muffledVol', { min: 5, max: 100, live: true });
  numBind(els.hz, 'muffleHz', { min: 200, max: 4000, live: true });
  numBind(els.uv, 'upVol', { min: 5, max: 100, live: true });
  numBind(els.rel, 'upRelease', { min: 0.08, max: 2, live: true });
  numBind(els.tick, 'tickVol', { min: 0, max: 100, live: true });
  numBind(els.start, 'songStart', { min: 0 });
  numBind(els.count, 'startRings', { min: 50, max: 10000 });
  numBind(els.speed, 'ringSpeed', { min: 0.2, max: 3 });
  numBind(els.seed, 'seed');
  numBind(els.wdur, 'wordDur', { min: 0.1, max: 5 });
  numBind(els.cut, 'cutDur', { min: 0.3, max: 10 });
  els.impact.addEventListener('change', () => { S.dropImpact = els.impact.checked; rebuild(); });
  els.theme.addEventListener('change', () => { S.theme = els.theme.value; rebuild(); });
  els.outro.addEventListener('change', () => { S.outroMode = els.outro.value; rebuild(); });
  els.lyrics.addEventListener('input', () => {
    S.lyrics = els.lyrics.value;
    const bp = hooks.getActive();
    if (bp && bp.mode === 'rings') bp.lyrics = S.lyrics;
  });
  els.lyrics.addEventListener('change', () => rebuild());
  els.photos.addEventListener('change', async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    S.revealImages = await Promise.all(
      files.map((f) => new Promise((res) => { const r = new FileReader(); r.onload = () => res(r.result); r.readAsDataURL(f); }))
    );
    els.photosLabel.textContent = `✅ ${files.length} photo${files.length > 1 ? 's' : ''} added (click to replace)`;
    rebuild();
  });

  // Keyboard: M = add UP at playhead, D = set drop at playhead
  document.addEventListener('keydown', (ev) => {
    const bp = hooks.getActive();
    if (!bp || bp.mode !== 'rings') return;
    const tag = (ev.target && ev.target.tagName) || '';
    if (/INPUT|TEXTAREA|SELECT/.test(tag)) return;
    if (ev.key === 'm' || ev.key === 'M') { ev.preventDefault(); addUpAt(hooks.getCurrentTime()); }
    if (ev.key === 'd' || ev.key === 'D') { ev.preventDefault(); setDrop(hooks.getCurrentTime()); }
  });

  syncInputs();
  return { rebuild, drawWave };
}

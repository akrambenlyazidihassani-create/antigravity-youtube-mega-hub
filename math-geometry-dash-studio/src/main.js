import 'katex/dist/katex.min.css';
import katex from 'katex';
import './styles.css';

import { PRESETS } from './math/blueprint.js';
import {
  MATH_CONCEPTS,
  MUSIC_GENRES,
  generateViralIdeaAndMusic,
} from './math/ideaGenerator.js';
import {
  synthesizeTrack,
  encodeWavBlob,
  getLiveTelemetry,
} from './audio/dspSynth.js';
import { analyzeAudioToBlueprint } from './audio/musicAnalyzer.js';
import { GeometryDashViewport } from './scene/gdViewport.js';
import { LiveGraphRenderer } from './hud/graphRenderer.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';
if (isRenderMode) {
  document.body.classList.add('render-mode');
}

// Stage DOM refs
const stage = document.getElementById('stage');
const stageWrapper = document.getElementById('stage-wrapper');
const stageTitle1 = document.getElementById('stage-title-1');
const stageTitle2 = document.getElementById('stage-title-2');
const stageBrand = document.getElementById('stage-brand');
const outroAlbumTitle = document.getElementById('outro-album-title');
const outroAlbumArtist = document.getElementById('outro-album-artist');
const hookSubtitle = document.getElementById('hook-subtitle');
const progressBarsEl = document.getElementById('progress-bars');
const musicView = document.getElementById('music-view');
const outroView = document.getElementById('outro-view');
const functionLabel = document.getElementById('function-label');
const formulaMain = document.getElementById('formula-main');
const formulaSub = document.getElementById('formula-sub');
const formulaReadout = document.getElementById('formula-readout');
const functionCaption = document.getElementById('function-caption');
const layerTrackerEl = document.getElementById('layer-tracker');
const viewportFrame = document.getElementById('viewport-frame');

// Studio Controls DOM refs
const selectConcept = document.getElementById('select-concept');
const selectGenre = document.getElementById('select-genre');
const btnGenerateIdea = document.getElementById('btn-generate-idea');
const btnCopyYt = document.getElementById('btn-copy-yt');
const sourceStatus = document.getElementById('source-status');
const dropZone = document.getElementById('drop-zone');
const audioUpload = document.getElementById('audio-upload');
const presetButtonsEl = document.getElementById('preset-buttons');
const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const selectFps = document.getElementById('select-fps');
const btnExportMp4 = document.getElementById('btn-export-mp4');
const mp4ProgressWrap = document.getElementById('mp4-progress-wrap');
const mp4BarFill = document.getElementById('mp4-bar-fill');
const mp4StatusText = document.getElementById('mp4-status-text');
const btnDownloadWav = document.getElementById('btn-download-wav');
const btnDownloadJson = document.getElementById('btn-download-json');
const scrubber = document.getElementById('scrubber');
const timeDisplay = document.getElementById('time-display');
const sectionButtonsEl = document.getElementById('section-buttons');
const abRow = document.getElementById('ab-row');
const btnModeMath = document.getElementById('btn-mode-math');
const btnModeOrig = document.getElementById('btn-mode-orig');
const inputTitle1 = document.getElementById('input-title-1');
const inputTitle2 = document.getElementById('input-title-2');
const inputBrand = document.getElementById('input-brand');

// Active state
let activeBlueprint = PRESETS[0];
let pcm = null;
let audioCtx = null;
let mathAudioBuffer = null;
let origAudioBuffer = null;
let origClipStartSec = 0;
let audioMode = 'math'; // 'math' | 'orig'
let activeSource = null;

let currentTime = 0;
let isPlaying = false;
let playStartAudioTime = 0;
let playStartOffset = 0;
let lastRenderedSection = -1;
let lastReadoutLatex = '';

function resizeStage() {
  if (isRenderMode) return;
  const availH = window.innerHeight - 32;
  const availW = window.innerWidth - 440;
  const scale = Math.min(availH / 1920, availW / 1080, 0.55);
  stage.style.transform = `scale(${scale})`;
  stageWrapper.style.width = `${1080 * scale}px`;
  stageWrapper.style.height = `${1920 * scale}px`;
}
window.addEventListener('resize', resizeStage);
resizeStage();

// Build progress pills & layer tracker DOM once
const progFills = [];
const layerItems = [];

PRESETS[0].sections.forEach((sec, i) => {
  const pill = document.createElement('div');
  pill.className = 'prog-pill' + (i === 7 ? ' last-tease' : '');
  const fill = document.createElement('div');
  fill.className = 'prog-fill';
  fill.style.background = sec.color;
  pill.appendChild(fill);
  progressBarsEl.appendChild(pill);
  progFills.push(fill);

  const item = document.createElement('div');
  item.className = 'layer-item';
  item.textContent = sec.letter;
  layerTrackerEl.appendChild(item);
  layerItems.push(item);

  const sBtn = document.createElement('button');
  sBtn.className = 'sec-btn';
  sBtn.textContent = `${i + 1}. ${sec.name}`;
  sBtn.style.borderLeft = `3px solid ${sec.color}`;
  sBtn.addEventListener('click', () => {
    const s = activeBlueprint.sections[i];
    const targetT = isPlaying ? s.startTime : s.startTime + activeBlueprint.sectionSec * 0.55;
    seekTo(targetT);
  });
  sectionButtonsEl.appendChild(sBtn);
});

const outroBtn = document.createElement('button');
outroBtn.className = 'sec-btn';
outroBtn.textContent = 'Outro';
outroBtn.addEventListener('click', () => seekTo(activeBlueprint.musicDuration + 0.1));
sectionButtonsEl.appendChild(outroBtn);

let lastYtPack = {
  ytTitle: 'I turned math into Geometry Dash music 🎵📐 #math #music #geometrydash',
  ytDescription: 'Every sound in this song is generated from the 8 math equations on screen. Wait for function 8! #math #music #geometrydash #shorts',
};

// Populate Idea Generator dropdowns
MATH_CONCEPTS.forEach((c) => {
  const opt = document.createElement('option');
  opt.value = c.id;
  opt.textContent = c.name;
  selectConcept.appendChild(opt);
});
MUSIC_GENRES.forEach((g) => {
  const opt = document.createElement('option');
  opt.value = g.id;
  opt.textContent = g.name;
  selectGenre.appendChild(opt);
});

btnGenerateIdea.addEventListener('click', () => {
  origAudioBuffer = null;
  abRow.classList.add('hidden');
  audioMode = 'math';
  presetBtnEls.forEach((el) => el.classList.remove('active'));

  const result = generateViralIdeaAndMusic({
    conceptId: selectConcept.value,
    genreId: selectGenre.value,
    brandName: inputBrand.value.trim() || 'MathDash',
  });
  lastYtPack = { ytTitle: result.ytTitle, ytDescription: result.ytDescription };
  loadBlueprint(result.blueprint);
});

btnCopyYt.addEventListener('click', async () => {
  const text = `TITLE:\n${lastYtPack.ytTitle}\n\nDESCRIPTION:\n${lastYtPack.ytDescription}`;
  try {
    await navigator.clipboard.writeText(text);
    const orig = btnCopyYt.textContent;
    btnCopyYt.textContent = '✅ Copied YouTube Title & Description!';
    setTimeout(() => (btnCopyYt.textContent = orig), 2000);
  } catch {
    btnCopyYt.textContent = '📋 Ready (see console)';
    console.log(text);
  }
});

// Build preset buttons
const presetBtnEls = [];
PRESETS.forEach((preset, idx) => {
  const btn = document.createElement('button');
  btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
  btn.innerHTML = `<strong>${preset.albumTitle}</strong><span>${preset.bpm} BPM · ${preset.keyName}</span>`;
  btn.addEventListener('click', () => {
    origAudioBuffer = null;
    abRow.classList.add('hidden');
    audioMode = 'math';
    loadBlueprint(preset);
    presetBtnEls.forEach((el, j) => el.classList.toggle('active', j === idx));
  });
  presetButtonsEl.appendChild(btn);
  presetBtnEls.push(btn);
});

// Initialize 3D Viewport & Live Graph
const gdViewport = new GeometryDashViewport(document.getElementById('gd-canvas'), activeBlueprint, 940, 250);
const graphRenderer = new LiveGraphRenderer(document.getElementById('graph-canvas'), 940, 310);

function drawOutroArt(blueprint) {
  const c = document.getElementById('outro-art');
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#07090f';
  ctx.fillRect(0, 0, c.width, c.height);
  const cx = c.width / 2;
  const cy = c.height / 2;
  const seed = blueprint.bpm * 0.017;
  for (let i = 0; i < 650; i++) {
    const angle = i * (2.399963 + seed * 0.0005);
    const r = 10 + Math.sqrt(i) * 4.1;
    const x = cx + Math.cos(angle) * r * 1.15;
    const y = cy + Math.sin(angle) * r * 0.82;
    const sec = blueprint.sections[i % 8];
    ctx.fillStyle = sec.color;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.arc(x, y, 1.5 + (i % 4) * 0.7, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
}

function renderLatex(el, tex, color = null) {
  katex.render(tex, el, { throwOnError: false, displayMode: false });
  if (color) el.style.color = color;
}

function syncMetaInputs() {
  stageTitle1.textContent = activeBlueprint.titleLine1;
  stageTitle2.textContent = activeBlueprint.titleLine2;
  stageBrand.textContent = activeBlueprint.brandName;
  outroAlbumTitle.textContent = activeBlueprint.albumTitle;
  outroAlbumArtist.textContent = activeBlueprint.brandName;
  sourceStatus.textContent = `${activeBlueprint.sourceLabel} · ${activeBlueprint.bpm} BPM · ${activeBlueprint.keyName}`;
  inputTitle1.value = activeBlueprint.titleLine1;
  inputTitle2.value = activeBlueprint.titleLine2;
  inputBrand.value = activeBlueprint.brandName;
}

function loadBlueprint(bp) {
  stopAudio();
  activeBlueprint = bp;
  pcm = synthesizeTrack(activeBlueprint);
  mathAudioBuffer = null; // rebuild lazily in AudioContext
  lastRenderedSection = -1;
  lastReadoutLatex = '';
  scrubber.max = activeBlueprint.totalDuration.toFixed(2);
  window.TOTAL_DURATION = activeBlueprint.totalDuration;

  syncMetaInputs();
  drawOutroArt(activeBlueprint);
  gdViewport.setBlueprint(activeBlueprint);

  renderAtTime(isRenderMode ? 0 : Math.min(1.8, activeBlueprint.sectionSec * 0.5));
}

export function renderAtTime(t) {
  const { totalDuration, musicDuration, sectionSec, sections, hookText, dropHookText } = activeBlueprint;
  currentTime = Math.max(0, Math.min(totalDuration, t));
  const isOutro = currentTime >= musicDuration;

  if (!isRenderMode) {
    scrubber.value = currentTime.toFixed(2);
    timeDisplay.textContent = `${currentTime.toFixed(2).padStart(5, '0')} / ${totalDuration.toFixed(2)}s`;
  }

  sections.forEach((sec, i) => {
    const pct = Math.max(0, Math.min(1, (currentTime - sec.startTime) / sectionSec));
    progFills[i].style.width = `${(pct * 100).toFixed(2)}%`;
  });

  if (isOutro) {
    musicView.classList.add('hidden');
    outroView.classList.remove('hidden');
    hookSubtitle.textContent = '';
    sections.forEach((sec, i) => {
      layerItems[i].style.color = sec.color;
      layerItems[i].style.borderBottomColor = i === 7 ? sec.color : 'transparent';
    });
    return;
  }

  musicView.classList.remove('hidden');
  outroView.classList.add('hidden');

  const tel = getLiveTelemetry(activeBlueprint, currentTime);
  const sec = sections[tel.sectionIdx];

  if (sec.index === 7) {
    hookSubtitle.textContent = dropHookText;
    hookSubtitle.classList.add('drop-active');
  } else {
    hookSubtitle.textContent = hookText;
    hookSubtitle.classList.remove('drop-active');
  }

  if (lastRenderedSection !== sec.index) {
    lastRenderedSection = sec.index;
    functionLabel.textContent = `function ${sec.index + 1} of 8`;
    viewportFrame.style.borderColor = `${sec.color}66`;
    renderLatex(formulaMain, sec.latex, sec.color);
    if (sec.subLatex) {
      formulaSub.style.display = 'block';
      renderLatex(formulaSub, sec.subLatex, sec.color);
    } else {
      formulaSub.style.display = 'none';
    }
    functionCaption.textContent = sec.caption;

    sections.forEach((s, i) => {
      if (i <= sec.index) {
        layerItems[i].style.color = s.color;
        layerItems[i].style.borderBottomColor = i === sec.index ? s.color : 'transparent';
      } else {
        layerItems[i].style.color = 'rgba(255,255,255,0.2)';
        layerItems[i].style.borderBottomColor = 'transparent';
      }
    });
  }

  if (lastReadoutLatex !== tel.readoutLatex) {
    lastReadoutLatex = tel.readoutLatex;
    renderLatex(formulaReadout, tel.readoutLatex);
  }

  gdViewport.renderAtTime(currentTime);
  graphRenderer.renderAtTime(activeBlueprint, currentTime);
}

// Audio Engine
function ensureAudioContext() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (!mathAudioBuffer && pcm) {
    mathAudioBuffer = audioCtx.createBuffer(2, pcm.left.length, pcm.sampleRate);
    mathAudioBuffer.copyToChannel(pcm.left, 0);
    mathAudioBuffer.copyToChannel(pcm.right, 1);
  }
}

function stopAudio() {
  if (activeSource) {
    try {
      activeSource.stop();
    } catch {}
    activeSource.disconnect();
    activeSource = null;
  }
  isPlaying = false;
  btnPlay.textContent = '▶ Play';
}

async function startAudio() {
  ensureAudioContext();
  if (audioCtx.state === 'suspended') {
    await audioCtx.resume();
  }
  stopAudio();
  if (currentTime >= activeBlueprint.totalDuration - 0.05) {
    currentTime = 0;
  }
  activeSource = audioCtx.createBufferSource();
  const useOrig = audioMode === 'orig' && origAudioBuffer;
  activeSource.buffer = useOrig ? origAudioBuffer : mathAudioBuffer;
  activeSource.connect(audioCtx.destination);
  playStartOffset = currentTime;
  playStartAudioTime = audioCtx.currentTime;

  const bufOffset = useOrig
    ? (origClipStartSec + playStartOffset) % Math.max(0.1, origAudioBuffer.duration)
    : playStartOffset;
  activeSource.start(0, bufOffset);
  isPlaying = true;
  btnPlay.textContent = '⏸ Pause';
}

function seekTo(t) {
  const wasPlaying = isPlaying;
  stopAudio();
  renderAtTime(t);
  if (wasPlaying) startAudio();
}

// File Upload & Audio-to-Math Analysis
async function handleAudioFile(file) {
  if (!file) return;
  stopAudio();
  sourceStatus.textContent = `⏳ Analyzing "${file.name}" (BPM, Key, Chords, Melody)...`;
  try {
    ensureAudioContext();
    const arrBuf = await file.arrayBuffer();
    const decoded = await audioCtx.decodeAudioData(arrBuf);
    const { blueprint, analysisMeta } = analyzeAudioToBlueprint(decoded, file.name);
    origAudioBuffer = decoded;
    origClipStartSec = analysisMeta.bestStartSec;
    audioMode = 'math';

    presetBtnEls.forEach((el) => el.classList.remove('active'));
    abRow.classList.remove('hidden');
    btnModeMath.classList.add('active');
    btnModeOrig.classList.remove('active');

    loadBlueprint(blueprint);
  } catch (err) {
    console.error(err);
    sourceStatus.textContent = `❌ Could not decode "${file.name}". Try MP3 or WAV.`;
  }
}

audioUpload.addEventListener('change', (e) => handleAudioFile(e.target.files?.[0]));
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  handleAudioFile(e.dataTransfer?.files?.[0]);
});

// A/B Toggle
btnModeMath.addEventListener('click', () => {
  audioMode = 'math';
  btnModeMath.classList.add('active');
  btnModeOrig.classList.remove('active');
  if (isPlaying) startAudio();
});
btnModeOrig.addEventListener('click', () => {
  if (!origAudioBuffer) return;
  audioMode = 'orig';
  btnModeOrig.classList.add('active');
  btnModeMath.classList.remove('active');
  if (isPlaying) startAudio();
});

// Live Title & Brand Inputs
inputTitle1.addEventListener('input', (e) => {
  activeBlueprint.titleLine1 = e.target.value;
  stageTitle1.textContent = e.target.value;
});
inputTitle2.addEventListener('input', (e) => {
  activeBlueprint.titleLine2 = e.target.value;
  stageTitle2.textContent = e.target.value;
});
inputBrand.addEventListener('input', (e) => {
  activeBlueprint.brandName = e.target.value;
  stageBrand.textContent = e.target.value;
  outroAlbumArtist.textContent = e.target.value;
});

// Transport & Downloads
btnPlay.addEventListener('click', () => (isPlaying ? stopAudio() : startAudio()));
btnRestart.addEventListener('click', () => {
  seekTo(0);
  if (!isPlaying) startAudio();
});
scrubber.addEventListener('input', (e) => seekTo(parseFloat(e.target.value)));

btnExportMp4.addEventListener('click', async () => {
  const fps = Number(selectFps.value) || 60;
  stopAudio();
  btnExportMp4.disabled = true;
  btnExportMp4.textContent = '⏳ Rendering...';
  mp4ProgressWrap.classList.remove('hidden');
  mp4BarFill.style.width = '4%';
  mp4StatusText.textContent = `Launching 1080×1920 @ ${fps}fps renderer...`;

  try {
    const startRes = await fetch('/api/export-mp4', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blueprint: activeBlueprint, fps }),
    });
    if (!startRes.ok) throw new Error('Local export API unavailable');
    const { jobId } = await startRes.json();

    const poll = setInterval(async () => {
      try {
        const stRes = await fetch(`/api/export-status/${jobId}`);
        const st = await stRes.json();
        mp4BarFill.style.width = `${Math.max(5, st.progress || 0)}%`;

        if (st.status === 'done') {
          clearInterval(poll);
          btnExportMp4.disabled = false;
          btnExportMp4.textContent = '⬇ Download MP4';
          const dlUrl = `/api/download/${jobId}`;
          mp4StatusText.innerHTML = `<span>✅ Ready for YouTube!</span><a href="${dlUrl}" download="${st.mp4Name}">Save MP4</a>`;
          // Auto-trigger browser download
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = st.mp4Name;
          a.click();
        } else if (st.status === 'error') {
          clearInterval(poll);
          btnExportMp4.disabled = false;
          btnExportMp4.textContent = '⬇ Download MP4';
          mp4StatusText.textContent = `❌ Export failed: ${st.error || 'unknown error'}`;
        } else {
          mp4StatusText.textContent = `${st.frameInfo} (${st.progress}%)`;
        }
      } catch (e) {
        clearInterval(poll);
        btnExportMp4.disabled = false;
        btnExportMp4.textContent = '⬇ Download MP4';
        mp4StatusText.textContent = '❌ Lost connection to local server.';
      }
    }, 600);
  } catch (err) {
    btnExportMp4.disabled = false;
    btnExportMp4.textContent = '⬇ Download MP4';
    mp4StatusText.textContent = `❌ ${err.message}`;
  }
});

btnDownloadWav.addEventListener('click', () => {
  const blob = encodeWavBlob(pcm.left, pcm.right, pcm.sampleRate);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activeBlueprint.albumTitle.toLowerCase().replace(/\s+/g, '-')}-math.wav`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

btnDownloadJson.addEventListener('click', () => {
  const blob = new Blob([JSON.stringify(activeBlueprint, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activeBlueprint.albumTitle.toLowerCase().replace(/\s+/g, '-')}-blueprint.json`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

function tick() {
  if (isPlaying && audioCtx) {
    const elapsed = audioCtx.currentTime - playStartAudioTime;
    const t = playStartOffset + elapsed;
    if (t >= activeBlueprint.totalDuration) {
      renderAtTime(activeBlueprint.totalDuration);
      stopAudio();
    } else {
      renderAtTime(t);
    }
  }
  requestAnimationFrame(tick);
}

// Expose deterministic render & blueprint loader hooks for headless 60fps MP4 export
window.renderFrame = (frameIndex, fps = 60) => renderAtTime(frameIndex / fps);
window.loadBlueprint = loadBlueprint;

loadBlueprint(PRESETS[0]);
if (!isRenderMode) {
  requestAnimationFrame(tick);
}

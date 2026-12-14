import 'katex/dist/katex.min.css';
import katex from 'katex';
import './styles.css';

import {
  SVG_PORTRAITS,
  VECTOR_PRESETS,
  extractContourFromSvgText,
  extractContourFromImageFile,
  extractContourFromText,
} from './vision/imageToContour.js';
import {
  createImageMusicBlueprint,
  createTextMusicBlueprint,
} from './math/fourierMusic.js';
import {
  synthesizeImageTrack,
  encodeWavBlob,
  getImageTelemetry,
} from './audio/imageSynth.js';
import {
  createCountryBattleBlueprint,
  synthesizeBattleTrack,
} from './math/battleMode.js';
import {
  FRACTAL_TYPES,
  createFractalBlueprint,
  synthesizeFractalTrack,
} from './math/fractalFoldMode.js';
import { simulateRingEscape, synthesizeRingEscapeTrack } from './math/ringEscapeMode.js';
import {
  MATH_PRESETS,
  createMathExplainerBlueprint,
  synthesizeMathExplainerTrack,
} from './math/mathExplainerMode.js';
import {
  createTrackCoverBlueprint,
  synthesizeTrackCoverAudio,
} from './math/trackCoverMode.js';
import {
  NATIONAL_ANTHEMS,
  getAnthemForCountry,
  synthesizeAnthemMathAudio,
} from './math/nationalAnthems.js';
import { InteractiveLiveEngine } from './live/interactiveLiveEngine.js';
import { initInteractiveLiveUI } from './live/interactiveLiveUI.js';
import {
  extractPixelGridFromImageFile,
  createExcelArtBlueprint,
  synthesizeExcelArtTrack,
  buildExcelWorkbookBlob,
} from './math/excelArtMode.js';
import { ExcelArtRenderer } from './visuals/excelArtViewport.js';
import {
  VIRAL_LAB_MODES,
  createViralLabBlueprint,
  synthesizeViralLabTrack,
} from './math/viralLabMode.js';
import { ViralLabRenderer } from './visuals/viralLabViewport.js';
import {
  ORIGINAL_IDEAS_MODES,
  MELODY_PRESETS,
  createOriginalIdeaBlueprint,
  synthesizeOriginalIdeaTrack,
} from './math/originalIdeasMode.js';
import { OriginalIdeasRenderer } from './visuals/originalIdeasViewport.js';
import {
  CHRISTMAS_SONGS,
  createNotelyBounceBlueprint,
  synthesizeNotelyBounceAudio,
} from './math/notelyBounceMode.js';
import { NotelyBounceRenderer } from './visuals/notelyBounceViewport.js';
import {
  extractChopImageFromFile,
  createChopPixelsBlueprint,
  synthesizeChopPixelsAudio,
} from './math/chopPixelsMode.js';
import { ChopPixelsRenderer } from './visuals/chopPixelsViewport.js';
import { LIVE_ARCADE_MODES, LiveArcadeEngine } from './live/liveArcadeEngine.js';
import { initRingEscapeUI } from './ringEscapeUI.js';
import { FourierEpicycleViewport } from './visuals/epicycleViewport.js';
import { LiveSignalGraph } from './visuals/graphRenderer.js';
import { BattleViewportRenderer } from './visuals/battleViewport.js';
import { FractalFoldRenderer } from './visuals/fractalViewport.js';
import { RingEscapeRenderer } from './visuals/ringEscapeViewport.js';
import { MathExplainerRenderer } from './visuals/mathExplainerViewport.js';
import { TrackCoverRenderer } from './visuals/trackCoverViewport.js';

const params = new URLSearchParams(window.location.search);
const isRenderMode = params.get('render') === '1';
if (isRenderMode) {
  document.body.classList.add('render-mode');
}
// Embedded inside ClipVault (http://127.0.0.1:8999): Ring Escape only, API under /api/rings
const embedTool = params.get('tool');
const isClipVault = params.get('host') === 'clipvault';
const API_BASE = isClipVault ? '/api/rings' : '/api';
if (!isRenderMode && embedTool === 'rings') {
  document.body.classList.add('embed-rings');
}

// Stage DOM
const stage = document.getElementById('stage');
const stageWrapper = document.getElementById('stage-wrapper');
const fractalCanvas = document.getElementById('fractal-canvas');
const mathExplainerOverlay = document.getElementById('math-explainer-overlay');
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
const formulaReadout = document.getElementById('formula-readout');
const functionCaption = document.getElementById('function-caption');
const layerTrackerEl = document.getElementById('layer-tracker');
const viewportFrame = document.getElementById('viewport-frame');

// Controls DOM
const tabSolo = document.getElementById('tab-solo');
const tabBattle = document.getElementById('tab-battle');
const tabFractal = document.getElementById('tab-fractal');
const tabRings = document.getElementById('tab-rings');
const tabMath = document.getElementById('tab-math');
const tabCover = document.getElementById('tab-cover');
const tabLive = document.getElementById('tab-live');
const tabExcel = document.getElementById('tab-excel');
const tabViral = document.getElementById('tab-viral');
const tabOriginals = document.getElementById('tab-originals');
const tabNotely = document.getElementById('tab-notely');
const tabChop = document.getElementById('tab-chop');
const tabArcade = document.getElementById('tab-arcade');
const soloPanels = document.getElementById('solo-panels');
const battlePanel = document.getElementById('battle-panel');
const fractalPanel = document.getElementById('fractal-panel');
const ringPanel = document.getElementById('ring-panel');
const mathPanel = document.getElementById('math-panel');
const coverPanel = document.getElementById('cover-panel');
const livePanel = document.getElementById('live-panel');
const excelPanel = document.getElementById('excel-panel');
const viralPanel = document.getElementById('viral-panel');
const originalsPanel = document.getElementById('originals-panel');
const notelyPanel = document.getElementById('notely-panel');
const chopPanel = document.getElementById('chop-panel');
const chopImgUpload = document.getElementById('chop-img-upload');
const chopImgLabel = document.getElementById('chop-img-label');
const btnChopClearImg = document.getElementById('btn-chop-clear-img');
const chopPreset = document.getElementById('chop-preset');
const chopRes = document.getElementById('chop-res');
const chopQuestion = document.getElementById('chop-question');
const chopAnswer = document.getElementById('chop-answer');
const chopBoard = document.getElementById('chop-board');
const chopAspect = document.getElementById('chop-aspect');
const chopDur = document.getElementById('chop-dur');
const btnChopApply = document.getElementById('btn-chop-apply');
const notelyXmasSelect = document.getElementById('notely-xmas-select');
const btnNotelyXmasRand = document.getElementById('btn-notely-xmas-rand');
const arcadePanel = document.getElementById('arcade-panel');
const notelyAudioUpload = document.getElementById('notely-audio-upload');
const notelyAudioLabel = document.getElementById('notely-audio-label');
const notelyCharStyle = document.getElementById('notely-char-style');
const notelyCoverSound = document.getElementById('notely-cover-sound');
const notelyWallUpload = document.getElementById('notely-wall-upload');
const notelyWallLabel = document.getElementById('notely-wall-label');
const btnNotelyClearWall = document.getElementById('btn-notely-clear-wall');
const notelyWallStyle = document.getElementById('notely-wall-style');
const notelyTrailStyle = document.getElementById('notely-trail-style');
const notelySens = document.getElementById('notely-sens');
const notelySensVal = document.getElementById('notely-sens-val');
const notelyAspect = document.getElementById('notely-aspect');
const notelySpeed = document.getElementById('notely-speed');
const btnNotelySeed = document.getElementById('btn-notely-seed');
const btnNotelyApply = document.getElementById('btn-notely-apply');
const origModeSelect = document.getElementById('orig-mode-select');
const origImgWrap = document.getElementById('orig-img-wrap');
const origImgUpload = document.getElementById('orig-img-upload');
const origImgLabel = document.getElementById('orig-img-label');
const btnOrigClearImg = document.getElementById('btn-orig-clear-img');
const arcadeTtUser = document.getElementById('arcade-tt-user');
const arcadeBtnTt = document.getElementById('arcade-btn-tt');
const arcadeTtStatus = document.getElementById('arcade-tt-status');
const origTitle = document.getElementById('orig-title');
const origHook = document.getElementById('orig-hook');
const origTheme = document.getElementById('orig-theme');
const origCustomControls = document.getElementById('orig-custom-controls');
const origAspect = document.getElementById('orig-aspect');
const origDur = document.getElementById('orig-dur');
const btnOrigRand = document.getElementById('btn-orig-rand');
const btnOrigApply = document.getElementById('btn-orig-apply');
const viralModeSelect = document.getElementById('viral-mode-select');
const viralImgUpload = document.getElementById('viral-img-upload');
const viralImgLabel = document.getElementById('viral-img-label');
const viralTitle = document.getElementById('viral-title');
const viralAspect = document.getElementById('viral-aspect');
const viralDur = document.getElementById('viral-dur');
const btnViralApply = document.getElementById('btn-viral-apply');
const arcadeModeSelect = document.getElementById('arcade-mode-select');
const arcadeBtnToggle = document.getElementById('arcade-btn-toggle');
const arcadeBtnDemo = document.getElementById('arcade-btn-demo');
const arcadeChatInput = document.getElementById('arcade-chat-input');
const arcadeBtnSend = document.getElementById('arcade-btn-send');
const arcadeTrigGift = document.getElementById('arcade-trig-gift');
const arcadeTrigReset = document.getElementById('arcade-trig-reset');
const excelImgUpload = document.getElementById('excel-img-upload');
const excelImgLabel = document.getElementById('excel-img-label');
const excelTitle = document.getElementById('excel-title');
const excelGrid = document.getElementById('excel-grid');
const excelStyle = document.getElementById('excel-style');
const excelAspect = document.getElementById('excel-aspect');
const excelDur = document.getElementById('excel-dur');
const btnExcelApply = document.getElementById('btn-excel-apply');
const btnExcelDownload = document.getElementById('btn-excel-download');
const excelPresetChips = document.querySelectorAll('.excel-preset-chip');
const coverSongUpload = document.getElementById('cover-song-upload');
const coverSongLabel = document.getElementById('cover-song-label');
const coverName = document.getElementById('cover-name');
const coverBrand = document.getElementById('cover-brand');
const coverSubtitle = document.getElementById('cover-subtitle');
const coverAspect = document.getElementById('cover-aspect');
const coverTheme = document.getElementById('cover-theme');
const coverAudioMode = document.getElementById('cover-audio-mode');
const coverPhrase = document.getElementById('cover-phrase');
const btnCoverApply = document.getElementById('btn-cover-apply');
const coverAnthemSelect = document.getElementById('cover-anthem-select');
const btnCoverAnthem = document.getElementById('btn-cover-anthem');
const btnCoverAnthemRand = document.getElementById('btn-cover-anthem-rand');
const coverAnthemChips = document.querySelectorAll('.cover-anthem-chip');
const mathPresetRow = document.getElementById('math-preset-row');
const mathTitle = document.getElementById('math-title');
const mathExpr = document.getElementById('math-expr');
const mathXMin = document.getElementById('math-xmin');
const mathXMax = document.getElementById('math-xmax');
const mathDur = document.getElementById('math-dur');
const mathAspect = document.getElementById('math-aspect');
const mathTheme = document.getElementById('math-theme');
const mathSteps = document.getElementById('math-steps');
const btnMathApply = document.getElementById('btn-math-apply');

const selectFractal = document.getElementById('select-fractal');
const btnRandomFractal = document.getElementById('btn-random-fractal');
const rangeFolds = document.getElementById('range-folds');
const labelFolds = document.getElementById('label-folds');
const selectFractalTheme = document.getElementById('select-fractal-theme');
const inputPartBadge = document.getElementById('input-part-badge');
const fractalJumpBtns = document.querySelectorAll('.fractal-jump');
const selectBattleA = document.getElementById('select-battle-a');
const selectBattleB = document.getElementById('select-battle-b');
const btnStartBattle = document.getElementById('btn-start-battle');
const btnRandomBattle = document.getElementById('btn-random-battle');
const battleChips = document.querySelectorAll('.battle-chip');

const inputPhrase = document.getElementById('input-phrase');
const btnTextMusic = document.getElementById('btn-text-music');
const chipButtons = document.querySelectorAll('.chip-btn');
const inputCountrySearch = document.getElementById('input-country-search');
const selectCountry = document.getElementById('select-country');
const btnRandomCountry = document.getElementById('btn-random-country');
const countryChips = document.querySelectorAll('.country-chip');
const sourceStatus = document.getElementById('source-status');
const dropZone = document.getElementById('drop-zone');
const imageUpload = document.getElementById('image-upload');
const presetButtonsEl = document.getElementById('preset-buttons');
const btnPlay = document.getElementById('btn-play');
const btnRestart = document.getElementById('btn-restart');
const selectPace = document.getElementById('select-pace');
const scrubber = document.getElementById('scrubber');
const timeDisplay = document.getElementById('time-display');
const sectionButtonsEl = document.getElementById('section-buttons');
const inputTitle1 = document.getElementById('input-title-1');
const inputTitle2 = document.getElementById('input-title-2');
const inputBrand = document.getElementById('input-brand');
const selectFps = document.getElementById('select-fps');
const btnExportMp4 = document.getElementById('btn-export-mp4');
const mp4ProgressWrap = document.getElementById('mp4-progress-wrap');
const mp4BarFill = document.getElementById('mp4-bar-fill');
const mp4StatusText = document.getElementById('mp4-status-text');
const btnDownloadWav = document.getElementById('btn-download-wav');
const btnCopyYt = document.getElementById('btn-copy-yt');

const INITIAL_BLUEPRINT = createImageMusicBlueprint({
  ...VECTOR_PRESETS[0],
  rawPoints: VECTOR_PRESETS[0].points,
});

let activeBlueprint = INITIAL_BLUEPRINT;
let pcm = null;
let audioCtx = null;
let audioBuffer = null;
let activeSource = null;

let currentTime = 0;
let isPlaying = false;
let playStartPerfMs = 0;
let playStartOffset = 0;
let lastTickPerfMs = 0;
let lastRenderedSection = -1;
let lastReadoutLatex = '';
let lastDomSyncMs = 0;

function getCurrentPace() {
  return Number(selectPace?.value) || 0.75;
}

function resizeStage() {
  if (isRenderMode) return;
  const sw = stageDims.w;
  const sh = stageDims.h;
  const availH = window.innerHeight - 32;
  const availW = window.innerWidth - 440;
  const scale = Math.min(availH / sh, availW / sw, sw > sh ? 0.62 : 0.55);
  stage.style.transform = `scale(${scale})`;
  stageWrapper.style.width = `${sw * scale}px`;
  stageWrapper.style.height = `${sh * scale}px`;
}

// Stage can be vertical 1080x1920 (all modes) or landscape 1920x1080 (Ring Escape 16:9)
const stageDims = { w: 1080, h: 1920 };
function applyStageSize(w, h) {
  if (stageDims.w === w && stageDims.h === h) return;
  stageDims.w = w;
  stageDims.h = h;
  for (const [k, v] of [['width', w], ['minWidth', w], ['height', h], ['minHeight', h]]) {
    stage.style[k] = `${v}px`;
  }
  fractalCanvas.style.width = `${w}px`;
  fractalCanvas.style.height = `${h}px`;
  fractalCanvas.width = w;
  fractalCanvas.height = h;
  if (isRenderMode) {
    stageWrapper.style.width = `${w}px`;
    stageWrapper.style.height = `${h}px`;
  }
  resizeStage();
}
window.addEventListener('resize', resizeStage);
resizeStage();

// Progress pills & layer tracker
const progFills = [];
const layerItems = [];

INITIAL_BLUEPRINT.sections.forEach((sec, i) => {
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
    const s = activeBlueprint?.sections?.[i];
    if (!s) return;
    const targetT = isPlaying ? s.startTime : s.startTime + (activeBlueprint.sectionSec || 4) * 0.72;
    seekTo(targetT);
  });
  sectionButtonsEl.appendChild(sBtn);
});

const outroBtn = document.createElement('button');
outroBtn.className = 'sec-btn';
outroBtn.textContent = 'Outro';
outroBtn.addEventListener('click', () => {
  const dur = Number.isFinite(activeBlueprint?.musicDuration)
    ? activeBlueprint.musicDuration + 0.1
    : activeBlueprint?.totalDuration || 0;
  seekTo(dur);
});
sectionButtonsEl.appendChild(outroBtn);

// Preset buttons: 12 Celebrity Portrait SVGs + Geometric Icons
const presetBtnEls = [];
const svgCache = new Map();

async function loadSvgPortraitPreset(p, btnEl) {
  stopAudio();
  sourceStatus.textContent = `⏳ Loading ${p.name} SVG & computing 220 Fourier epicycles...`;
  try {
    let contour = svgCache.get(p.id);
    if (!contour) {
      const resp = await fetch(p.file);
      if (!resp.ok) throw new Error(`Failed to load ${p.file}`);
      const svgText = await resp.text();
      contour = extractContourFromSvgText(svgText, 512);
      svgCache.set(p.id, contour);
    }
    const bp = createImageMusicBlueprint({
      ...p,
      brandName: inputBrand.value.trim() || 'FourierSound',
      pace: getCurrentPace(),
      rawPoints: contour,
    });
    presetBtnEls.forEach((el) => el.classList.toggle('active', el === btnEl));
    loadBlueprint(bp);
  } catch (err) {
    console.error(err);
    sourceStatus.textContent = `❌ Could not load ${p.name}: ${err.message}`;
  }
}

SVG_PORTRAITS.forEach((p, idx) => {
  const btn = document.createElement('button');
  btn.className = 'preset-btn' + (idx === 0 ? ' active' : '');
  btn.innerHTML = `<strong>${p.emoji} ${p.name}</strong><span>${p.bpm}</span>`;
  btn.addEventListener('click', () => loadSvgPortraitPreset(p, btn));
  presetButtonsEl.appendChild(btn);
  presetBtnEls.push(btn);
});

// Also keep Eiffel Tower, Heart, and Lightning Bolt right below
VECTOR_PRESETS.slice(2).forEach((p) => {
  const btn = document.createElement('button');
  btn.className = 'preset-btn';
  btn.innerHTML = `<strong>${p.emoji} ${p.name}</strong><span>${p.bpm}</span>`;
  btn.addEventListener('click', () => {
    const bp = createImageMusicBlueprint({
      ...p,
      brandName: inputBrand.value.trim() || 'FourierSound',
      rawPoints: p.points,
    });
    presetBtnEls.forEach((el) => el.classList.toggle('active', el === btn));
    loadBlueprint(bp);
  });
  presetButtonsEl.appendChild(btn);
  presetBtnEls.push(btn);
});

const epicycleCanvas = document.getElementById('epicycle-canvas');
const graphCanvas = document.getElementById('graph-canvas');
const epicycleViewport = new FourierEpicycleViewport(epicycleCanvas, 940, 420);
const signalGraph = new LiveSignalGraph(graphCanvas, 940, 240);
const battleRenderer = new BattleViewportRenderer(epicycleCanvas, graphCanvas);
const fractalRenderer = new FractalFoldRenderer(fractalCanvas);
const ringRenderer = new RingEscapeRenderer(fractalCanvas);
const mathExplainerRenderer = new MathExplainerRenderer(fractalCanvas, mathExplainerOverlay);
const trackCoverRenderer = new TrackCoverRenderer(fractalCanvas);
const excelArtRenderer = new ExcelArtRenderer(fractalCanvas);
const viralLabRenderer = new ViralLabRenderer(fractalCanvas);
const originalIdeasRenderer = new OriginalIdeasRenderer(fractalCanvas);
const notelyBounceRenderer = new NotelyBounceRenderer(fractalCanvas);
const chopPixelsRenderer = new ChopPixelsRenderer(fractalCanvas);
const liveEngine = new InteractiveLiveEngine(fractalCanvas);
const arcadeEngine = new LiveArcadeEngine(fractalCanvas);
let viralCustomGrid = null;
let origCustomGrid = null;
let notelyCustomAudio = null;
let notelyCustomTitle = 'Notely Bounce Maze';
let notelyCustomWallUrl = null;
let notelySeed = 77088;
let chopCustomImage = null;
let excelCustomFile = null;
let excelCustomGrid = null;
let excelActivePreset = 'morocco';
let liveUI = null;
let obsCleanMode = false;
let coverCustomAudio = null;
let coverCountryIso = '';
let ringUI = null;

function drawOutroPortrait(bp) {
  const c = document.getElementById('outro-art');
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#06080f';
  ctx.fillRect(0, 0, c.width, c.height);
  const cx = c.width / 2;
  const cy = c.height / 2;
  const contour =
    bp.mode === 'battle'
      ? (bp.winner === 'A' ? bp.countryA.bp.contour : bp.countryB.bp.contour)
      : bp.contour;
  const scale = Math.min(c.width, c.height) * 0.43;

  ctx.save();
  ctx.strokeStyle = '#2dd4bf';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#2dd4bf';
  ctx.shadowBlur = 16;
  ctx.beginPath();
  contour.forEach((pt, i) => {
    const x = cx + pt.x * scale;
    const y = cy + pt.y * scale;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  });
  ctx.closePath();
  ctx.stroke();
  ctx.restore();
}

function renderLatex(el, tex, color = null) {
  katex.render(tex, el, { throwOnError: false, displayMode: false });
  if (color) el.style.color = color;
}

let arcadeTtEventSource = null;

function disconnectArcadeTikTok() {
  if (arcadeTtEventSource) {
    try { arcadeTtEventSource.close(); } catch {}
    arcadeTtEventSource = null;
  }
  if (arcadeBtnTt) arcadeBtnTt.textContent = 'Connect TikTok';
}

function stopAllAudioAndEngines() {
  stopAudio();
  if (liveEngine && liveEngine.isRunning) {
    liveEngine.stop();
    if (liveUI) liveUI.syncButton();
  }
  if (liveUI && typeof liveUI.cleanup === 'function') {
    liveUI.cleanup();
  }
  if (arcadeEngine && arcadeEngine.isRunning) {
    arcadeEngine.stop();
    if (arcadeBtnToggle) arcadeBtnToggle.textContent = '▶ Start Game';
  }
  disconnectArcadeTikTok();
}

function loadBlueprint(bp) {
  stopAllAudioAndEngines();
  activeBlueprint = bp;
  const isFractal = activeBlueprint.mode === 'fractal';
  const isRings = activeBlueprint.mode === 'rings';
  const isMath = activeBlueprint.mode === 'math_explainer';
  const isCover = activeBlueprint.mode === 'track_cover';
  const isExcel = activeBlueprint.mode === 'excel_art';
  const isViral = activeBlueprint.mode === 'viral_lab';
  const isOrig = activeBlueprint.mode === 'original_idea';
  const isNotely = activeBlueprint.mode === 'notely_bounce';
  const isChop = activeBlueprint.mode === 'chop_pixels';
  if (isRings && !activeBlueprint.sim) {
    activeBlueprint.sim = simulateRingEscape(activeBlueprint);
  }

  // Skip heavy PCM synthesis inside headless ?render=1 Chrome (export-video.mjs synthesizes/muxes audio in Node!)
  pcm = isRenderMode
    ? null
    : activeBlueprint.mode === 'battle'
    ? synthesizeBattleTrack(activeBlueprint)
    : isFractal
    ? synthesizeFractalTrack(activeBlueprint)
    : isRings
    ? synthesizeRingEscapeTrack(activeBlueprint)
    : isMath
    ? synthesizeMathExplainerTrack(activeBlueprint)
    : isCover
    ? synthesizeTrackCoverAudio(activeBlueprint)
    : isExcel
    ? synthesizeExcelArtTrack(activeBlueprint)
    : isViral
    ? synthesizeViralLabTrack(activeBlueprint)
    : isOrig
    ? synthesizeOriginalIdeaTrack(activeBlueprint)
    : isNotely
    ? synthesizeNotelyBounceAudio(activeBlueprint)
    : isChop
    ? synthesizeChopPixelsAudio(activeBlueprint)
    : synthesizeImageTrack(activeBlueprint);
  audioBuffer = null;
  lastRenderedSection = -1;
  lastReadoutLatex = '';
  scrubber.max = activeBlueprint.totalDuration.toFixed(2);
  window.TOTAL_DURATION = activeBlueprint.totalDuration;

  fractalCanvas.classList.toggle('hidden', !isFractal && !isRings && !isMath && !isCover && !isExcel && !isViral && !isOrig && !isNotely && !isChop);
  mathExplainerOverlay.classList.toggle('hidden', !isMath);
  if (isRings || isMath || isCover || isExcel || isViral || isOrig || isNotely || isChop) applyStageSize(activeBlueprint.canvasW || 1920, activeBlueprint.canvasH || 1080);
  else applyStageSize(1080, 1920);

  if (isFractal) {
    fractalRenderer.prewarm(activeBlueprint);
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.maxFolds} Folds · ${activeBlueprint.totalDuration.toFixed(1)}s Smooth Loop`;
    const previewT = isRenderMode
      ? 0
      : (activeBlueprint.tFoldEnd + activeBlueprint.tRevealEnd) * 0.5;
    renderAtTime(previewT);
    return;
  }

  if (isRings) {
    sourceStatus.textContent = `${activeBlueprint.name} · drop @ ${activeBlueprint.dropTime.toFixed(2)}s · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : activeBlueprint.previewT ?? 2.2;
    renderAtTime(previewT);
    return;
  }

  if (isMath) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.aspect} · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : activeBlueprint.totalDuration * 0.78;
    renderAtTime(previewT);
    return;
  }

  if (isCover) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.aspect} · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : Math.min(activeBlueprint.totalDuration * 0.45, 11.2);
    renderAtTime(previewT);
    return;
  }

  if (isExcel) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.aspect} · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : activeBlueprint.tPaintEnd * 0.55;
    renderAtTime(previewT);
    return;
  }

  if (isViral) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.aspect} · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : Math.min(2.5, activeBlueprint.totalDuration * 0.18);
    renderAtTime(previewT);
    return;
  }

  if (isOrig) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.aspect} · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : Math.min(3.0, activeBlueprint.totalDuration * 0.22);
    renderAtTime(previewT);
    return;
  }

  if (isNotely) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.onsetCount || 0} bounces · ${activeBlueprint.totalDuration.toFixed(1)}s`;
    const previewT = isRenderMode ? 0 : Math.min(2.2, activeBlueprint.totalDuration * 0.12);
    renderAtTime(previewT);
    return;
  }

  if (isChop) {
    sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.schedule?.totalCuts || 0} cuts · ${activeBlueprint.schedule?.finalPixels?.toLocaleString() || 0} px`;
    const previewT = isRenderMode ? 0 : Math.min(6.5, activeBlueprint.totalDuration * 0.28);
    renderAtTime(previewT);
    return;
  }

  // Update progress pill colors & bottom layer labels for Solo / Battle modes
  activeBlueprint.sections.forEach((sec, i) => {
    progFills[i].style.background = sec.color;
    layerItems[i].textContent = sec.letter;
  });

  stageTitle1.textContent = activeBlueprint.titleLine1;
  stageTitle2.textContent = activeBlueprint.titleLine2;
  stageBrand.textContent = activeBlueprint.brandName;
  outroAlbumTitle.textContent =
    activeBlueprint.mode === 'battle'
      ? `🏆 ${activeBlueprint.winnerName}`
      : activeBlueprint.shortName;
  outroAlbumArtist.textContent = activeBlueprint.brandName;
  sourceStatus.textContent = `${activeBlueprint.name} · ${activeBlueprint.bpm} BPM · ${activeBlueprint.keyName}`;
  inputTitle1.value = activeBlueprint.titleLine1;
  inputTitle2.value = activeBlueprint.titleLine2;
  inputBrand.value = activeBlueprint.brandName;

  drawOutroPortrait(activeBlueprint);

  // Preview final showdown/winner slot in studio mode, exact 0 in render mode
  const previewT = isRenderMode
    ? 0
    : activeBlueprint.sections[7].startTime + activeBlueprint.sectionSec * 0.78;
  renderAtTime(previewT);
}

export function renderAtTime(t) {
  const { totalDuration, musicDuration, sectionSec, sections, hookText, dropHookText } = activeBlueprint;
  currentTime = Math.max(0, Math.min(totalDuration, t));

  // Throttle sidebar DOM text/slider updates to ~15Hz while playing so 60/120Hz canvas stays 100% locked!
  if (!isRenderMode) {
    const nowMs = performance.now();
    if (!isPlaying || nowMs - lastDomSyncMs > 65) {
      lastDomSyncMs = nowMs;
      scrubber.value = currentTime.toFixed(2);
      timeDisplay.textContent = `${currentTime.toFixed(2).padStart(5, '0')} / ${totalDuration.toFixed(2)}s`;
    }
  }

  if (activeBlueprint.mode === 'fractal') {
    fractalRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'rings') {
    ringRenderer.renderAtTime(activeBlueprint, currentTime);
    if (!isRenderMode && ringUI) ringUI.drawWave(currentTime);
    return;
  }

  if (activeBlueprint.mode === 'math_explainer') {
    mathExplainerRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'track_cover') {
    trackCoverRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'excel_art') {
    excelArtRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'viral_lab') {
    viralLabRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'original_idea') {
    originalIdeasRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'notely_bounce') {
    notelyBounceRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'chop_pixels') {
    chopPixelsRenderer.renderAtTime(activeBlueprint, currentTime);
    return;
  }

  if (activeBlueprint.mode === 'live' || activeBlueprint.mode === 'arcade') {
    return;
  }

  const isOutro = currentTime >= musicDuration;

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

  const isBattle = activeBlueprint.mode === 'battle';
  const secIdx = Math.min(7, Math.max(0, Math.floor(currentTime / sectionSec)));
  const sec = sections[secIdx];

  if (sec.index === 7) {
    hookSubtitle.textContent = dropHookText;
    hookSubtitle.classList.add('drop-active');
  } else {
    hookSubtitle.textContent = hookText;
    hookSubtitle.classList.remove('drop-active');
  }

  if (lastRenderedSection !== sec.index) {
    lastRenderedSection = sec.index;
    functionLabel.textContent = isBattle ? sec.label : `function ${sec.index + 1} of 8`;
    viewportFrame.style.borderColor = `${sec.color}66`;
    renderLatex(formulaMain, sec.latex, sec.color);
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

  if (isBattle) {
    const a = activeBlueprint.countryA;
    const b = activeBlueprint.countryB;
    const battleReadout =
      sec.index === 7
        ? String.raw`\text{${a.name}: }${a.scores.total}\quad\text{vs}\quad\text{${b.name}: }${b.scores.total}`
        : String.raw`\text{${a.name} (Blue)} \;\text{vs}\; \text{${b.name} (Red)}`;
    if (lastReadoutLatex !== battleReadout) {
      lastReadoutLatex = battleReadout;
      renderLatex(formulaReadout, battleReadout);
    }
    battleRenderer.renderAtTime(activeBlueprint, currentTime);
  } else {
    const tel = getImageTelemetry(activeBlueprint, currentTime);
    if (lastReadoutLatex !== tel.readoutLatex) {
      lastReadoutLatex = tel.readoutLatex;
      renderLatex(formulaReadout, tel.readoutLatex);
    }
    epicycleViewport.renderAtTime(activeBlueprint, currentTime);
    signalGraph.renderAtTime(activeBlueprint, currentTime);
  }
}

// Audio Playback
function ensureAudio() {
  if (!audioCtx) {
    audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  }
  if (!audioBuffer && pcm) {
    audioBuffer = audioCtx.createBuffer(2, pcm.left.length, pcm.sampleRate);
    audioBuffer.copyToChannel(pcm.left, 0);
    audioBuffer.copyToChannel(pcm.right, 1);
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
  if (activeBlueprint.mode === 'live') {
    liveEngine.start();
    if (liveUI) liveUI.syncButton();
    return;
  }
  if (activeBlueprint.mode === 'arcade') {
    arcadeEngine.start();
    arcadeBtnToggle.textContent = '⏸ Stop Game';
    return;
  }
  ensureAudio();
  if (audioCtx.state === 'suspended') await audioCtx.resume();
  stopAudio();
  if (currentTime >= activeBlueprint.totalDuration - 0.15) currentTime = 0;

  activeSource = audioCtx.createBufferSource();
  activeSource.buffer = audioBuffer;
  activeSource.connect(audioCtx.destination);
  playStartOffset = currentTime;
  playStartPerfMs = performance.now();
  lastTickPerfMs = playStartPerfMs;
  activeSource.start(0, playStartOffset);
  isPlaying = true;
  btnPlay.textContent = '⏸ Pause';
}

function seekTo(t) {
  const wasPlaying = isPlaying;
  stopAudio();
  renderAtTime(t);
  if (wasPlaying) startAudio();
}

// World Countries SVG Selector (~200 countries from /countries.js)
const WORLD_COUNTRIES = Array.isArray(window.WORLD_COUNTRIES) ? window.WORLD_COUNTRIES : [];
const countryContourCache = new Map();

function populateCountrySelect(filter = '') {
  const q = filter.trim().toLowerCase();
  const list = q
    ? WORLD_COUNTRIES.filter(
        (c) =>
          (c.nameEn && c.nameEn.toLowerCase().includes(q)) ||
          (c.name && c.name.toLowerCase().includes(q)) ||
          (c.iso && c.iso.toLowerCase().includes(q))
      )
    : WORLD_COUNTRIES;

  selectCountry.innerHTML = '';
  const placeholder = document.createElement('option');
  placeholder.value = '';
  placeholder.textContent = q
    ? `Select from ${list.length} matching countries...`
    : `Choose a country (${WORLD_COUNTRIES.length} SVG maps)...`;
  selectCountry.appendChild(placeholder);

  list.forEach((c) => {
    const opt = document.createElement('option');
    opt.value = c.iso;
    opt.textContent = `${c.nameEn || c.name} (${c.iso})`;
    selectCountry.appendChild(opt);
  });
}

function loadCountryByIso(iso) {
  const country = WORLD_COUNTRIES.find((c) => c.iso === iso);
  if (!country) return;
  stopAudio();
  const displayName = country.nameEn || country.name;
  sourceStatus.textContent = `⏳ Turning ${displayName} border SVG into 220 Fourier epicycles...`;

  let contour = countryContourCache.get(country.iso);
  if (!contour) {
    const svgText = `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><path d="${country.d}"/></svg>`;
    contour = extractContourFromSvgText(svgText, 512);
    countryContourCache.set(country.iso, contour);
  }

  // Deterministic unique BPM & musical key per country ISO code
  const hash = country.iso.split('').reduce((acc, ch) => acc * 31 + ch.charCodeAt(0), 7);
  const bpm = 118 + (hash % 24);
  const rootChoices = [48, 50, 52, 53, 54, 55, 57, 59];
  const rootNames = ['C', 'D', 'E', 'F', 'F#', 'G', 'A', 'B'];
  const kIdx = hash % rootChoices.length;

  const bp = createImageMusicBlueprint({
    id: country.id,
    name: `🌍 ${displayName} (${country.iso})`,
    shortName: displayName,
    brandName: inputBrand.value.trim() || 'FourierSound',
    bpm,
    keyName: `${rootNames[kIdx]} minor`,
    rootMidi: rootChoices[kIdx],
    rawPoints: contour,
  });

  presetBtnEls.forEach((el) => el.classList.remove('active'));
  selectCountry.value = country.iso;
  loadBlueprint(bp);
}

if (WORLD_COUNTRIES.length > 0) {
  populateCountrySelect();
  inputCountrySearch.addEventListener('input', (e) => populateCountrySelect(e.target.value));
  selectCountry.addEventListener('change', (e) => {
    if (e.target.value) loadCountryByIso(e.target.value);
  });
  btnRandomCountry.addEventListener('click', () => {
    const pick = WORLD_COUNTRIES[Math.floor(Math.random() * WORLD_COUNTRIES.length)];
    if (pick) loadCountryByIso(pick.iso);
  });
  countryChips.forEach((chip) => {
    chip.addEventListener('click', () => loadCountryByIso(chip.dataset.iso));
  });

  // Populate Battle VS dropdowns with BOTH ⭐ Celebrities (12) AND 🌍 World Countries (211)
  [selectBattleA, selectBattleB].forEach((sel) => {
    const grpPeople = document.createElement('optgroup');
    grpPeople.label = '⭐ Celebrities & Icons';
    SVG_PORTRAITS.forEach((p) => {
      const opt = document.createElement('option');
      opt.value = `person:${p.id}`;
      opt.textContent = `${p.emoji} ${p.name}`;
      grpPeople.appendChild(opt);
    });
    sel.appendChild(grpPeople);

    const grpCountries = document.createElement('optgroup');
    grpCountries.label = '🌍 World Countries';
    WORLD_COUNTRIES.forEach((c) => {
      const opt = document.createElement('option');
      opt.value = `country:${c.iso}`;
      opt.textContent = `${c.nameEn || c.name} (${c.iso})`;
      grpCountries.appendChild(opt);
    });
    sel.appendChild(grpCountries);
  });
  selectBattleA.value = 'person:cristiano_ronaldo';
  selectBattleB.value = 'person:lionel_messi';
}

function getCountryContourCached(country) {
  let contour = countryContourCache.get(country.iso);
  if (!contour) {
    const svgText = `<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><path d="${country.d}"/></svg>`;
    contour = extractContourFromSvgText(svgText, 512);
    countryContourCache.set(country.iso, contour);
  }
  return contour;
}

async function resolveBattleContender(val) {
  if (val && val.startsWith('person:')) {
    const id = val.slice('person:'.length);
    const p = SVG_PORTRAITS.find((x) => x.id === id) || SVG_PORTRAITS[0];
    let contour = svgCache.get(p.id);
    if (!contour) {
      const resp = await fetch(p.file);
      if (!resp.ok) throw new Error(`Failed to load ${p.file}`);
      const svgText = await resp.text();
      contour = extractContourFromSvgText(svgText, 512);
      svgCache.set(p.id, contour);
    }
    return {
      meta: { id: p.id, name: p.name, nameEn: p.shortName, iso: p.id.toUpperCase() },
      contour,
    };
  }
  const iso = val && val.startsWith('country:') ? val.slice('country:'.length) : val;
  const c = WORLD_COUNTRIES.find((x) => x.iso === iso) || WORLD_COUNTRIES[0];
  return { meta: c, contour: getCountryContourCached(c) };
}

async function startCountryBattle(valA, valB) {
  stopAudio();
  sourceStatus.textContent = '⏳ Loading Battle contenders & synthesizing duel...';
  try {
    const [a, b] = await Promise.all([
      resolveBattleContender(valA),
      resolveBattleContender(valB),
    ]);
    selectBattleA.value = valA;
    selectBattleB.value = valB;
    const battleBp = createCountryBattleBlueprint({
      countryA: a.meta,
      contourA: a.contour,
      countryB: b.meta,
      contourB: b.contour,
      brandName: inputBrand.value.trim() || 'FourierSound',
      bpm: 132,
      pace: getCurrentPace(),
    });
    loadBlueprint(battleBp);
  } catch (err) {
    console.error(err);
    sourceStatus.textContent = `❌ Battle load failed: ${err.message}`;
  }
}

function setActiveTab(tab) {
  stopAllAudioAndEngines();
  tabSolo.classList.toggle('active', tab === 'solo');
  tabBattle.classList.toggle('active', tab === 'battle');
  tabFractal.classList.toggle('active', tab === 'fractal');
  tabRings.classList.toggle('active', tab === 'rings');
  tabMath.classList.toggle('active', tab === 'math');
  tabCover.classList.toggle('active', tab === 'cover');
  tabLive.classList.toggle('active', tab === 'live');
  tabExcel.classList.toggle('active', tab === 'excel');
  tabViral.classList.toggle('active', tab === 'viral');
  tabOriginals.classList.toggle('active', tab === 'originals');
  tabNotely.classList.toggle('active', tab === 'notely');
  tabChop.classList.toggle('active', tab === 'chop');
  tabArcade.classList.toggle('active', tab === 'arcade');
  soloPanels.classList.toggle('hidden', tab !== 'solo');
  battlePanel.classList.toggle('hidden', tab !== 'battle');
  fractalPanel.classList.toggle('hidden', tab !== 'fractal');
  ringPanel.classList.toggle('hidden', tab !== 'rings');
  mathPanel.classList.toggle('hidden', tab !== 'math');
  coverPanel.classList.toggle('hidden', tab !== 'cover');
  livePanel.classList.toggle('hidden', tab !== 'live');
  excelPanel.classList.toggle('hidden', tab !== 'excel');
  viralPanel.classList.toggle('hidden', tab !== 'viral');
  originalsPanel.classList.toggle('hidden', tab !== 'originals');
  notelyPanel.classList.toggle('hidden', tab !== 'notely');
  chopPanel.classList.toggle('hidden', tab !== 'chop');
  arcadePanel.classList.toggle('hidden', tab !== 'arcade');
  const isLiveTab = tab === 'live' || tab === 'arcade';
  const isSoloOrBattle = tab === 'solo' || tab === 'battle';
  if (sectionButtonsEl?.parentElement) sectionButtonsEl.parentElement.classList.toggle('hidden', !isSoloOrBattle);
  if (inputTitle1?.closest('.text-edit-box')) inputTitle1.closest('.text-edit-box').classList.toggle('hidden', !isSoloOrBattle);
  if (btnDownloadWav) btnDownloadWav.classList.toggle('hidden', isLiveTab);
  if (btnExportMp4?.closest('.mp4-box')) btnExportMp4.closest('.mp4-box').classList.toggle('hidden', isLiveTab);
  if (tab !== 'live' && liveEngine.isRunning) {
    liveEngine.stop();
    if (liveUI) liveUI.syncButton();
  }
  if (tab !== 'arcade' && arcadeEngine.isRunning) {
    arcadeEngine.stop();
    arcadeBtnToggle.textContent = '▶ Start Game';
  }
}

function rebuildTrackCover(autoPhrase = false) {
  const bp = createTrackCoverBlueprint({
    trackName: coverName.value.trim() || 'hardtekk',
    subtitle: coverSubtitle.value.trim(),
    brandName: coverBrand.value.trim() || 'sound.labs8',
    countryIso: coverCountryIso,
    customAudio: coverCustomAudio,
    audioMode: coverAudioMode.value,
    aspect: coverAspect.value,
    theme: coverTheme.value,
    phraseSec: autoPhrase ? null : parseFloat(coverPhrase.value) || null,
  });
  coverPhrase.value = String(bp.phraseSec);
  loadBlueprint(bp);
}

function applyMathPreset(p) {
  mathTitle.value = p.title;
  mathExpr.value = p.expr;
  mathXMin.value = String(p.xMin);
  mathXMax.value = String(p.xMax);
  mathTheme.value = p.theme;
  mathSteps.value = p.steps.join('\n');
}

function rebuildMathExplainer() {
  const bp = createMathExplainerBlueprint({
    title: mathTitle.value.trim() || 'Math Explainer',
    expr: mathExpr.value.trim() || '2*t - 2',
    xMin: parseFloat(mathXMin.value),
    xMax: parseFloat(mathXMax.value),
    steps: mathSteps.value.split('\n').map((s) => s.trim()).filter(Boolean),
    aspect: mathAspect.value,
    theme: mathTheme.value,
    duration: parseFloat(mathDur.value) || 12,
  });
  loadBlueprint(bp);
}

MATH_PRESETS.forEach((p, idx) => {
  const b = document.createElement('button');
  b.className = 'fractal-jump';
  b.type = 'button';
  b.textContent = p.label;
  b.addEventListener('click', () => {
    applyMathPreset(p);
    rebuildMathExplainer();
  });
  mathPresetRow.appendChild(b);
  if (idx === 0) applyMathPreset(p);
});

function rebuildRings(opts) {
  if (ringUI) ringUI.rebuild(opts);
}

// Populate Fractal Fold dropdown
FRACTAL_TYPES.forEach((f) => {
  const opt = document.createElement('option');
  opt.value = f.id;
  opt.textContent = f.name;
  selectFractal.appendChild(opt);
});

function rebuildFractal() {
  const def = FRACTAL_TYPES.find((f) => f.id === selectFractal.value) || FRACTAL_TYPES[0];
  rangeFolds.min = String(def.minFolds);
  rangeFolds.max = String(def.maxFolds);
  let n = Number(rangeFolds.value);
  if (n < def.minFolds || n > def.maxFolds) {
    n = def.maxFoldsDefault;
    rangeFolds.value = String(n);
  }
  labelFolds.textContent = String(n);
  const bp = createFractalBlueprint({
    fractalId: def.id,
    maxFolds: n,
    theme: selectFractalTheme.value,
    partBadge: inputPartBadge.value.trim() || 'PART 2',
    brandName: inputBrand.value.trim() || '@FourierSound',
    pace: getCurrentPace(),
  });
  loadBlueprint(bp);
}

selectPace.addEventListener('change', () => {
  const pace = getCurrentPace();
  if (activeBlueprint.mode === 'fractal') {
    rebuildFractal();
  } else if (activeBlueprint.mode === 'rings') {
    rebuildRings();
  } else if (activeBlueprint.mode === 'battle') {
    startCountryBattle(selectBattleA.value, selectBattleB.value);
  } else if (activeBlueprint.mode === 'track_cover' || activeBlueprint.mode === 'math_explainer' || activeBlueprint.mode === 'excel_art' || activeBlueprint.mode === 'viral_lab' || activeBlueprint.mode === 'original_idea' || activeBlueprint.mode === 'notely_bounce' || activeBlueprint.mode === 'chop_pixels' || activeBlueprint.mode === 'live' || activeBlueprint.mode === 'arcade') {
    return;
  } else {
    // Re-scale active Solo blueprint cleanly without losing custom uploaded/text contours
    const bp = createImageMusicBlueprint({
      ...activeBlueprint,
      pace,
      rawPoints: activeBlueprint.contour,
    });
    bp.titleLine1 = activeBlueprint.titleLine1;
    bp.titleLine2 = activeBlueprint.titleLine2;
    bp.hookText = activeBlueprint.hookText;
    bp.melodyDigits = activeBlueprint.melodyDigits;
    bp.melodyHz = activeBlueprint.melodyHz;
    bp.melodyLabels = activeBlueprint.melodyLabels;
    bp.dropDigits = activeBlueprint.dropDigits;
    bp.dropHz = activeBlueprint.dropHz;
    bp.dropLabels = activeBlueprint.dropLabels;
    loadBlueprint(bp);
  }
});

selectFractal.addEventListener('change', () => {
  const def = FRACTAL_TYPES.find((f) => f.id === selectFractal.value) || FRACTAL_TYPES[0];
  rangeFolds.value = String(def.maxFoldsDefault);
  rebuildFractal();
});
btnRandomFractal.addEventListener('click', () => {
  const pick = FRACTAL_TYPES[Math.floor(Math.random() * FRACTAL_TYPES.length)];
  selectFractal.value = pick.id;
  rangeFolds.value = String(pick.maxFoldsDefault);
  rebuildFractal();
});
rangeFolds.addEventListener('input', () => {
  labelFolds.textContent = rangeFolds.value;
});
rangeFolds.addEventListener('change', rebuildFractal);
selectFractalTheme.addEventListener('change', rebuildFractal);
inputPartBadge.addEventListener('input', () => {
  if (activeBlueprint.mode === 'fractal') {
    activeBlueprint.partBadge = inputPartBadge.value;
    renderAtTime(currentTime);
  }
});
fractalJumpBtns.forEach((btn) => {
  btn.addEventListener('click', () => {
    if (activeBlueprint.mode !== 'fractal') return;
    const bp = activeBlueprint;
    const foldSpan = bp.tFoldEnd - bp.tIntroEnd;
    const phase = btn.dataset.phase;
    let targetT = 0;
    if (phase === 'intro') targetT = bp.tIntroEnd * 0.45;
    else if (phase === 'fold3') targetT = bp.tIntroEnd + (2.35 / Math.max(1, bp.maxFolds - 1)) * foldSpan;
    else if (phase === 'fold9') targetT = bp.tIntroEnd + (8.3 / Math.max(1, bp.maxFolds - 1)) * foldSpan;
    else if (phase === 'reveal') targetT = (bp.tFoldEnd + bp.tRevealEnd) * 0.5;
    else if (phase === 'unfold') targetT = bp.tRevealEnd + (bp.tUnfoldEnd - bp.tRevealEnd) * 0.72;
    seekTo(targetT);
  });
});

tabSolo.addEventListener('click', () => {
  setActiveTab('solo');
  if (activeBlueprint.mode !== 'solo' && activeBlueprint.mode !== 'image' && activeBlueprint.mode !== 'text') {
    loadSvgPortraitPreset(SVG_PORTRAITS[0], presetBtnEls[0]);
  }
});

tabBattle.addEventListener('click', () => {
  setActiveTab('battle');
  if (activeBlueprint.mode !== 'battle') {
    startCountryBattle(
      selectBattleA.value || 'person:cristiano_ronaldo',
      selectBattleB.value || 'person:lionel_messi'
    );
  }
});

tabFractal.addEventListener('click', () => {
  setActiveTab('fractal');
  if (activeBlueprint.mode !== 'fractal') {
    rebuildFractal();
  }
});

tabRings.addEventListener('click', () => {
  setActiveTab('rings');
  if (activeBlueprint.mode !== 'rings') {
    rebuildRings();
  }
});

tabMath.addEventListener('click', () => {
  setActiveTab('math');
  if (activeBlueprint.mode !== 'math_explainer') {
    rebuildMathExplainer();
  }
});

btnMathApply.addEventListener('click', rebuildMathExplainer);
mathAspect.addEventListener('change', rebuildMathExplainer);
mathTheme.addEventListener('change', rebuildMathExplainer);

tabCover.addEventListener('click', () => {
  setActiveTab('cover');
  if (activeBlueprint.mode !== 'track_cover') {
    rebuildTrackCover();
  }
});

function enterInteractiveLiveMode() {
  setActiveTab('live');
  activeBlueprint = { mode: 'live', totalDuration: 60, shortName: 'interactive-live' };
  pcm = null;
  audioBuffer = null;
  fractalCanvas.classList.remove('hidden');
  mathExplainerOverlay.classList.add('hidden');
  applyStageSize(1080, 1920);
  sourceStatus.textContent = '📡 Interactive Live · Type Your Name → Hear It as Music (9:16 OBS Ready)';
  liveEngine.render();
}

tabLive.addEventListener('click', enterInteractiveLiveMode);

async function rebuildExcelArt(resampleFile = false) {
  const gSize = Number(excelGrid.value) || 56;
  if (resampleFile && excelCustomFile) {
    excelImgLabel.textContent = `⏳ Sampling ${excelCustomFile.name} (${gSize}×${gSize})...`;
    excelCustomGrid = await extractPixelGridFromImageFile(excelCustomFile, gSize);
    excelImgLabel.textContent = `✅ Image: ${excelCustomFile.name} (${excelCustomGrid.cols}×${excelCustomGrid.rows})`;
  }
  const bp = createExcelArtBlueprint({
    title: excelTitle.value.trim() || 'PixelArt',
    presetId: excelActivePreset,
    customGrid: excelCustomGrid,
    gridSize: gSize,
    drawStyle: excelStyle.value,
    aspect: excelAspect.value,
    duration: parseFloat(excelDur.value) || 16,
  });
  loadBlueprint(bp);
}

tabExcel.addEventListener('click', () => {
  setActiveTab('excel');
  if (activeBlueprint.mode !== 'excel_art') {
    rebuildExcelArt(false);
  }
});

excelImgUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    excelCustomFile = file;
    excelTitle.value = file.name.replace(/\.[^.]+$/, '').slice(0, 24);
    await rebuildExcelArt(true);
  } catch (err) {
    console.error(err);
    excelImgLabel.textContent = `❌ ${err.message}`;
  }
});

excelPresetChips.forEach((btn) => {
  btn.addEventListener('click', () => {
    excelCustomFile = null;
    excelCustomGrid = null;
    excelActivePreset = btn.dataset.preset || 'morocco';
    excelTitle.value = btn.textContent.replace(/^[^\w]+/, '').trim() || 'PixelArt';
    excelImgLabel.textContent = '🖼️ Upload Any Image (PNG / JPG / SVG) — or pick preset';
    rebuildExcelArt(false);
  });
});

btnExcelApply.addEventListener('click', () => rebuildExcelArt(Boolean(excelCustomFile)));
excelGrid.addEventListener('change', () => rebuildExcelArt(Boolean(excelCustomFile)));
excelStyle.addEventListener('change', () => rebuildExcelArt(false));
excelAspect.addEventListener('change', () => rebuildExcelArt(false));

btnExcelDownload.addEventListener('click', () => {
  if (activeBlueprint.mode !== 'excel_art') return;
  const blob = buildExcelWorkbookBlob(activeBlueprint);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${activeBlueprint.shortName || 'excel-art'}.xls`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

// Populate Viral Lab (10 Modes)
VIRAL_LAB_MODES.forEach((m) => {
  const opt = document.createElement('option');
  opt.value = m.id;
  opt.textContent = m.label;
  viralModeSelect.appendChild(opt);
});

function rebuildViralLab() {
  const bp = createViralLabBlueprint({
    modeId: viralModeSelect.value || 'pendulum_wave',
    title: viralTitle.value.trim() || 'Morocco',
    customGrid: viralCustomGrid,
    aspect: viralAspect.value,
    duration: parseFloat(viralDur.value) || 16,
  });
  loadBlueprint(bp);
}

tabViral.addEventListener('click', () => {
  setActiveTab('viral');
  if (activeBlueprint.mode !== 'viral_lab') rebuildViralLab();
});
btnViralApply.addEventListener('click', rebuildViralLab);
viralModeSelect.addEventListener('change', rebuildViralLab);
viralAspect.addEventListener('change', rebuildViralLab);

viralImgUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    viralImgLabel.textContent = `⏳ Loading ${file.name}...`;
    viralCustomGrid = await extractPixelGridFromImageFile(file, 36);
    viralTitle.value = file.name.replace(/\.[^.]+$/, '').slice(0, 22);
    viralImgLabel.textContent = `✅ Image: ${file.name}`;
    rebuildViralLab();
  } catch (err) {
    viralImgLabel.textContent = `❌ ${err.message}`;
  }
});

// Populate Pro Series (Batch 1: 5 Flagship Customizable Engines)
ORIGINAL_IDEAS_MODES.forEach((m) => {
  const opt = document.createElement('option');
  opt.value = m.id;
  opt.textContent = m.label;
  origModeSelect.appendChild(opt);
});

let origEpisodeSeed = 42;
const origEngineConfig = {
  melody: 'interstellar',
  ballCount: 1,
  mazeLayout: 'plinko',
  gravity: 1.0,
  fighterCount: 4,
  bladeStyle: 'saw',
  shrinkRate: 1.0,
  material: 'crystal',
  targetHz: 880,
  breakRatio: 0.68,
  planetCount: 14,
  ratioRule: 'linear',
  startSides: 3,
  maxSides: 28,
  speedMul: 1.045,
  voronoiCount: 6,
  voronoiShape: 'circle',
  voronoiSpeed: 1.0,
  trackSet: 'classic',
  sandPreset: 'morocco',
  swarmCount: 1400,
  swarmChaos: 1.0,
  wellCount: 4,
  armCount: 4,
  pendulumRatio: 'sacred',
  inkMode: 'gold',
  maxBounces: 96,
  chamberShape: 'octagon',
  beamMode: 'prism',
  terrainHeight: 1.1,
  cameraMode: 'jet',
  seedWord: 'MOROCCO',
  ruleSet: 'life',
  raceDataset: 'football',
};

function renderOrigCustomControls(ideaId) {
  const usesPhoto = ideaId === 'sand_hourglass' || ideaId === 'swarm_morph';
  if (origImgWrap) origImgWrap.classList.toggle('hidden', !usesPhoto);
  if (btnOrigClearImg) btnOrigClearImg.classList.toggle('hidden', !origCustomGrid);
  const melodyOpts = Object.entries(MELODY_PRESETS)
    .map(([k, v]) => `<option value="${k}" ${origEngineConfig.melody === k ? 'selected' : ''}>${v.label}</option>`)
    .join('');

  if (ideaId === 'pinball_composer') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-layout" class="select-input">
          <option value="plinko" ${origEngineConfig.mazeLayout === 'plinko' ? 'selected' : ''}>🔷 Plinko Matrix</option>
          <option value="funnel" ${origEngineConfig.mazeLayout === 'funnel' ? 'selected' : ''}>🔻 Neon Funnel</option>
          <option value="spiral" ${origEngineConfig.mazeLayout === 'spiral' ? 'selected' : ''}>🌀 Spiral Flip</option>
        </select>
        <select id="cfg-balls" class="select-input">
          <option value="1" ${Number(origEngineConfig.ballCount) === 1 ? 'selected' : ''}>🔵 1 Solo Ball</option>
          <option value="2" ${Number(origEngineConfig.ballCount) === 2 ? 'selected' : ''}>⚔️ 2 Dueling Balls</option>
        </select>
      </div>
      <label class="mini-label">Gravity: <strong id="cfg-grav-val">${origEngineConfig.gravity.toFixed(1)}x</strong>
        <input id="cfg-gravity" type="range" min="0.6" max="1.6" step="0.1" value="${origEngineConfig.gravity}" />
      </label>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-layout').onchange = (e) => { origEngineConfig.mazeLayout = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-balls').onchange = (e) => { origEngineConfig.ballCount = Number(e.target.value); rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-gravity').oninput = (e) => {
      origEngineConfig.gravity = parseFloat(e.target.value);
      origCustomControls.querySelector('#cfg-grav-val').textContent = `${origEngineConfig.gravity.toFixed(1)}x`;
    };
    origCustomControls.querySelector('#cfg-gravity').onchange = rebuildOriginalIdea;
  } else if (ideaId === 'blade_arena') {
    origCustomControls.innerHTML = `
      <div class="fractal-row-2">
        <select id="cfg-fighters" class="select-input">
          ${[2, 3, 4, 5, 6].map((n) => `<option value="${n}" ${origEngineConfig.fighterCount === n ? 'selected' : ''}>⚔️ ${n} Country Blades</option>`).join('')}
        </select>
        <select id="cfg-blade" class="select-input">
          <option value="saw" ${origEngineConfig.bladeStyle === 'saw' ? 'selected' : ''}>⚙️ Saw Blade</option>
          <option value="star" ${origEngineConfig.bladeStyle === 'star' ? 'selected' : ''}>⭐ Ninja Star</option>
          <option value="scythe" ${origEngineConfig.bladeStyle === 'scythe' ? 'selected' : ''}>🌙 Twin Scythe</option>
          <option value="shield" ${origEngineConfig.bladeStyle === 'shield' ? 'selected' : ''}>🛡️ Heavy Shield</option>
        </select>
      </div>
      <label class="mini-label">Arena Shrink Speed: <strong id="cfg-shrink-val">${origEngineConfig.shrinkRate.toFixed(1)}x</strong>
        <input id="cfg-shrink" type="range" min="0.5" max="1.6" step="0.1" value="${origEngineConfig.shrinkRate}" />
      </label>
    `;
    origCustomControls.querySelector('#cfg-fighters').onchange = (e) => { origEngineConfig.fighterCount = Number(e.target.value); rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-blade').onchange = (e) => { origEngineConfig.bladeStyle = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-shrink').oninput = (e) => {
      origEngineConfig.shrinkRate = parseFloat(e.target.value);
      origCustomControls.querySelector('#cfg-shrink-val').textContent = `${origEngineConfig.shrinkRate.toFixed(1)}x`;
    };
    origCustomControls.querySelector('#cfg-shrink').onchange = rebuildOriginalIdea;
  } else if (ideaId === 'glass_shatter') {
    origCustomControls.innerHTML = `
      <div class="fractal-row-2">
        <select id="cfg-mat" class="select-input">
          <option value="crystal" ${origEngineConfig.material === 'crystal' ? 'selected' : ''}>💎 Crystal Glass</option>
          <option value="ice" ${origEngineConfig.material === 'ice' ? 'selected' : ''}>❄️ Neon Ice</option>
          <option value="gold" ${origEngineConfig.material === 'gold' ? 'selected' : ''}>✨ Molten Gold</option>
          <option value="obsidian" ${origEngineConfig.material === 'obsidian' ? 'selected' : ''}>🔮 Obsidian Prism</option>
        </select>
        <input id="cfg-hz" class="text-input" type="number" min="360" max="1600" step="20" value="${origEngineConfig.targetHz}" title="Resonant Break Hz" />
      </div>
      <label class="mini-label">Shatter Moment: <strong id="cfg-break-val">${Math.round(origEngineConfig.breakRatio * 100)}%</strong>
        <input id="cfg-break" type="range" min="0.45" max="0.85" step="0.05" value="${origEngineConfig.breakRatio}" />
      </label>
    `;
    origCustomControls.querySelector('#cfg-mat').onchange = (e) => { origEngineConfig.material = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-hz').onchange = (e) => { origEngineConfig.targetHz = Number(e.target.value) || 880; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-break').oninput = (e) => {
      origEngineConfig.breakRatio = parseFloat(e.target.value);
      origCustomControls.querySelector('#cfg-break-val').textContent = `${Math.round(origEngineConfig.breakRatio * 100)}%`;
    };
    origCustomControls.querySelector('#cfg-break').onchange = rebuildOriginalIdea;
  } else if (ideaId === 'polyrhythm_planetarium') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-ratio" class="select-input">
          <option value="linear" ${origEngineConfig.ratioRule === 'linear' ? 'selected' : ''}>🌀 Linear Spiral Wave</option>
          <option value="harmonic" ${origEngineConfig.ratioRule === 'harmonic' ? 'selected' : ''}>🎼 Harmonic Series</option>
          <option value="prime" ${origEngineConfig.ratioRule === 'prime' ? 'selected' : ''}>🔢 Prime Ratios</option>
          <option value="fibonacci" ${origEngineConfig.ratioRule === 'fibonacci' ? 'selected' : ''}>🐚 Fibonacci Orbits</option>
        </select>
        <input id="cfg-planets" class="text-input" type="number" min="6" max="24" step="1" value="${origEngineConfig.planetCount}" title="Planet Count" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-ratio').onchange = (e) => { origEngineConfig.ratioRule = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-planets').onchange = (e) => { origEngineConfig.planetCount = Number(e.target.value) || 14; rebuildOriginalIdea(); };
  } else if (ideaId === 'polygon_escape') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-balls" class="select-input">
          <option value="1" ${Number(origEngineConfig.ballCount) === 1 ? 'selected' : ''}>🔵 Solo Escape</option>
          <option value="2" ${Number(origEngineConfig.ballCount) === 2 ? 'selected' : ''}>⚔️ 2-Ball VS</option>
        </select>
        <input id="cfg-maxsides" class="text-input" type="number" min="12" max="50" step="2" value="${origEngineConfig.maxSides}" title="Shatter Sides" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-balls').onchange = (e) => { origEngineConfig.ballCount = Number(e.target.value); rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-maxsides').onchange = (e) => { origEngineConfig.maxSides = Number(e.target.value) || 28; rebuildOriginalIdea(); };
  } else if (ideaId === 'voronoi_war') {
    origCustomControls.innerHTML = `
      <div class="fractal-row-2">
        <select id="cfg-vcount" class="select-input">
          ${[2, 4, 6, 8].map((n) => `<option value="${n}" ${origEngineConfig.voronoiCount === n ? 'selected' : ''}>🗺️ ${n} Countries</option>`).join('')}
        </select>
        <select id="cfg-vshape" class="select-input">
          <option value="circle" ${origEngineConfig.voronoiShape === 'circle' ? 'selected' : ''}>⭕ Circle Arena</option>
          <option value="storm" ${origEngineConfig.voronoiShape === 'storm' ? 'selected' : ''}>🌪️ Shrinking Storm</option>
          <option value="square" ${origEngineConfig.voronoiShape === 'square' ? 'selected' : ''}>⬜ Square Map</option>
        </select>
      </div>
    `;
    origCustomControls.querySelector('#cfg-vcount').onchange = (e) => { origEngineConfig.voronoiCount = Number(e.target.value); rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-vshape').onchange = (e) => { origEngineConfig.voronoiShape = e.target.value; rebuildOriginalIdea(); };
  } else if (ideaId === 'curve_racer') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-track" class="select-input">
          <option value="classic" ${origEngineConfig.trackSet === 'classic' ? 'selected' : ''}>📐 Classic Brachistochrone</option>
          <option value="chaos" ${origEngineConfig.trackSet === 'chaos' ? 'selected' : ''}>🔥 Cliff Drop Challenge</option>
        </select>
        <input id="cfg-grav" class="text-input" type="number" min="0.6" max="1.8" step="0.1" value="${origEngineConfig.gravity}" title="Gravity" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-track').onchange = (e) => { origEngineConfig.trackSet = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-grav').onchange = (e) => { origEngineConfig.gravity = parseFloat(e.target.value) || 1.0; rebuildOriginalIdea(); };
  } else if (ideaId === 'sand_hourglass') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <select id="cfg-sand" class="select-input">
        <option value="morocco" ${origEngineConfig.sandPreset === 'morocco' ? 'selected' : ''}>🇲🇦 Morocco Flag</option>
        <option value="heart" ${origEngineConfig.sandPreset === 'heart' ? 'selected' : ''}>❤️ Neon Heart</option>
        <option value="sunset" ${origEngineConfig.sandPreset === 'sunset' ? 'selected' : ''}>🌅 Sunset</option>
        <option value="prism" ${origEngineConfig.sandPreset === 'prism' ? 'selected' : ''}>🌈 Prism</option>
      </select>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-sand').onchange = (e) => { origEngineConfig.sandPreset = e.target.value; rebuildOriginalIdea(); };
  } else if (ideaId === 'swarm_morph') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <input id="cfg-swarm" class="text-input" type="number" min="800" max="2400" step="200" value="${origEngineConfig.swarmCount}" title="Firefly Count" />
        <input id="cfg-chaos" class="text-input" type="number" min="0.4" max="1.8" step="0.2" value="${origEngineConfig.swarmChaos}" title="Swirl Chaos" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-swarm').onchange = (e) => { origEngineConfig.swarmCount = Number(e.target.value) || 1400; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-chaos').onchange = (e) => { origEngineConfig.swarmChaos = parseFloat(e.target.value) || 1.0; rebuildOriginalIdea(); };
  } else if (ideaId === 'gravity_sniper') {
    origCustomControls.innerHTML = `
      <div class="fractal-row-2">
        <select id="cfg-wells" class="select-input">
          ${[3, 4, 5, 6].map((n) => `<option value="${n}" ${origEngineConfig.wellCount === n ? 'selected' : ''}>🪐 ${n} Gravity Wells</option>`).join('')}
        </select>
        <input id="cfg-grav" class="text-input" type="number" min="0.7" max="1.6" step="0.1" value="${origEngineConfig.gravity}" title="Gravity Pull" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-wells').onchange = (e) => { origEngineConfig.wellCount = Number(e.target.value); rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-grav').onchange = (e) => { origEngineConfig.gravity = parseFloat(e.target.value) || 1.0; rebuildOriginalIdea(); };
  } else if (ideaId === 'pendulum_sculptor') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-pratio" class="select-input">
          <option value="sacred" ${origEngineConfig.pendulumRatio === 'sacred' ? 'selected' : ''}>✨ Sacred 1:3:5:7</option>
          <option value="rose" ${origEngineConfig.pendulumRatio === 'rose' ? 'selected' : ''}>🌹 Rose 1:4:6:9</option>
          <option value="fibonacci" ${origEngineConfig.pendulumRatio === 'fibonacci' ? 'selected' : ''}>🐚 Fibonacci</option>
          <option value="star" ${origEngineConfig.pendulumRatio === 'star' ? 'selected' : ''}>⭐ Star 2:5:7:10</option>
        </select>
        <select id="cfg-ink" class="select-input">
          <option value="gold" ${origEngineConfig.inkMode === 'gold' ? 'selected' : ''}>✨ Gold Silk</option>
          <option value="prism" ${origEngineConfig.inkMode === 'prism' ? 'selected' : ''}>🌈 Prism Ink</option>
          <option value="cyber" ${origEngineConfig.inkMode === 'cyber' ? 'selected' : ''}>🌌 Cyber Neon</option>
        </select>
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-pratio').onchange = (e) => { origEngineConfig.pendulumRatio = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-ink').onchange = (e) => { origEngineConfig.inkMode = e.target.value; rebuildOriginalIdea(); };
  } else if (ideaId === 'laser_chamber') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-chamber" class="select-input">
          <option value="octagon" ${origEngineConfig.chamberShape === 'octagon' ? 'selected' : ''}>⬡ Octagon Mirror</option>
          <option value="hexagon" ${origEngineConfig.chamberShape === 'hexagon' ? 'selected' : ''}>⬢ Hexagon Mirror</option>
          <option value="pentagon" ${origEngineConfig.chamberShape === 'pentagon' ? 'selected' : ''}>⬠ Pentagon Mirror</option>
          <option value="circle" ${origEngineConfig.chamberShape === 'circle' ? 'selected' : ''}>⭕ Circle Mirror</option>
        </select>
        <input id="cfg-bounces" class="text-input" type="number" min="40" max="180" step="10" value="${origEngineConfig.maxBounces}" title="Laser Bounces" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-chamber').onchange = (e) => { origEngineConfig.chamberShape = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-bounces').onchange = (e) => { origEngineConfig.maxBounces = Number(e.target.value) || 96; rebuildOriginalIdea(); };
  } else if (ideaId === 'audio_canyon') {
    origCustomControls.innerHTML = `
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
      <div class="fractal-row-2">
        <select id="cfg-cam" class="select-input">
          <option value="jet" ${origEngineConfig.cameraMode === 'jet' ? 'selected' : ''}>✈️ Jet Flyover</option>
          <option value="orbit" ${origEngineConfig.cameraMode === 'orbit' ? 'selected' : ''}>🎥 Orbit Sweep</option>
        </select>
        <input id="cfg-height" class="text-input" type="number" min="0.6" max="1.8" step="0.1" value="${origEngineConfig.terrainHeight}" title="Peak Height" />
      </div>
    `;
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-cam').onchange = (e) => { origEngineConfig.cameraMode = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-height').onchange = (e) => { origEngineConfig.terrainHeight = parseFloat(e.target.value) || 1.1; rebuildOriginalIdea(); };
  } else if (ideaId === 'cellular_synth') {
    origCustomControls.innerHTML = `
      <div class="fractal-row-2">
        <input id="cfg-word" class="text-input" type="text" value="${origEngineConfig.seedWord}" placeholder="Seed Word (e.g. MOROCCO)" />
        <select id="cfg-rule" class="select-input">
          <option value="life" ${origEngineConfig.ruleSet === 'life' ? 'selected' : ''}>🧬 Conway Life</option>
          <option value="highlife" ${origEngineConfig.ruleSet === 'highlife' ? 'selected' : ''}>✨ HighLife</option>
          <option value="seeds" ${origEngineConfig.ruleSet === 'seeds' ? 'selected' : ''}>⚡ Seeds Chaos</option>
        </select>
      </div>
      <select id="cfg-melody" class="select-input">${melodyOpts}</select>
    `;
    origCustomControls.querySelector('#cfg-word').onchange = (e) => { origEngineConfig.seedWord = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-rule').onchange = (e) => { origEngineConfig.ruleSet = e.target.value; rebuildOriginalIdea(); };
    origCustomControls.querySelector('#cfg-melody').onchange = (e) => { origEngineConfig.melody = e.target.value; rebuildOriginalIdea(); };
  } else {
    // leaderboard_race
    origCustomControls.innerHTML = `
      <select id="cfg-dataset" class="select-input">
        <option value="football" ${origEngineConfig.raceDataset === 'football' ? 'selected' : ''}>⚽ World Football Power</option>
        <option value="ai" ${origEngineConfig.raceDataset === 'ai' ? 'selected' : ''}>🤖 Global AI Race</option>
        <option value="music" ${origEngineConfig.raceDataset === 'music' ? 'selected' : ''}>🎵 Viral Music Streams</option>
      </select>
    `;
    origCustomControls.querySelector('#cfg-dataset').onchange = (e) => { origEngineConfig.raceDataset = e.target.value; rebuildOriginalIdea(); };
  }
}

function rebuildOriginalIdea() {
  const selMeta = ORIGINAL_IDEAS_MODES.find((m) => m.id === origModeSelect.value) || ORIGINAL_IDEAS_MODES[0];
  const bp = createOriginalIdeaBlueprint({
    ideaId: selMeta.id,
    title: origTitle.value.trim() || selMeta.defaultTitle,
    customGrid: origCustomGrid,
    theme: origTheme.value || 'cyber',
    aspectRatio: origAspect.value,
    duration: parseFloat(origDur.value) || 16,
    config: {
      ...origEngineConfig,
      seed: origEpisodeSeed,
      hook: origHook.value.trim() || selMeta.hook,
    },
  });
  loadBlueprint(bp);
}

renderOrigCustomControls(ORIGINAL_IDEAS_MODES[0].id);

tabOriginals.addEventListener('click', () => {
  setActiveTab('originals');
  if (activeBlueprint.mode !== 'original_idea') {
    renderOrigCustomControls(origModeSelect.value || ORIGINAL_IDEAS_MODES[0].id);
    rebuildOriginalIdea();
  }
});
btnOrigApply.addEventListener('click', rebuildOriginalIdea);
btnOrigRand.addEventListener('click', () => {
  origEpisodeSeed = Math.floor(Math.random() * 99999);
  rebuildOriginalIdea();
});
origModeSelect.addEventListener('change', () => {
  const selMeta = ORIGINAL_IDEAS_MODES.find((m) => m.id === origModeSelect.value);
  if (selMeta) {
    origTitle.value = selMeta.defaultTitle;
    origHook.value = selMeta.hook;
    renderOrigCustomControls(selMeta.id);
  }
  rebuildOriginalIdea();
});
origTheme.addEventListener('change', rebuildOriginalIdea);
origAspect.addEventListener('change', rebuildOriginalIdea);

origImgUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    origImgLabel.textContent = `⏳ Loading ${file.name}...`;
    origCustomGrid = await extractPixelGridFromImageFile(file, 36);
    origTitle.value = file.name.replace(/\.[^.]+$/, '').slice(0, 22);
    origImgLabel.textContent = `✅ Image: ${file.name}`;
    if (btnOrigClearImg) btnOrigClearImg.classList.remove('hidden');
    rebuildOriginalIdea();
  } catch (err) {
    origImgLabel.textContent = `❌ ${err.message}`;
  }
});

if (btnOrigClearImg) {
  btnOrigClearImg.addEventListener('click', () => {
    origCustomGrid = null;
    origImgUpload.value = '';
    origImgLabel.textContent = '🖼️ Upload Custom Photo (Sand / Swarm)';
    btnOrigClearImg.classList.add('hidden');
    rebuildOriginalIdea();
  });
}

// Populate 20 Built-In Christmas Songs
if (notelyXmasSelect) {
  CHRISTMAS_SONGS.forEach((s) => {
    const opt = document.createElement('option');
    opt.value = s.id;
    opt.textContent = s.label;
    notelyXmasSelect.appendChild(opt);
  });
}

// Notely Sounds Bounce Maze (@notelysounds Style + Christmas Cat & Song Cover Synthesizer)
function rebuildNotelyBounce() {
  const bp = createNotelyBounceBlueprint({
    title: notelyCustomAudio ? notelyCustomTitle : '',
    customAudio: notelyCustomAudio,
    christmasSongId: notelyXmasSelect?.value || 'jingle_bells',
    characterStyle: notelyCharStyle?.value || 'christmas_cat',
    coverSound: notelyCoverSound?.value || 'cat_meow',
    wallStyle: notelyWallStyle.value || 'painted',
    wallImageUrl: notelyCustomWallUrl,
    trailStyle: notelyTrailStyle.value || 'rainbow',
    sensitivity: parseFloat(notelySens.value) || 0.55,
    speed: parseFloat(notelySpeed.value) || 420,
    aspect: notelyAspect.value || '9:16',
    duration: notelyCustomAudio?.duration || 24,
    seed: notelySeed,
  });
  loadBlueprint(bp);
}

if (notelyXmasSelect) {
  notelyXmasSelect.addEventListener('change', () => {
    notelyCustomAudio = null;
    if (notelyAudioLabel) notelyAudioLabel.textContent = '🎵 Or Upload Any Song (MP3 / WAV / MP4) → Auto Cover';
    rebuildNotelyBounce();
  });
}
if (btnNotelyXmasRand && notelyXmasSelect) {
  btnNotelyXmasRand.addEventListener('click', () => {
    const pick = CHRISTMAS_SONGS[Math.floor(Math.random() * CHRISTMAS_SONGS.length)];
    notelyXmasSelect.value = pick.id;
    notelyCustomAudio = null;
    if (notelyAudioLabel) notelyAudioLabel.textContent = '🎵 Or Upload Any Song (MP3 / WAV / MP4) → Auto Cover';
    rebuildNotelyBounce();
  });
}

tabNotely.addEventListener('click', () => {
  setActiveTab('notely');
  if (activeBlueprint.mode !== 'notely_bounce') rebuildNotelyBounce();
});
btnNotelyApply.addEventListener('click', rebuildNotelyBounce);
btnNotelySeed.addEventListener('click', () => {
  notelySeed = Math.floor(Math.random() * 999999);
  rebuildNotelyBounce();
});
if (notelyCharStyle) notelyCharStyle.addEventListener('change', rebuildNotelyBounce);
if (notelyCoverSound) notelyCoverSound.addEventListener('change', rebuildNotelyBounce);
notelyWallStyle.addEventListener('change', rebuildNotelyBounce);
notelyTrailStyle.addEventListener('change', rebuildNotelyBounce);
notelyAspect.addEventListener('change', rebuildNotelyBounce);
notelySens.addEventListener('input', () => {
  notelySensVal.textContent = `${Math.round(parseFloat(notelySens.value) * 100)}%`;
});
notelySens.addEventListener('change', rebuildNotelyBounce);

notelyWallUpload.addEventListener('change', (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  const reader = new FileReader();
  reader.onload = () => {
    notelyCustomWallUrl = String(reader.result || '');
    notelyWallLabel.textContent = `✅ Wall: ${file.name.slice(0, 18)}`;
    btnNotelyClearWall.classList.remove('hidden');
    rebuildNotelyBounce();
  };
  reader.readAsDataURL(file);
});

btnNotelyClearWall.addEventListener('click', () => {
  notelyCustomWallUrl = null;
  notelyWallUpload.value = '';
  notelyWallLabel.textContent = '🖼️ Custom Wall Texture (Optional)';
  btnNotelyClearWall.classList.add('hidden');
  rebuildNotelyBounce();
});

notelyAudioUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  notelyAudioLabel.textContent = `⏳ Decoding ${file.name} & detecting beats...`;
  let tmpCtx = null;
  try {
    let decoded = null;
    try {
      const res = await fetch(`${API_BASE}/decode-audio`, { method: 'POST', body: file });
      if (res.ok) {
        const wavBuf = await res.arrayBuffer();
        tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
        const dec = await tmpCtx.decodeAudioData(wavBuf);
        const left = new Float32Array(dec.getChannelData(0));
        const right = dec.numberOfChannels > 1 ? new Float32Array(dec.getChannelData(1)) : left;
        decoded = { left, right, sampleRate: dec.sampleRate, duration: dec.duration };
      }
    } catch {}
    if (!decoded) {
      const ab = await file.arrayBuffer();
      if (!tmpCtx) tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dec = await tmpCtx.decodeAudioData(ab);
      const left = new Float32Array(dec.getChannelData(0));
      const right = dec.numberOfChannels > 1 ? new Float32Array(dec.getChannelData(1)) : left;
      decoded = { left, right, sampleRate: dec.sampleRate, duration: dec.duration };
    }
    notelyCustomAudio = decoded;
    notelyCustomTitle = file.name.replace(/\.[^.]+$/, '').slice(0, 28) || 'Notely Bounce';
    notelyAudioLabel.textContent = `✅ Music: ${file.name.slice(0, 22)} (${decoded.duration.toFixed(1)}s)`;
    rebuildNotelyBounce();
  } catch (err) {
    notelyAudioLabel.textContent = `❌ ${err.message}`;
  } finally {
    if (tmpCtx) tmpCtx.close().catch(() => {});
  }
});

// Chop Pixels Producer (@chop.pixels 3D Knife ASMR Subdivision)
const CHOP_PRESET_META = {
  hamster: { q: 'CAN YOU GUESS\nTHE ANIMAL?', a: 'HAMSTER!' },
  cat: { q: 'CAN YOU GUESS\nTHE ANIMAL?', a: 'CAT!' },
  morocco: { q: 'CAN YOU GUESS\nTHE COUNTRY?', a: 'MOROCCO!' },
  heart: { q: 'CAN YOU GUESS\nTHE SHAPE?', a: 'NEON HEART!' },
  sunset: { q: 'CAN YOU GUESS\nTHE SCENE?', a: 'SUNSET!' },
};

function rebuildChopPixels() {
  const rawQ = (chopQuestion?.value || 'CAN YOU GUESS THE ANIMAL?').trim();
  // Auto-wrap long single-line question nicely onto 2 punchy lines like @chop.pixels
  const formattedQ = rawQ.includes('\n')
    ? rawQ
    : rawQ.length > 16
    ? rawQ.replace(/^(.{10,16})\s+/, '$1\n')
    : rawQ;
  const bp = createChopPixelsBlueprint({
    question: formattedQ,
    answer: (chopAnswer?.value || 'HAMSTER!').trim(),
    presetId: chopPreset?.value || 'hamster',
    customImage: chopCustomImage,
    maxRes: Number(chopRes?.value) || 64,
    boardStyle: chopBoard?.value || 'maple',
    aspect: chopAspect?.value || '9:16',
    duration: parseFloat(chopDur?.value) || 24,
  });
  loadBlueprint(bp);
}

tabChop.addEventListener('click', () => {
  setActiveTab('chop');
  if (activeBlueprint.mode !== 'chop_pixels') rebuildChopPixels();
});
btnChopApply.addEventListener('click', rebuildChopPixels);
chopPreset.addEventListener('change', () => {
  chopCustomImage = null;
  if (btnChopClearImg) btnChopClearImg.classList.add('hidden');
  if (chopImgLabel) chopImgLabel.textContent = '🖼️ Upload Any Photo (Animal / Star / Flag)';
  const meta = CHOP_PRESET_META[chopPreset.value];
  if (meta) {
    chopQuestion.value = meta.q.replace('\n', ' ');
    chopAnswer.value = meta.a;
  }
  rebuildChopPixels();
});
chopRes.addEventListener('change', rebuildChopPixels);
chopBoard.addEventListener('change', rebuildChopPixels);
chopAspect.addEventListener('change', rebuildChopPixels);

chopImgUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  try {
    chopImgLabel.textContent = `⏳ Loading ${file.name}...`;
    chopCustomImage = await extractChopImageFromFile(file, 128);
    const cleanName = file.name.replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim().toUpperCase();
    chopAnswer.value = `${cleanName.slice(0, 18) || 'REVEALED'}!`;
    chopImgLabel.textContent = `✅ Photo: ${file.name.slice(0, 18)}`;
    btnChopClearImg.classList.remove('hidden');
    rebuildChopPixels();
  } catch (err) {
    chopImgLabel.textContent = `❌ ${err.message}`;
  }
});

btnChopClearImg.addEventListener('click', () => {
  chopCustomImage = null;
  chopImgUpload.value = '';
  chopImgLabel.textContent = '🖼️ Upload Any Photo (Animal / Star / Flag)';
  btnChopClearImg.classList.add('hidden');
  rebuildChopPixels();
});

if (arcadeBtnTt) {
  arcadeBtnTt.addEventListener('click', () => {
    if (arcadeTtEventSource) {
      disconnectArcadeTikTok();
      if (arcadeTtStatus) arcadeTtStatus.textContent = 'TikTok Live: Disconnected.';
      return;
    }
    const rawUser = (arcadeTtUser?.value || '').trim();
    if (!rawUser) {
      if (arcadeTtStatus) arcadeTtStatus.textContent = '⚠️ Enter a TikTok @username or Live URL first';
      return;
    }
    if (!arcadeEngine.isRunning) {
      arcadeEngine.start();
      arcadeBtnToggle.textContent = '⏸ Stop Game';
    }
    arcadeBtnTt.textContent = 'Disconnect';
    if (arcadeTtStatus) arcadeTtStatus.textContent = `⏳ Connecting to ${rawUser}...`;
    const es = new EventSource(`/api/tiktok-live?username=${encodeURIComponent(rawUser)}`);
    arcadeTtEventSource = es;
    es.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'status') {
          if (arcadeTtStatus) arcadeTtStatus.textContent = msg.message || msg.state;
        } else if (msg.type === 'chat' && msg.text) {
          arcadeEngine.handleChat(msg.user || '@viewer', msg.text);
        } else if (msg.type === 'gift') {
          arcadeEngine.triggerGift(msg.user || '@gifter');
        } else if (msg.type === 'like' || msg.type === 'follow') {
          arcadeEngine.handleChat(msg.user || '@viewer', 'BOOST');
        }
      } catch {}
    };
    es.onerror = () => {
      disconnectArcadeTikTok();
      if (arcadeTtStatus) arcadeTtStatus.textContent = '❌ TikTok Live disconnected. Click Connect to retry.';
    };
  });
}

// Populate Live Games Arcade (10 Interactive TikTok Live Modes)
LIVE_ARCADE_MODES.forEach((m) => {
  const opt = document.createElement('option');
  opt.value = m.id;
  opt.textContent = m.label;
  arcadeModeSelect.appendChild(opt);
});

function enterArcadeMode() {
  setActiveTab('arcade');
  activeBlueprint = { mode: 'arcade', totalDuration: 60, shortName: 'live-arcade' };
  pcm = null;
  audioBuffer = null;
  fractalCanvas.classList.remove('hidden');
  mathExplainerOverlay.classList.add('hidden');
  applyStageSize(1080, 1920);
  sourceStatus.textContent = `🚀 Live Games · ${arcadeModeSelect.options[arcadeModeSelect.selectedIndex]?.text || ''}`;
  arcadeEngine.setGameMode(arcadeModeSelect.value || 'flag_battle');
}

tabArcade.addEventListener('click', enterArcadeMode);
arcadeModeSelect.addEventListener('change', () => {
  arcadeEngine.setGameMode(arcadeModeSelect.value);
  sourceStatus.textContent = `🚀 Live Games · ${arcadeModeSelect.options[arcadeModeSelect.selectedIndex]?.text || ''}`;
});
arcadeBtnToggle.addEventListener('click', () => {
  if (arcadeEngine.isRunning) {
    arcadeEngine.stop();
    arcadeBtnToggle.textContent = '▶ Start Game';
  } else {
    arcadeEngine.start();
    arcadeBtnToggle.textContent = '⏸ Stop Game';
  }
});
arcadeBtnDemo.addEventListener('click', () => {
  if (!arcadeEngine.isRunning) {
    arcadeEngine.start();
    arcadeBtnToggle.textContent = '⏸ Stop Game';
  }
  arcadeEngine.autoDemo = !arcadeEngine.autoDemo;
  arcadeBtnDemo.textContent = arcadeEngine.autoDemo ? '🤖 Auto-Chat: ON' : '🤖 Auto-Chat: OFF';
});
const sendArcadeChat = () => {
  const txt = arcadeChatInput.value.trim();
  if (!txt) return;
  if (!arcadeEngine.isRunning) {
    arcadeEngine.start();
    arcadeBtnToggle.textContent = '⏸ Stop Game';
  }
  arcadeEngine.handleChat('@viewer', txt);
  arcadeChatInput.value = '';
};
arcadeBtnSend.addEventListener('click', sendArcadeChat);
arcadeChatInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') sendArcadeChat(); });
arcadeTrigGift.addEventListener('click', () => {
  if (!arcadeEngine.isRunning) { arcadeEngine.start(); arcadeBtnToggle.textContent = '⏸ Stop Game'; }
  arcadeEngine.triggerGift('@legend');
});
arcadeTrigReset.addEventListener('click', () => {
  arcadeEngine.resetState();
  arcadeEngine.render();
});

const studioControls = document.getElementById('studio-controls');
function toggleObsStage() {
  obsCleanMode = !obsCleanMode;
  if (studioControls) studioControls.classList.toggle('hidden', obsCleanMode);
  resizeStage();
}
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && obsCleanMode) toggleObsStage();
});

liveUI = initInteractiveLiveUI(livePanel, liveEngine, {
  onToggleObs: toggleObsStage,
});

function parseWavArrayBuffer(buf) {
  const view = new DataView(buf);
  const channels = view.getUint16(22, true);
  const sampleRate = view.getUint32(24, true);
  const bits = view.getUint16(34, true);
  let offset = 12;
  let dataSize = 0;
  while (offset + 8 <= buf.byteLength) {
    const id = String.fromCharCode(
      view.getUint8(offset),
      view.getUint8(offset + 1),
      view.getUint8(offset + 2),
      view.getUint8(offset + 3)
    );
    const sz = view.getUint32(offset + 4, true);
    offset += 8;
    if (id === 'data') {
      dataSize = Math.min(sz, buf.byteLength - offset);
      break;
    }
    offset += sz + (sz % 2);
  }
  const bytesPerSample = Math.max(1, bits >> 3);
  const frameBytes = bytesPerSample * channels;
  const numFrames = Math.floor(dataSize / frameBytes);
  const left = new Float32Array(numFrames);
  const right = new Float32Array(numFrames);
  let pos = offset;
  for (let i = 0; i < numFrames; i++) {
    const l = bits === 16 ? view.getInt16(pos, true) / 32768 : (view.getUint8(pos) - 128) / 128;
    const r = channels > 1
      ? (bits === 16 ? view.getInt16(pos + bytesPerSample, true) / 32768 : (view.getUint8(pos + bytesPerSample) - 128) / 128)
      : l;
    left[i] = l;
    right[i] = r;
    pos += frameBytes;
  }
  return { left, right, sampleRate, duration: numFrames / sampleRate };
}

coverSongUpload.addEventListener('change', async (e) => {
  const file = e.target.files?.[0];
  if (!file) return;
  coverSongLabel.textContent = `⏳ Decoding full track ${file.name}...`;
  try {
    const arrBuf = await file.arrayBuffer();
    let decoded = null;

    // Prefer full-duration FFmpeg decode on local server (supports MP4/MKV/MOV/VBR MP3 up to 10 min with zero truncation)
    try {
      const decRes = await fetch(`${API_BASE}/decode-audio`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/octet-stream' },
        body: arrBuf,
      });
      if (decRes.ok) {
        const wavBuf = await decRes.arrayBuffer();
        decoded = parseWavArrayBuffer(wavBuf);
      }
    } catch {}

    // Fallback to browser Web Audio decodeAudioData if local FFmpeg endpoint is unavailable
    if (!decoded || !decoded.left.length) {
      const tmpCtx = new (window.AudioContext || window.webkitAudioContext)();
      const dec = await tmpCtx.decodeAudioData(arrBuf.slice(0));
      await tmpCtx.close();
      const left = new Float32Array(dec.getChannelData(0));
      const right = dec.numberOfChannels > 1 ? new Float32Array(dec.getChannelData(1)) : left;
      decoded = { left, right, sampleRate: dec.sampleRate, duration: dec.duration };
    }

    coverCustomAudio = decoded;
    coverCountryIso = '';
    coverName.value = file.name.replace(/\.[^.]+$/, '').slice(0, 28);
    coverSubtitle.value = '';
    coverSongLabel.textContent = `✅ Track: ${file.name} (${decoded.duration.toFixed(1)}s)`;
    rebuildTrackCover(true);
  } catch (err) {
    console.error(err);
    coverSongLabel.textContent = `❌ Could not decode: ${err.message}`;
  }
});

btnCoverApply.addEventListener('click', () => rebuildTrackCover(false));
coverAspect.addEventListener('change', () => rebuildTrackCover(false));
coverTheme.addEventListener('change', () => rebuildTrackCover(false));
coverAudioMode.addEventListener('change', () => rebuildTrackCover(false));

// Populate National Hymn dropdown: 30 Iconic Curated Anthems + all ~200 World Countries
const anthemCuratedIsos = new Set(NATIONAL_ANTHEMS.map((a) => a.iso));
const curatedGroup = document.createElement('optgroup');
curatedGroup.label = '🎺 Iconic National Anthems (Exact Melody)';
NATIONAL_ANTHEMS.forEach((a) => {
  const opt = document.createElement('option');
  opt.value = a.iso;
  opt.textContent = `${a.flag} ${a.country} — ${a.title}`;
  curatedGroup.appendChild(opt);
});
coverAnthemSelect.appendChild(curatedGroup);

if (WORLD_COUNTRIES.length) {
  const worldGroup = document.createElement('optgroup');
  worldGroup.label = '🌍 All World Countries (Procedural Math Hymn)';
  WORLD_COUNTRIES.forEach((c) => {
    const iso = (c.iso || '').toUpperCase();
    if (!iso || anthemCuratedIsos.has(iso)) return;
    const opt = document.createElement('option');
    opt.value = iso;
    opt.textContent = `🌍 ${c.nameEn || c.name} (${iso})`;
    worldGroup.appendChild(opt);
  });
  coverAnthemSelect.appendChild(worldGroup);
}

function generateCountryAnthemCover(iso) {
  const worldMatch = WORLD_COUNTRIES.find((c) => (c.iso || '').toUpperCase() === (iso || '').toUpperCase());
  const anthem = getAnthemForCountry(iso, worldMatch?.nameEn || worldMatch?.name || iso);
  coverSongLabel.textContent = `⏳ Synthesizing ${anthem.flag} ${anthem.country} (${anthem.title})...`;
  const mathAudio = synthesizeAnthemMathAudio(anthem, 48);
  coverCustomAudio = mathAudio;
  coverCountryIso = anthem.iso || '';
  coverName.value = anthem.country;
  coverSubtitle.value = `${anthem.flag} ${anthem.title} · pure math hymn`;
  // The anthem audio is already synthesized 100% from mathematical Fourier functions
  coverAudioMode.value = 'original';
  coverSongLabel.textContent = `🎺 ${anthem.flag} ${anthem.country} — ${anthem.title} (${anthem.bpm} BPM · ${anthem.keyName})`;
  rebuildTrackCover(true);
}

btnCoverAnthem.addEventListener('click', () => {
  generateCountryAnthemCover(coverAnthemSelect.value || 'MAR');
});

btnCoverAnthemRand.addEventListener('click', () => {
  const opts = Array.from(coverAnthemSelect.options);
  if (!opts.length) return;
  const pick = opts[Math.floor(Math.random() * opts.length)];
  coverAnthemSelect.value = pick.value;
  generateCountryAnthemCover(pick.value);
});

coverAnthemChips.forEach((btn) => {
  btn.addEventListener('click', () => {
    const iso = btn.dataset.iso || 'MAR';
    coverAnthemSelect.value = iso;
    generateCountryAnthemCover(iso);
  });
});

ringUI = initRingEscapeUI(ringPanel, {
  loadBlueprint,
  seekTo,
  playFrom: (t) => {
    stopAudio();
    renderAtTime(t);
    startAudio();
  },
  getCurrentTime: () => currentTime,
  getActive: () => activeBlueprint,
  getBrand: () => inputBrand.value.trim(),
  // In ClipVault: reuse songs downloaded with the YouTube/TikTok downloader
  library: isClipVault
    ? {
        list: async () => {
          const res = await fetch('/api/files');
          const data = await res.json();
          return (data.files || []).map((f) => f.name).filter((n) => /\.(mp3|m4a|wav|ogg|opus|webm|aac|flac|mp4)$/i.test(n));
        },
        fetch: async (name) => (await fetch(`/api/files/${encodeURIComponent(name)}`)).arrayBuffer(),
      }
    : null,
});

btnStartBattle.addEventListener('click', () => {
  startCountryBattle(selectBattleA.value, selectBattleB.value);
});

btnRandomBattle.addEventListener('click', () => {
  if (Math.random() < 0.5 && SVG_PORTRAITS.length >= 2) {
    const iA = Math.floor(Math.random() * SVG_PORTRAITS.length);
    let iB = Math.floor(Math.random() * SVG_PORTRAITS.length);
    if (iB === iA) iB = (iA + 1) % SVG_PORTRAITS.length;
    startCountryBattle(`person:${SVG_PORTRAITS[iA].id}`, `person:${SVG_PORTRAITS[iB].id}`);
  } else if (WORLD_COUNTRIES.length >= 2) {
    const iA = Math.floor(Math.random() * WORLD_COUNTRIES.length);
    let iB = Math.floor(Math.random() * WORLD_COUNTRIES.length);
    if (iB === iA) iB = (iA + 1) % WORLD_COUNTRIES.length;
    startCountryBattle(`country:${WORLD_COUNTRIES[iA].iso}`, `country:${WORLD_COUNTRIES[iB].iso}`);
  }
});

battleChips.forEach((chip) => {
  chip.addEventListener('click', () => startCountryBattle(chip.dataset.a, chip.dataset.b));
});

// Words & Sentences -> Math Music Handler
function generateFromText(rawText) {
  const phrase = (rawText || '').trim();
  if (!phrase) return;
  stopAudio();
  inputPhrase.value = phrase;
  sourceStatus.textContent = `⏳ Turning "${phrase}" into Fourier lettering & ASCII music...`;
  const contour = extractContourFromText(phrase, 256);
  const bp = createTextMusicBlueprint({
    text: phrase,
    contour,
    brandName: inputBrand.value.trim() || 'FourierSound',
    bpm: 132,
  });
  presetBtnEls.forEach((el) => el.classList.remove('active'));
  loadBlueprint(bp);
}

btnTextMusic.addEventListener('click', () => generateFromText(inputPhrase.value));
inputPhrase.addEventListener('keydown', (e) => {
  if (e.key === 'Enter') generateFromText(inputPhrase.value);
});
chipButtons.forEach((chip) => {
  chip.addEventListener('click', () => generateFromText(chip.dataset.phrase));
});

// SVG / Image Upload Handler
async function handleImageFile(file) {
  if (!file) return;
  stopAudio();
  sourceStatus.textContent = `⏳ Tracing "${file.name}" & computing Fourier DFT...`;
  try {
    const cleanName = file.name
      .replace(/\.[^/.]+$/, '')
      .replace(/[_-]+/g, ' ')
      .trim()
      .slice(0, 26) || 'Custom Image';

    let contour;
    if (file.name.toLowerCase().endsWith('.svg') || file.type === 'image/svg+xml') {
      const svgText = await file.text();
      contour = extractContourFromSvgText(svgText, 256);
    } else {
      contour = await extractContourFromImageFile(file, 256);
    }

    const bp = createImageMusicBlueprint({
      id: `upload-${Date.now()}`,
      name: `Custom: ${cleanName}`,
      shortName: cleanName,
      brandName: inputBrand.value.trim() || 'FourierSound',
      bpm: 130,
      keyName: 'A minor',
      rootMidi: 57,
      rawPoints: contour,
    });
    presetBtnEls.forEach((el) => el.classList.remove('active'));
    loadBlueprint(bp);
  } catch (err) {
    console.error(err);
    sourceStatus.textContent = `❌ ${err.message || 'Could not trace image.'}`;
  }
}

imageUpload.addEventListener('change', (e) => handleImageFile(e.target.files?.[0]));
dropZone.addEventListener('dragover', (e) => {
  e.preventDefault();
  dropZone.classList.add('drag-over');
});
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
dropZone.addEventListener('drop', (e) => {
  e.preventDefault();
  dropZone.classList.remove('drag-over');
  handleImageFile(e.dataTransfer?.files?.[0]);
});

// Live text edits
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

// Transport & Exports
btnPlay.addEventListener('click', () => {
  if (activeBlueprint.mode === 'live') {
    if (liveEngine.isRunning) liveEngine.stop();
    else liveEngine.start();
    if (liveUI) liveUI.syncButton();
    return;
  }
  if (activeBlueprint.mode === 'arcade') {
    if (arcadeEngine.isRunning) {
      arcadeEngine.stop();
      arcadeBtnToggle.textContent = '▶ Start Game';
    } else {
      arcadeEngine.start();
      arcadeBtnToggle.textContent = '⏸ Stop Game';
    }
    return;
  }
  if (isPlaying) stopAudio();
  else startAudio();
});
btnRestart.addEventListener('click', () => {
  seekTo(0);
  if (!isPlaying) startAudio();
});
scrubber.addEventListener('input', (e) => seekTo(parseFloat(e.target.value)));

btnDownloadWav.addEventListener('click', () => {
  if (!pcm || !pcm.left) {
    sourceStatus.textContent = '⚠️ WAV download is only available for rendered video modes (not Live modes).';
    return;
  }
  const blob = encodeWavBlob(pcm.left, pcm.right, pcm.sampleRate);
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  const safeSlug = (activeBlueprint.shortName || activeBlueprint.name || 'fourier-sound')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'fourier-sound';
  a.download = `${safeSlug}-fourier-sound.wav`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 5000);
});

btnCopyYt.addEventListener('click', async () => {
  const safeTitle = activeBlueprint.titleLine1
    ? `${activeBlueprint.titleLine1} ${activeBlueprint.titleLine2 || ''}`.trim()
    : activeBlueprint.title || activeBlueprint.name || 'Math Music Video';
  const safeTag = (activeBlueprint.shortName || 'mathmusic').toLowerCase().replace(/[^a-z0-9]/g, '') || 'mathmusic';
  const title = `${safeTitle} 🎵📐 #math #music #shorts`;
  const desc = `${safeTitle}\nCreated with deterministic math-to-audio synthesis!\n\nComment what I should generate next 👇\n\n#math #music #shorts #coding #${safeTag}`;
  try {
    await navigator.clipboard.writeText(`TITLE:\n${title}\n\nDESCRIPTION:\n${desc}`);
    const orig = btnCopyYt.textContent;
    btnCopyYt.textContent = '✅ Copied YouTube Title & Description!';
    setTimeout(() => (btnCopyYt.textContent = orig), 2000);
  } catch {
    console.log(title, desc);
  }
});

btnExportMp4.addEventListener('click', async () => {
  if (activeBlueprint.mode === 'live' || activeBlueprint.mode === 'arcade') {
    mp4StatusText.textContent = '⚠️ Live modes stream in real time (use OBS / TikTok LIVE Studio instead of MP4 export).';
    mp4ProgressWrap.classList.remove('hidden');
    return;
  }
  const fps = Number(selectFps.value) || 60;
  const wLabel = activeBlueprint.canvasW || 1080;
  const hLabel = activeBlueprint.canvasH || 1920;
  stopAudio();
  btnExportMp4.disabled = true;
  btnExportMp4.textContent = '⏳ Rendering...';
  mp4ProgressWrap.classList.remove('hidden');
  mp4BarFill.style.width = '4%';
  mp4StatusText.textContent = `Launching ${wLabel}×${hLabel} @ ${fps}fps renderer...`;

  try {
    let uploadedWavPath = null;
    if (
      ((activeBlueprint.mode === 'rings' && activeBlueprint.customAudio) ||
        activeBlueprint.mode === 'track_cover' ||
        activeBlueprint.mode === 'notely_bounce') &&
      pcm
    ) {
      mp4StatusText.textContent = 'Uploading full-length synthesized audio...';
      const wavBlob = encodeWavBlob(pcm.left, pcm.right, pcm.sampleRate);
      const wavRes = await fetch(`${API_BASE}/upload-wav`, {
        method: 'POST',
        headers: { 'Content-Type': 'audio/wav' },
        body: wavBlob,
      });
      if (wavRes.ok) {
        const wj = await wavRes.json();
        uploadedWavPath = wj.wavPath;
      }
    }
    const serializeCoverBands = (b) => {
      if (!b) return undefined;
      const toArr = (ta, digits = 3) => {
        const m = Math.pow(10, digits);
        const out = new Array(ta.length);
        for (let i = 0; i < ta.length; i++) out[i] = Math.round(ta[i] * m) / m;
        return out;
      };
      return {
        fps: b.fps,
        frames: b.frames,
        bpm: b.bpm,
        keyName: b.keyName,
        beatSec: b.beatSec,
        autoPhraseSec: b.autoPhraseSec,
        avgBassHz: b.avgBassHz,
        avgMelHz: b.avgMelHz,
        formulas: b.formulas,
        kick: toArr(b.kick, 3),
        y1: toArr(b.y1, 3),
        y2: toArr(b.y2, 3),
        y3: toArr(b.y3, 3),
        y4: toArr(b.y4, 3),
        y1Hz: toArr(b.y1Hz, 1),
        y2Hz: toArr(b.y2Hz, 1),
        kickHit: Array.from(b.kickHit),
        y3Hit: Array.from(b.y3Hit),
        y4Hit: Array.from(b.y4Hit),
      };
    };
    const exportBp =
      activeBlueprint.mode === 'rings'
        ? { ...activeBlueprint, sim: undefined, customAudio: undefined }
        : activeBlueprint.mode === 'track_cover'
        ? {
            ...activeBlueprint,
            customAudio: undefined,
            _demoAudio: undefined,
            bands: serializeCoverBands(activeBlueprint.bands),
          }
        : activeBlueprint.mode === 'notely_bounce'
        ? { ...activeBlueprint, customAudio: undefined }
        : activeBlueprint.mode === 'chop_pixels'
        ? { ...activeBlueprint, imgRgb: Array.from(activeBlueprint.imgRgb || []) }
        : activeBlueprint;
    const startRes = await fetch(`${API_BASE}/export-mp4`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ blueprint: exportBp, fps, wavPath: uploadedWavPath }),
    });
    if (!startRes.ok) throw new Error('Local export API unavailable');
    const { jobId } = await startRes.json();

    const poll = setInterval(async () => {
      try {
        const stRes = await fetch(`${API_BASE}/export-status/${jobId}`);
        const st = await stRes.json();
        mp4BarFill.style.width = `${Math.max(5, st.progress || 0)}%`;

        if (st.status === 'done') {
          clearInterval(poll);
          btnExportMp4.disabled = false;
          btnExportMp4.textContent = '⬇ Download MP4';
          const dlUrl = `${API_BASE}/download/${jobId}`;
          if (isClipVault) {
            mp4StatusText.innerHTML = `<span>✅ Saved to ClipVault: ${st.mp4Name}</span><a href="${dlUrl}" download="${st.mp4Name}">Save MP4</a>`;
            try { window.parent.postMessage({ type: 'clipvault:file-ready', name: st.mp4Name }, '*'); } catch {}
            return;
          }
          mp4StatusText.innerHTML = `<span>✅ Ready for YouTube!</span><a href="${dlUrl}" download="${st.mp4Name}">Save MP4</a>`;
          const a = document.createElement('a');
          a.href = dlUrl;
          a.download = st.mp4Name;
          a.click();
        } else if (st.status === 'error') {
          clearInterval(poll);
          btnExportMp4.disabled = false;
          btnExportMp4.textContent = '⬇ Download MP4';
          mp4StatusText.textContent = `❌ Export failed: ${st.error || 'unknown'}`;
        } else {
          mp4StatusText.textContent = `${st.frameInfo} (${st.progress}%)`;
        }
      } catch {
        clearInterval(poll);
        btnExportMp4.disabled = false;
        btnExportMp4.textContent = '⬇ Download MP4';
        mp4StatusText.textContent = '❌ Lost connection to server.';
      }
    }, 600);
  } catch (err) {
    btnExportMp4.disabled = false;
    btnExportMp4.textContent = '⬇ Download MP4';
    mp4StatusText.textContent = `❌ ${err.message}`;
  }
});

function tick() {
  if (isPlaying) {
    const now = performance.now();
    let t;
    if (activeBlueprint.mode === 'fractal') {
      // Clamp visual delta <= 50ms in preview so a temporary browser hiccup never skips a fold
      const dt = Math.min(0.05, Math.max(0, (now - lastTickPerfMs) / 1000));
      lastTickPerfMs = now;
      t = currentTime + dt;
    } else {
      // High-resolution monotonic clock avoids Windows WASAPI audioCtx.currentTime 15-21ms step jitter
      t = playStartOffset + (now - playStartPerfMs) / 1000;
    }
    if (t >= activeBlueprint.totalDuration) {
      if (activeBlueprint.mode === 'fractal') {
        currentTime = 0;
        startAudio();
      } else {
        renderAtTime(activeBlueprint.totalDuration);
        stopAudio();
      }
    } else {
      renderAtTime(t);
    }
  }
  requestAnimationFrame(tick);
}

window.renderFrame = (frameIndex, fps = 60) => renderAtTime(frameIndex / fps);
window.loadBlueprint = loadBlueprint;

loadBlueprint(INITIAL_BLUEPRINT);
if (!isRenderMode && embedTool === 'rings') {
  sectionButtonsEl.parentElement.style.display = 'none';
  const exportLabel = btnExportMp4.closest('.mp4-box')?.querySelector('.ctrl-section-label');
  if (exportLabel) exportLabel.textContent = isClipVault ? '🎬 Render MP4 → ClipVault library' : '🎬 Render MP4';
  setActiveTab('rings');
  rebuildRings({ keepTime: false });
  requestAnimationFrame(tick);
} else if (!isRenderMode) {
  // Auto-load real Cristiano Ronaldo SVG portrait from public/portraits/cristiano_ronaldo.svg
  loadSvgPortraitPreset(SVG_PORTRAITS[0], presetBtnEls[0]);
  requestAnimationFrame(tick);
}

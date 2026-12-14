import './styles.css';
import { InteractiveLiveEngine } from './interactiveLiveEngine.js';
import { initInteractiveLiveUI } from './interactiveLiveUI.js';

const appEl = document.getElementById('app');
const stageWrapper = document.getElementById('stage-wrapper');
const canvas = document.getElementById('live-canvas');
const studioControls = document.getElementById('studio-controls');
const livePanel = document.getElementById('live-panel');

const params = new URLSearchParams(window.location.search);
let obsMode = params.get('obs') === '1';
const controlOnly = params.get('control') === '1';

if (controlOnly) {
  document.title = 'Live Remote Control — Interactive Music Studio';
  appEl.classList.add('control-only');
} else if (obsMode) {
  document.title = 'TikTok Live Stage — Interactive Music Studio';
}

function resizeStage() {
  const sw = engine ? engine.W : 1080;
  const sh = engine ? engine.H : 1920;
  canvas.style.width = `${sw}px`;
  canvas.style.height = `${sh}px`;
  const availH = Math.max(200, obsMode ? window.innerHeight : window.innerHeight - 32);
  const availW = Math.max(200, obsMode ? window.innerWidth : window.innerWidth - 460);
  const scale = Math.max(0.1, Math.min(availH / sh, availW / sw));
  canvas.style.transform = `scale(${scale})`;
  stageWrapper.style.width = `${Math.round(sw * scale)}px`;
  stageWrapper.style.height = `${Math.round(sh * scale)}px`;
}

function applyObsMode() {
  appEl.classList.toggle('obs-mode', obsMode);
  studioControls.classList.toggle('hidden', obsMode);
  resizeStage();
}

const engine = new InteractiveLiveEngine(canvas);

const ui = initInteractiveLiveUI(livePanel, engine, {
  isObsSource: obsMode,
  isControlOnly: controlOnly,
  onToggleObs: () => {
    obsMode = !obsMode;
    applyObsMode();
  },
  onAspectChange: () => resizeStage(),
});

window.addEventListener('resize', resizeStage);
window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && obsMode) {
    obsMode = false;
    applyObsMode();
  }
});

// Apply URL parameters automatically
const qAspect = params.get('aspect');
if (qAspect === '16:9' || qAspect === '9:16') ui.setAspect(qAspect);
const qLang = params.get('lang');
if (qLang && ['en', 'fr', 'ar'].includes(qLang)) ui.setLang(qLang);
if (params.get('auto5s') === '1') ui.setAuto5s(true);
const qMode = params.get('mode');
if (qMode && ['real', 'hybrid', 'fictive'].includes(qMode)) ui.setMode(qMode);
const qTikTok = params.get('tiktok');
if (qTikTok) ui.connectTikTok(qTikTok);
if (!controlOnly && (params.get('autostart') === '1' || obsMode)) {
  engine.start();
  ui.syncButton();
}

// Unified Live Hub listener: EVERY window receives TikTok Live events + remote commands from the singleton server hub!
const hub = new EventSource('/api/remote-events');
hub.onmessage = (ev) => {
  try {
    const msg = JSON.parse(ev.data);
    // 1. Live TikTok status updates (shown in Control & normal windows)
    if (msg.type === 'status') {
      ui.handleHubStatus(msg);
      return;
    }
    if (msg.type === 'chat' && controlOnly) {
      ui.handleHubStatus({ state: 'chat', message: `💬 ${msg.user}: ${msg.text.slice(0, 32)}` });
      return;
    }

    // Control-only deck does not run audio/canvas
    if (controlOnly) return;

    // 2. Real-time TikTok Live events -> drive Stage audio & visuals immediately!
    if (msg.type === 'init') {
      engine.setPlatform('tiktok');
      engine.isLiveConnected = true;
      if (typeof msg.followers === 'number' && msg.followers > 0) engine.subscribers = msg.followers;
      if (typeof msg.likes === 'number' && msg.likes > 0) engine.likes = msg.likes;
      if (typeof msg.viewers === 'number' && msg.viewers > 0) engine.setViewers(msg.viewers);
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      engine.render();
    } else if (msg.type === 'chat') {
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      engine.handleChatMessage(msg.user, msg.text, true);
      ui.handleHubStatus({ state: 'chat', message: `💬 ${msg.user}: ${msg.text.slice(0, 32)}` });
    } else if (msg.type === 'like') {
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      const delta = Math.max(1, Number(msg.count || 1));
      engine.triggerLike(Math.min(3, Math.max(1, Math.round(delta / 3))));
      if (typeof msg.totalLikes === 'number' && msg.totalLikes > 0) engine.likes = msg.totalLikes;
    } else if (msg.type === 'follow') {
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      engine.triggerSubscribe(msg.user);
    } else if (msg.type === 'share') {
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      engine.triggerLike(1);
    } else if (msg.type === 'gift') {
      if (!engine.isRunning) { engine.start(); ui.syncButton(); }
      engine.triggerGift(msg.user, msg.giftName, msg.repeatCount);
    } else if (msg.type === 'viewers') {
      engine.setViewers(msg.viewers);
    } else if (msg.type === 'cmd') {
      // 3. Remote control commands (only applied if sent from another window)
      if (msg.senderId && msg.senderId === ui.senderId) return;
      if (msg.action === 'aspect') ui.setAspect(msg.value);
      else if (msg.action === 'toggle') {
        if (engine.isRunning) engine.stop();
        else engine.start();
        ui.syncButton();
      }
      else if (msg.action === 'lang') ui.setLang(msg.value);
      else if (msg.action === 'auto5s') ui.setAuto5s(Boolean(msg.value));
      else if (msg.action === 'mode') ui.setMode(msg.value);
      else if (msg.action === 'bpm') engine.bpm = Number(msg.value) || 126;
      else if (msg.action === 'chat') {
        if (!engine.isRunning) { engine.start(); ui.syncButton(); }
        engine.handleChatMessage(msg.user, msg.text, true);
      } else if (msg.action === 'drop') engine.triggerDropVote(msg.user);
      else if (msg.action === 'like') engine.triggerLike(1);
      else if (msg.action === 'sub') engine.triggerSubscribe(msg.user);
      else if (msg.action === 'gift') engine.triggerGift(msg.user, msg.giftName || 'Rose', 1);
    }
  } catch {}
};

applyObsMode();
if (!controlOnly) engine.render();

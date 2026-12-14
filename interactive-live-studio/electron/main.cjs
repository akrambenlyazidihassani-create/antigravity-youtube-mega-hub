const { app, BrowserWindow } = require('electron');
const { spawn } = require('node:child_process');
const http = require('node:http');
const path = require('node:path');

// Force Direct3D 11 hardware GPU swapchain + zero background throttling + instant audio autoplay
app.commandLine.appendSwitch('use-angle', 'd3d11');
app.commandLine.appendSwitch('in-process-gpu');
app.commandLine.appendSwitch('disable-gpu-sandbox');
app.commandLine.appendSwitch('disable-direct-composition');
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');
app.commandLine.appendSwitch('disable-renderer-backgrounding');
app.commandLine.appendSwitch('disable-background-timer-throttling');
app.commandLine.appendSwitch('disable-backgrounding-occluded-windows');
app.commandLine.appendSwitch('disable-features', 'DirectComposition,CalculateNativeWinOcclusion,IntensiveWakeUpThrottling');

const SERVER_URL = 'http://127.0.0.1:5179';
let viteProc = null;

function isServerUp() {
  return new Promise((resolve) => {
    const req = http.get(SERVER_URL, (res) => {
      res.resume();
      resolve(res.statusCode >= 200 && res.statusCode < 500);
    });
    req.on('error', () => resolve(false));
    req.setTimeout(800, () => {
      req.destroy();
      resolve(false);
    });
  });
}

async function ensureServer() {
  if (await isServerUp()) return;
  const cwd = path.resolve(__dirname, '..');
  viteProc = spawn(process.platform === 'win32' ? 'cmd.exe' : 'npm', process.platform === 'win32' ? ['/c', 'npm run dev'] : ['run', 'dev'], {
    cwd,
    stdio: 'ignore',
    windowsHide: true,
  });
  for (let i = 0; i < 25; i++) {
    if (await isServerUp()) return;
    await new Promise((r) => setTimeout(r, 400));
  }
}

async function createWindows() {
  await ensureServer();

  // Window 1: Native DirectX 11 Game Stage Window (detected by TikTok LIVE Studio Game/Window Capture!)
  const stageWin = new BrowserWindow({
    width: 540,
    height: 960,
    x: 40,
    y: 30,
    title: 'Interactive Live Music Game',
    backgroundColor: '#000000',
    autoHideMenuBar: true,
    webPreferences: {
      backgroundThrottling: false,
      contextIsolation: true,
    },
  });
  stageWin.setMenuBarVisibility(false);
  stageWin.loadURL(`${SERVER_URL}/?obs=1&autostart=1&mode=hybrid&lang=ar&auto5s=1`);
  // Prevent taskbar minimization during live broadcast (Windows DWM halts minimized window capture)
  stageWin.on('minimize', (ev) => {
    ev.preventDefault();
    stageWin.blur();
  });

  // Window 2: Compact Remote Control Deck (zero duplicate audio)
  const ctrlWin = new BrowserWindow({
    width: 450,
    height: 860,
    x: 610,
    y: 40,
    title: 'Live Remote Control',
    backgroundColor: '#0a0c12',
    autoHideMenuBar: true,
    webPreferences: {
      backgroundThrottling: false,
      contextIsolation: true,
    },
  });
  ctrlWin.setMenuBarVisibility(false);
  ctrlWin.loadURL(`${SERVER_URL}/?control=1`);

  stageWin.on('closed', () => {
    if (!ctrlWin.isDestroyed()) ctrlWin.close();
  });
}

app.whenReady().then(createWindows);

app.on('window-all-closed', () => {
  if (viteProc) {
    try { viteProc.kill(); } catch {}
  }
  app.quit();
});

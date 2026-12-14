import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';

const req = createRequire(new URL('../stickman-3d-demo/package.json', import.meta.url));
const puppeteer = req('puppeteer');
const ffmpegPath = req('ffmpeg-static');

const ROOT = process.cwd();
const PARENT = path.dirname(ROOT);
const OUT_DIR = path.join(ROOT, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.wav': 'audio/wav',
};

function startServer() {
  return new Promise((resolve) => {
    // Serve from PARENT so ../stickman-3d-demo/node_modules/three resolves cleanly!
    const server = http.createServer((reqHttp, res) => {
      const cleanUrl = (reqHttp.url || '/').split('?')[0];
      const fullPath = path.join(PARENT, decodeURIComponent(cleanUrl));
      if (!fullPath.startsWith(PARENT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

async function run() {
  const { server, port } = await startServer();
  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--use-gl=angle', '--use-angle=swiftshader', '--enable-webgl', '--ignore-gpu-blocklist'],
  });
  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    page.on('console', (m) => { if (m.type() === 'error') console.error('[PAGE]', m.text()); });
    page.on('pageerror', (e) => console.error('[EXC]', e));

    await page.goto(`http://127.0.0.1:${port}/pixel-3d-explainer/index.html`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => window.__engineReady === true, { timeout: 25000 });
    const meta = await page.evaluate(() => window.__filmMeta);
    console.log(`Rendering Pixel 3D Explainer "${meta.slug}": ${meta.totalFrames} frames @ 1080x1920`);

    const audioPath = path.join(ROOT, 'audio', 'track_120bpm.wav');
    const outMp4 = path.join(OUT_DIR, `${meta.slug}.mp4`);
    const ff = spawn(ffmpegPath, [
      '-y', '-f', 'image2pipe', '-vcodec', 'png', '-r', String(meta.fps), '-i', '-',
      '-i', audioPath,
      '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p', '-crf', '16', '-preset', 'medium',
      '-c:a', 'aac', '-b:a', '192k', '-movflags', '+faststart', '-shortest',
      outMp4,
    ], { stdio: ['pipe', 'inherit', 'inherit'] });

    const ffDone = new Promise((res, rej) => ff.on('close', (c) => (c === 0 ? res() : rej(new Error(`ffmpeg ${c}`)))));
    const t0 = Date.now();
    for (let i = 0; i < meta.totalFrames; i++) {
      const b64 = await page.evaluate((fi) => window.renderFrameBase64(fi), i);
      if (!ff.stdin.write(Buffer.from(b64, 'base64'))) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i % 90 === 0 || i === meta.totalFrames - 1) {
        console.log(`Frame ${i + 1}/${meta.totalFrames} (${((Date.now() - t0) / 1000).toFixed(1)}s)`);
      }
    }
    ff.stdin.end();
    await ffDone;
    console.log(`Exported MP4: ${outMp4}`);

    // Contact sheet (24 frames, 1 frame/sec, 6x4 grid)
    const contactPath = path.join(OUT_DIR, `${meta.slug}-contact.jpg`);
    await new Promise((res, rej) => {
      const cs = spawn(ffmpegPath, [
        '-y', '-i', outMp4,
        '-vf', 'fps=1,scale=270:480:flags=neighbor,drawtext=text=\'%{pts\\:hms}\':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.65,tile=6x4',
        '-frames:v', '1', '-q:v', '3', contactPath,
      ], { stdio: 'inherit' });
      cs.on('close', (c) => (c === 0 ? res() : rej(new Error(`cs ${c}`))));
    });
    console.log(`Exported QA contact sheet: ${contactPath}`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((e) => { console.error(e); process.exit(1); });

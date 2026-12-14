import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import puppeteer from 'puppeteer';
import ffmpegPath from 'ffmpeg-static';

const ROOT = process.cwd();
const OUT_DIR = path.join(ROOT, 'out');
fs.mkdirSync(OUT_DIR, { recursive: true });

const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.mjs': 'application/javascript; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.ttf': 'font/ttf',
  '.wav': 'audio/wav',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
};

function fmtTime(sec) {
  const s = Math.max(0, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  return `${String(m).padStart(2, '0')}:${String(r).padStart(2, '0')}`;
}

function makeBar(frac, width = 24) {
  const filled = Math.round(Math.max(0, Math.min(1, frac)) * width);
  return '[' + '#'.repeat(filled) + '-'.repeat(width - filled) + ']';
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const cleanUrl = (req.url || '/').split('?')[0];
      const rel = cleanUrl === '/' ? '/preview.html' : cleanUrl;
      const fullPath = path.join(ROOT, decodeURIComponent(rel));
      if (!fullPath.startsWith(ROOT) || !fs.existsSync(fullPath) || fs.statSync(fullPath).isDirectory()) {
        res.writeHead(404); res.end('Not found'); return;
      }
      const ext = path.extname(fullPath).toLowerCase();
      res.writeHead(200, { 'Content-Type': MIME[ext] || 'application/octet-stream' });
      fs.createReadStream(fullPath).pipe(res);
    });
    server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port }));
  });
}

const filmArgIdx = process.argv.indexOf('--film');
const FILM_SLUG = filmArgIdx !== -1 && process.argv[filmArgIdx + 1] ? process.argv[filmArgIdx + 1] : 'submarine-door';
const FILM_REL = `./films/${FILM_SLUG}/film.json`;

async function run() {
  const overallStart = Date.now();
  const { server, port } = await startServer();
  console.log(`Static server listening on http://127.0.0.1:${port} (film: ${FILM_SLUG})`);

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--use-angle=swiftshader',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  try {
    const page = await browser.newPage();
    await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
    page.on('pageerror', (err) => console.error('[PAGE EXCEPTION]', err));

    await page.goto(`http://127.0.0.1:${port}/preview.html?export=1&film=${encodeURIComponent(FILM_REL)}`, { waitUntil: 'networkidle0' });
    await page.waitForFunction(() => window.__engineReady === true, { timeout: 30000 });

    const meta = await page.evaluate(() => window.__filmMeta);
    console.log(`Loaded "${meta.slug}": ${meta.totalFrames} frames @ ${meta.fps} fps (${meta.duration}s)`);

    const filmJson = JSON.parse(fs.readFileSync(path.join(ROOT, 'films', FILM_SLUG, 'film.json'), 'utf8'));
    const audioPath = path.join(ROOT, filmJson.vo || 'audio/mix.wav');
    const outMp4 = path.join(OUT_DIR, FILM_SLUG === 'submarine-door' ? 'final.mp4' : `${FILM_SLUG}.mp4`);

    const ffArgs = [
      '-y', '-loglevel', 'error',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-r', String(meta.fps),
      '-i', '-',
    ];
    if (fs.existsSync(audioPath)) ffArgs.push('-i', audioPath);
    ffArgs.push(
      '-c:v', 'libx264', '-profile:v', 'high', '-pix_fmt', 'yuv420p',
      '-crf', '16', '-preset', 'medium', '-r', String(meta.fps), '-movflags', '+faststart',
    );
    if (fs.existsSync(audioPath)) ffArgs.push('-c:a', 'aac', '-b:a', '192k', '-shortest');
    ffArgs.push(outMp4);

    const ff = spawn(ffmpegPath, ffArgs, { stdio: ['pipe', 'inherit', 'inherit'] });
    const ffDone = new Promise((resolve, reject) => {
      ff.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg exited ${code}`))));
    });

    const renderStart = Date.now();
    const stepLog = Math.max(15, Math.floor(meta.totalFrames / 30));
    for (let i = 0; i < meta.totalFrames; i++) {
      const b64 = await page.evaluate((fi) => window.renderFrameJpegBase64(fi), i);
      const buf = Buffer.from(b64, 'base64');
      if (!ff.stdin.write(buf)) {
        await new Promise((r) => ff.stdin.once('drain', r));
      }
      if (i === 0 || (i + 1) % stepLog === 0 || i === meta.totalFrames - 1) {
        const done = i + 1;
        const frac = done / meta.totalFrames;
        const elapsedSec = (Date.now() - renderStart) / 1000;
        const fpsNow = done / Math.max(0.01, elapsedSec);
        const etaSec = (meta.totalFrames - done) / Math.max(0.01, fpsNow);
        console.log(
          `${makeBar(frac)} ${(frac * 100).toFixed(1).padStart(5)}% | ${String(done).padStart(4)}/${meta.totalFrames} | ${fpsNow.toFixed(1)} fps | Elapsed: ${fmtTime(elapsedSec)} | ETA: ${fmtTime(etaSec)}`
        );
      }
    }
    ff.stdin.end();
    await ffDone;

    // Generate QA contact sheet (30 frames across full duration, 6x5 grid)
    const contactPath = path.join(OUT_DIR, FILM_SLUG === 'submarine-door' ? 'contact_sheet.jpg' : `${FILM_SLUG}-contact.jpg`);
    const sampleFps = (30 / meta.duration).toFixed(3);
    await new Promise((resolve, reject) => {
      const cs = spawn(ffmpegPath, [
        '-y', '-loglevel', 'error', '-i', outMp4,
        '-vf', `fps=${sampleFps},scale=270:480,drawtext=text='%{pts\\:hms}':x=8:y=8:fontsize=20:fontcolor=white:box=1:boxcolor=black@0.65,tile=6x5`,
        '-frames:v', '1', '-q:v', '3', contactPath,
      ], { stdio: 'inherit' });
      cs.on('close', (code) => (code === 0 ? resolve() : reject(new Error(`cs ${code}`))));
    });

    const totalSec = (Date.now() - overallStart) / 1000;
    console.log(`DONE! Exported ${outMp4} & ${contactPath} in ${fmtTime(totalSec)} (${totalSec.toFixed(1)}s total)`);
  } finally {
    await browser.close();
    server.close();
  }
}

run().catch((err) => { console.error(err); process.exit(1); });

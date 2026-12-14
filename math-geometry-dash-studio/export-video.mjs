import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer';
import ffmpegPath from 'ffmpeg-static';
import { preview } from 'vite';
import { PRESETS } from './src/math/blueprint.js';
import { synthesizeTrack, SAMPLE_RATE } from './src/audio/dspSynth.js';

function parseArgs() {
  const args = process.argv.slice(2);
  let blueprintPath = null;
  let fps = 60;
  let maxDuration = null;
  let targetUrl = null;
  let outFile = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--fps' && args[i + 1]) {
      fps = Math.max(15, Math.min(60, Number(args[++i]) || 60));
    } else if (args[i] === '--duration' && args[i + 1]) {
      maxDuration = Number(args[++i]) || null;
    } else if (args[i] === '--url' && args[i + 1]) {
      targetUrl = args[++i];
    } else if (args[i] === '--out' && args[i + 1]) {
      outFile = args[++i];
    } else if (!args[i].startsWith('--')) {
      blueprintPath = args[i];
    }
  }
  return { blueprintPath, fps, maxDuration, targetUrl, outFile };
}

function encodeWavBuffer(left, right, sampleRate = SAMPLE_RATE) {
  const numSamples = left.length;
  const dataSize = numSamples * 4;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(2, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * 4, 28);
  buf.writeUInt16LE(4, 32);
  buf.writeUInt16LE(16, 34);
  buf.write('data', 36);
  buf.writeUInt32LE(dataSize, 40);

  let offset = 44;
  for (let i = 0; i < numSamples; i++) {
    const l = Math.max(-1, Math.min(1, left[i]));
    const r = Math.max(-1, Math.min(1, right[i]));
    buf.writeInt16LE(Math.round(l < 0 ? l * 0x8000 : l * 0x7fff), offset);
    offset += 2;
    buf.writeInt16LE(Math.round(r < 0 ? r * 0x8000 : r * 0x7fff), offset);
    offset += 2;
  }
  return buf;
}

async function main() {
  const { blueprintPath, fps, maxDuration, targetUrl, outFile } = parseArgs();
  const blueprint = blueprintPath
    ? JSON.parse(fs.readFileSync(path.resolve(blueprintPath), 'utf-8'))
    : PRESETS[0];

  const outDir = path.resolve('out');
  fs.mkdirSync(outDir, { recursive: true });

  const slug = (blueprint.albumTitle || 'math-dash')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-');
  const wavPath = path.join(outDir, `${slug}-${Date.now()}-audio.wav`);
  const mp4Path = outFile
    ? path.resolve(outFile)
    : path.join(outDir, `${slug}-1080x1920-${fps}fps.mp4`);

  // 1. Synthesize deterministic stereo WAV
  console.log(`[1/3] Synthesizing pure math audio (${blueprint.bpm} BPM, ${blueprint.keyName})...`);
  const { left, right, sampleRate } = synthesizeTrack(blueprint, SAMPLE_RATE);
  fs.writeFileSync(wavPath, encodeWavBuffer(left, right, sampleRate));

  // 2. Use provided running server URL, or spin up Vite preview
  let server = null;
  let url = targetUrl;
  if (!url) {
    server = await preview({
      preview: { port: 4179, host: '127.0.0.1', strictPort: false },
    });
    url = `${server.resolvedUrls.local[0]}?render=1`;
  }
  console.log(`[2/3] Launching headless 1080x1920 renderer at ${url}`);

  const browser = await puppeteer.launch({
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--use-gl=angle',
      '--enable-webgl',
      '--ignore-gpu-blocklist',
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1080, height: 1920, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0' });

  // Inject blueprint if custom
  if (blueprintPath) {
    await page.evaluate((bp) => window.loadBlueprint(bp), blueprint);
  }
  await page.evaluate(() => document.fonts.ready);

  const duration = maxDuration ? Math.min(maxDuration, blueprint.totalDuration) : blueprint.totalDuration;
  const totalFrames = Math.ceil(duration * fps);
  console.log(`[3/3] Rendering ${totalFrames} frames (${duration.toFixed(2)}s @ ${fps}fps) -> ${mp4Path}`);

  // Pipe JPEG frames directly to FFmpeg & mux with WAV audio
  const ff = spawn(ffmpegPath, [
    '-y',
    '-f', 'image2pipe',
    '-vcodec', 'mjpeg',
    '-framerate', String(fps),
    '-i', 'pipe:0',
    '-i', wavPath,
    '-t', String(duration),
    '-c:v', 'libx264',
    '-preset', 'medium',
    '-crf', '18',
    '-pix_fmt', 'yuv420p',
    '-c:a', 'aac',
    '-b:a', '192k',
    '-shortest',
    '-movflags', '+faststart',
    mp4Path,
  ]);

  let ffErr = '';
  ff.stderr.on('data', (d) => {
    ffErr += d.toString();
  });

  const t0 = performance.now();
  for (let frame = 0; frame < totalFrames; frame++) {
    await page.evaluate((f, r) => window.renderFrame(f, r), frame, fps);
    const buf = await page.screenshot({ type: 'jpeg', quality: 94 });
    if (!ff.stdin.write(buf)) {
      await new Promise((resolve) => ff.stdin.once('drain', resolve));
    }
    if ((frame + 1) % Math.max(1, Math.floor(totalFrames / 40)) === 0 || frame === totalFrames - 1) {
      const pct = (((frame + 1) / totalFrames) * 100).toFixed(0);
      const sec = ((performance.now() - t0) / 1000).toFixed(1);
      console.log(`PROGRESS ${frame + 1}/${totalFrames} ${pct}% ${sec}s`);
    }
  }
  ff.stdin.end();

  const exitCode = await new Promise((resolve) => ff.on('close', resolve));
  await browser.close();
  if (server) server.httpServer.close();
  try {
    fs.unlinkSync(wavPath);
  } catch {}

  if (exitCode !== 0) {
    console.error('FFmpeg error:\n', ffErr);
    process.exit(exitCode);
  }

  const sizeMb = (fs.statSync(mp4Path).size / 1e6).toFixed(2);
  console.log(`✅ Done! Exported ${mp4Path} (${sizeMb} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

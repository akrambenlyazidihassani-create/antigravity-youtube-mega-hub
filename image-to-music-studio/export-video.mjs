import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import puppeteer from 'puppeteer';
import ffmpegPath from 'ffmpeg-static';
import { preview } from 'vite';
import { VECTOR_PRESETS } from './src/vision/imageToContour.js';
import { createImageMusicBlueprint } from './src/math/fourierMusic.js';
import { synthesizeImageTrack, SAMPLE_RATE } from './src/audio/imageSynth.js';
import { synthesizeBattleTrack } from './src/math/battleMode.js';
import { synthesizeFractalTrack } from './src/math/fractalFoldMode.js';
import { simulateRingEscape, synthesizeRingEscapeTrack } from './src/math/ringEscapeMode.js';
import { synthesizeMathExplainerTrack } from './src/math/mathExplainerMode.js';
import { synthesizeTrackCoverAudio } from './src/math/trackCoverMode.js';
import { synthesizeExcelArtTrack } from './src/math/excelArtMode.js';
import { synthesizeViralLabTrack } from './src/math/viralLabMode.js';
import { synthesizeOriginalIdeaTrack } from './src/math/originalIdeasMode.js';
import { synthesizeNotelyBounceAudio } from './src/math/notelyBounceMode.js';
import { synthesizeChopPixelsAudio } from './src/math/chopPixelsMode.js';

function parseArgs() {
  const args = process.argv.slice(2);
  let blueprintPath = null;
  let fps = 60;
  let maxDuration = null;
  let targetUrl = null;
  let outFile = null;
  let customWav = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--fps' && args[i + 1]) fps = Math.max(15, Math.min(60, Number(args[++i]) || 60));
    else if (args[i] === '--duration' && args[i + 1]) maxDuration = Number(args[++i]) || null;
    else if (args[i] === '--url' && args[i + 1]) targetUrl = args[++i];
    else if (args[i] === '--out' && args[i + 1]) outFile = args[++i];
    else if (args[i] === '--wav' && args[i + 1]) customWav = args[++i];
    else if (!args[i].startsWith('--')) blueprintPath = args[i];
  }
  return { blueprintPath, fps, maxDuration, targetUrl, outFile, customWav };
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
  const { blueprintPath, fps, maxDuration, targetUrl, outFile, customWav } = parseArgs();
  const blueprint = blueprintPath
    ? JSON.parse(fs.readFileSync(path.resolve(blueprintPath), 'utf-8'))
    : createImageMusicBlueprint({ ...VECTOR_PRESETS[0], rawPoints: VECTOR_PRESETS[0].points });

  const outDir = path.resolve('out');
  fs.mkdirSync(outDir, { recursive: true });
  const slug = (blueprint.shortName || 'image-sound').toLowerCase().replace(/[^a-z0-9]+/g, '-');
  const wavPath = customWav && fs.existsSync(customWav)
    ? path.resolve(customWav)
    : path.join(outDir, `${slug}-${Date.now()}-audio.wav`);
  const mp4Path = outFile ? path.resolve(outFile) : path.join(outDir, `${slug}-1080x1920-${fps}fps.mp4`);

  if (blueprint.mode === 'live' || blueprint.mode === 'arcade') {
    throw new Error(`Mode "${blueprint.mode}" is a real-time live stream mode and cannot be offline-exported to MP4.`);
  }
  if (blueprint.mode === 'rings' && !blueprint.sim) {
    blueprint.sim = simulateRingEscape(blueprint);
  }
  if (!customWav || !fs.existsSync(customWav)) {
    const { left, right, sampleRate } =
      blueprint.mode === 'battle'
        ? synthesizeBattleTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'fractal'
        ? synthesizeFractalTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'rings'
        ? synthesizeRingEscapeTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'math_explainer'
        ? synthesizeMathExplainerTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'track_cover'
        ? synthesizeTrackCoverAudio(blueprint)
        : blueprint.mode === 'excel_art'
        ? synthesizeExcelArtTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'viral_lab'
        ? synthesizeViralLabTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'original_idea'
        ? synthesizeOriginalIdeaTrack(blueprint, SAMPLE_RATE)
        : blueprint.mode === 'notely_bounce'
        ? synthesizeNotelyBounceAudio(blueprint)
        : blueprint.mode === 'chop_pixels'
        ? synthesizeChopPixelsAudio(blueprint, SAMPLE_RATE)
        : synthesizeImageTrack(blueprint, SAMPLE_RATE);
    fs.writeFileSync(wavPath, encodeWavBuffer(left, right, sampleRate));
  }

  let server = null;
  let url = targetUrl;
  if (!url) {
    server = await preview({ preview: { port: 4181, host: '127.0.0.1', strictPort: false } });
    url = `${server.resolvedUrls.local[0]}?render=1`;
  }

  const browser = await puppeteer.launch({
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox'],
  });

  const page = await browser.newPage();
  const vw = (blueprint.mode === 'rings' || blueprint.mode === 'math_explainer' || blueprint.mode === 'track_cover' || blueprint.mode === 'excel_art' || blueprint.mode === 'viral_lab' || blueprint.mode === 'original_idea' || blueprint.mode === 'notely_bounce' || blueprint.mode === 'chop_pixels') && blueprint.canvasW ? blueprint.canvasW : 1080;
  const vh = (blueprint.mode === 'rings' || blueprint.mode === 'math_explainer' || blueprint.mode === 'track_cover' || blueprint.mode === 'excel_art' || blueprint.mode === 'viral_lab' || blueprint.mode === 'original_idea' || blueprint.mode === 'notely_bounce' || blueprint.mode === 'chop_pixels') && blueprint.canvasH ? blueprint.canvasH : 1920;
  await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 1 });
  await page.goto(url, { waitUntil: 'networkidle0' });
  if (blueprintPath) {
    const bpForPage = blueprint.mode === 'rings' ? { ...blueprint, sim: undefined } : blueprint;
    await page.evaluate((bp) => window.loadBlueprint(bp), bpForPage);
  }
  await page.evaluate(() => document.fonts.ready);

  const duration = maxDuration ? Math.min(maxDuration, blueprint.totalDuration) : blueprint.totalDuration;
  const totalFrames = Math.ceil(duration * fps);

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
  ff.stderr.on('data', (d) => (ffErr += d.toString()));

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
  try { fs.unlinkSync(wavPath); } catch {}

  if (exitCode !== 0) {
    console.error('FFmpeg error:\n', ffErr);
    process.exit(exitCode);
  }
  console.log(`✅ Exported ${mp4Path}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

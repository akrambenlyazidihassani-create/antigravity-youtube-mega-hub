import fs from 'node:fs';
import path from 'node:path';
import { PRESETS } from './src/math/blueprint.js';
import { synthesizeTrack, SAMPLE_RATE } from './src/audio/dspSynth.js';

function encodeWavBuffer(left, right, sampleRate = SAMPLE_RATE) {
  const numSamples = left.length;
  const numChannels = 2;
  const bytesPerSample = 2;
  const dataSize = numSamples * numChannels * bytesPerSample;
  const buf = Buffer.alloc(44 + dataSize);

  buf.write('RIFF', 0);
  buf.writeUInt32LE(36 + dataSize, 4);
  buf.write('WAVE', 8);
  buf.write('fmt ', 12);
  buf.writeUInt32LE(16, 16);
  buf.writeUInt16LE(1, 20);
  buf.writeUInt16LE(numChannels, 22);
  buf.writeUInt32LE(sampleRate, 24);
  buf.writeUInt32LE(sampleRate * numChannels * bytesPerSample, 28);
  buf.writeUInt16LE(numChannels * bytesPerSample, 32);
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

// Optional CLI argument: path to an exported blueprint .json file
const blueprintArg = process.argv[2];
const blueprint = blueprintArg
  ? JSON.parse(fs.readFileSync(path.resolve(blueprintArg), 'utf-8'))
  : PRESETS[0];

const outDir = path.resolve('out');
fs.mkdirSync(outDir, { recursive: true });
const t0 = performance.now();
const { left, right, sampleRate } = synthesizeTrack(blueprint, SAMPLE_RATE);
const wavBuf = encodeWavBuffer(left, right, sampleRate);
const slug = (blueprint.albumTitle || 'math-track').toLowerCase().replace(/[^a-z0-9]+/g, '-');
const outPath = path.join(outDir, `${slug}-math.wav`);
fs.writeFileSync(outPath, wavBuf);
const ms = (performance.now() - t0).toFixed(0);
console.log(`Synthesized ${outPath} (${(wavBuf.length / 1e6).toFixed(2)} MB) in ${ms} ms`);

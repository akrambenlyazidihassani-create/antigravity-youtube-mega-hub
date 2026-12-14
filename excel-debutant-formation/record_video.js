const fs = require("fs");
const path = require("path");
const { spawn, execSync } = require("child_process");
const puppeteer = require("puppeteer-core");

const BASE_DIR = __dirname;
const INDEX_URL = "file:///" + path.join(BASE_DIR, "index.html").replace(/\\/g, "/") + "?record=1";
const AUDIO_PATH = path.join(BASE_DIR, "audio", "full_narration.m4a");
const OUTPUT_MP4 = path.join(BASE_DIR, "Formation_Excel_Debutant_FR.mp4");
const PREVIEW_DIR = path.join(BASE_DIR, "previews");

const CHROME_CANDIDATES = [
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
];

function findChrome() {
  for (const c of CHROME_CANDIDATES) {
    if (fs.existsSync(c)) return c;
  }
  throw new Error("Chrome/Edge executable not found.");
}

function findFfmpeg() {
  const out = execSync('python -c "import imageio_ffmpeg; print(imageio_ffmpeg.get_ffmpeg_exe())"', {
    encoding: "utf-8",
  }).trim();
  if (!fs.existsSync(out)) throw new Error("ffmpeg not found: " + out);
  return out;
}

async function main() {
  const previewOnly = process.argv.includes("--preview");
  const fps = 25;
  const chromePath = findChrome();
  const ffmpegPath = findFfmpeg();
  const manifest = JSON.parse(fs.readFileSync(path.join(BASE_DIR, "manifest.json"), "utf-8"));
  const totalDuration = manifest.total_duration;

  console.log(`Browser: ${chromePath}`);
  console.log(`FFmpeg:  ${ffmpegPath}`);
  console.log(`Duration: ${totalDuration.toFixed(2)}s`);

  const browser = await puppeteer.launch({
    executablePath: chromePath,
    headless: true,
    defaultViewport: { width: 1920, height: 1080, deviceScaleFactor: 1 },
    args: [
      "--no-sandbox",
      "--disable-setuid-sandbox",
      "--disable-dev-shm-usage",
      "--window-size=1920,1080",
      "--force-device-scale-factor=1",
    ],
  });

  const page = await browser.newPage();
  await page.setViewport({ width: 1920, height: 1080, deviceScaleFactor: 1 });
  await page.goto(INDEX_URL, { waitUntil: "networkidle0" });

  // Wait for fonts & initial render
  await page.evaluate(() => document.fonts.ready);

  if (previewOnly) {
    fs.mkdirSync(PREVIEW_DIR, { recursive: true });
    const samples = [
      { name: "01_intro.png", t: manifest.scenes[0].start_time + manifest.scenes[0].audio_duration * 0.85 },
      { name: "02_interface.png", t: manifest.scenes[1].start_time + manifest.scenes[1].audio_duration * 0.92 },
      { name: "04_format.png", t: manifest.scenes[3].start_time + manifest.scenes[3].audio_duration * 0.85 },
      { name: "05_somme.png", t: manifest.scenes[4].start_time + manifest.scenes[4].audio_duration * 0.86 },
      { name: "06_si.png", t: manifest.scenes[5].start_time + manifest.scenes[5].audio_duration * 0.68 },
      { name: "07_chart.png", t: manifest.scenes[6].start_time + manifest.scenes[6].audio_duration * 0.82 },
      { name: "08_outro.png", t: manifest.scenes[7].start_time + manifest.scenes[7].audio_duration * 0.72 },
    ];
    for (const s of samples) {
      await page.evaluate((t) => window.renderAtTime(t), s.t);
      const outPath = path.join(PREVIEW_DIR, s.name);
      await page.screenshot({ path: outPath, type: "png" });
      console.log(`Saved preview: ${outPath}`);
    }
    await browser.close();
    return;
  }

  // Full HD Video Capture via CDP -> FFmpeg pipe
  const cdp = await page.createCDPSession();
  const totalFrames = Math.ceil(totalDuration * fps);
  console.log(`Rendering ${totalFrames} frames @ ${fps} fps -> ${OUTPUT_MP4}`);

  const ffArgs = [
    "-y",
    "-f", "image2pipe",
    "-vcodec", "mjpeg",
    "-framerate", String(fps),
    "-i", "-",
    "-i", AUDIO_PATH,
    "-map", "0:v:0",
    "-map", "1:a:0",
    "-c:v", "libx264",
    "-preset", "fast",
    "-crf", "19",
    "-pix_fmt", "yuv420p",
    "-c:a", "copy",
    "-shortest",
    "-movflags", "+faststart",
    OUTPUT_MP4,
  ];

  const ff = spawn(ffmpegPath, ffArgs, { stdio: ["pipe", "inherit", "pipe"] });
  let ffErr = "";
  ff.stderr.on("data", (d) => {
    ffErr += d.toString();
  });

  const t0 = Date.now();
  for (let frame = 0; frame < totalFrames; frame++) {
    const t = frame / fps;
    await page.evaluate((sec) => window.renderAtTime(sec), t);
    const { data } = await cdp.send("Page.captureScreenshot", {
      format: "jpeg",
      quality: 92,
    });
    const buf = Buffer.from(data, "base64");
    if (!ff.stdin.write(buf)) {
      await new Promise((resolve) => ff.stdin.once("drain", resolve));
    }

    if (frame % 250 === 0 || frame === totalFrames - 1) {
      const pct = (((frame + 1) / totalFrames) * 100).toFixed(1);
      const elapsed = ((Date.now() - t0) / 1000).toFixed(1);
      console.log(`Progress: ${frame + 1}/${totalFrames} (${pct}%) — ${elapsed}s elapsed`);
    }
  }

  ff.stdin.end();
  const exitCode = await new Promise((resolve) => ff.on("close", resolve));
  await browser.close();

  if (exitCode !== 0) {
    console.error("FFmpeg failed:\n", ffErr.slice(-2000));
    process.exit(exitCode);
  }

  const stat = fs.statSync(OUTPUT_MP4);
  console.log(`DONE! ${OUTPUT_MP4} (${(stat.size / (1024 * 1024)).toFixed(2)} MB)`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});

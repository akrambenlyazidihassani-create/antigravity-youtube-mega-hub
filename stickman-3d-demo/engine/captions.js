import { easeOutBack, clamp } from './prng.js';

/**
 * Exact Section 8 Captions + Section 12 End-Frame Ink-Circle Iris Stamp.
 * Drawn on a 2D overlay canvas AFTER Three.js post-processing so text is never blurred or bloomed.
 */
export function renderOverlay(ctx, width, height, {
  time,
  fps,
  totalFrames,
  frameIndex,
  words = [],
  flashAlpha = 0,
  flashColor = '#ffffff',
  shotLabel = null,
}) {
  ctx.clearRect(0, 0, width, height);

  // Flash cut overlay (2-frame white/red flash on impacts/alarms)
  if (flashAlpha > 0.005) {
    ctx.save();
    ctx.fillStyle = flashColor;
    ctx.globalAlpha = clamp(flashAlpha, 0, 0.9);
    ctx.fillRect(0, 0, width, height);
    ctx.restore();
  }

  // Find active word
  let active = null;
  for (const w of words) {
    if (time >= w.t0 && time < w.t1) {
      active = w;
      break;
    }
  }

  if (active) {
    const elapsedFrames = (time - active.t0) * fps;
    const popT = clamp(elapsedFrames / 4, 0, 1); // 4-frame pop-in
    const popScale = 0.6 + 0.4 * easeOutBack(popT, 1.9);
    const emphasisMult = active.emphasis ? 1.15 : 1.0;

    const isArabic = /[\u0600-\u06FF]/.test(active.w);
    const fontSize = Math.round((isArabic ? 92 : 96) * (width / 1080));
    const strokeW = Math.round(18 * (width / 1080)); // thick readable black outline
    const yPos = Math.round(height * 0.71); // exact ~70% frame height

    ctx.save();
    ctx.direction = isArabic ? 'rtl' : 'ltr';
    ctx.translate(width / 2, yPos);
    ctx.scale(popScale * emphasisMult, popScale * emphasisMult);
    ctx.font = isArabic
      ? `800 ${fontSize}px "Tahoma", "Segoe UI", "Arial", sans-serif`
      : `800 ${fontSize}px "Poppins", "Arial Black", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';

    // Drop shadow
    ctx.shadowColor = 'rgba(0, 0, 0, 0.50)';
    ctx.shadowBlur = 8;
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 5;

    ctx.strokeStyle = '#000000';
    ctx.lineWidth = strokeW;
    ctx.strokeText(active.w, 0, 0);

    ctx.shadowColor = 'transparent';
    ctx.fillStyle = active.emphasis ? '#ffd84a' : '#ffffff';
    ctx.fillText(active.w, 0, 0);
    ctx.restore();
  }

  // 1-of-1 Signature House Touch: End-frame ink-circle iris stamp closing to black
  const irisFrames = 14;
  const framesLeft = totalFrames - 1 - frameIndex;
  if (framesLeft < irisFrames) {
    const p = clamp(1 - framesLeft / irisFrames, 0, 1);
    const maxR = Math.hypot(width, height) * 0.62;
    const r = Math.max(0, maxR * (1 - p * p));
    ctx.save();
    ctx.fillStyle = '#14100f';
    ctx.beginPath();
    ctx.rect(0, 0, width, height);
    if (r > 1) {
      ctx.arc(width / 2, height * 0.46, r, 0, Math.PI * 2, true);
    }
    ctx.fill('evenodd');
    if (r > 3) {
      ctx.strokeStyle = '#231a17';
      ctx.lineWidth = 10;
      ctx.beginPath();
      ctx.arc(width / 2, height * 0.46, r, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();
  }

  // Optional debug HUD for preview.html
  if (shotLabel) {
    ctx.save();
    ctx.fillStyle = 'rgba(15, 18, 24, 0.72)';
    ctx.fillRect(20, 20, 420, 44);
    ctx.fillStyle = '#ffffff';
    ctx.font = '700 22px monospace';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText(shotLabel, 34, 42);
    ctx.restore();
  }
}

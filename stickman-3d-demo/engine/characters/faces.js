import * as THREE from 'three';

const INK = '#231a17';

/**
 * Draws a crisp 512x512 face expression onto a Canvas2D and returns a CanvasTexture.
 * Supports instant swaps timed to narration words.
 */
export function createFaceCanvas() {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return { canvas, ctx: canvas.getContext('2d'), tex };
}

export function drawFace(faceObj, {
  eyes = 'dot',
  brows = 'flat',
  mouth = 'smirk',
  extras = [],
  sweatOffset = 0,
} = {}) {
  const { canvas, ctx, tex } = faceObj;
  const W = canvas.width;
  const H = canvas.height;
  ctx.clearRect(0, 0, W, H);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';

  const lx = W * 0.37;
  const rx = W * 0.63;
  const ey = H * 0.47;

  // Blush (behind eyes)
  if (extras.includes('blush')) {
    ctx.fillStyle = 'rgba(242, 118, 118, 0.35)';
    ctx.beginPath();
    ctx.ellipse(W * 0.27, H * 0.58, 34, 18, 0, 0, Math.PI * 2);
    ctx.ellipse(W * 0.73, H * 0.58, 34, 18, 0, 0, Math.PI * 2);
    ctx.fill();
  }

  // EYES
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;

  if (eyes === 'dot') {
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.ellipse(x, ey, 16, 20, 0, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (eyes === 'smug') {
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(x, ey + 6, 15, 0, Math.PI * 2);
      ctx.fill();
      // White clip over top half + flat lid line
      ctx.fillStyle = '#fbfbf9';
      ctx.fillRect(x - 24, ey - 20, 48, 22);
      ctx.fillStyle = INK;
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.moveTo(x - 24, ey + 2);
      ctx.lineTo(x + 24, ey + 2);
      ctx.stroke();
    }
  } else if (eyes === 'wide') {
    for (const x of [lx, rx]) {
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 11;
      ctx.beginPath();
      ctx.arc(x, ey, 38, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x, ey, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (eyes === 'happy') {
    ctx.lineWidth = 13;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(x, ey + 14, 24, Math.PI * 1.15, Math.PI * 1.85);
      ctx.stroke();
    }
  } else if (eyes === 'squint') {
    ctx.lineWidth = 13;
    // Left >
    ctx.beginPath();
    ctx.moveTo(lx - 20, ey - 16);
    ctx.lineTo(lx + 16, ey);
    ctx.lineTo(lx - 20, ey + 16);
    ctx.stroke();
    // Right <
    ctx.beginPath();
    ctx.moveTo(rx + 20, ey - 16);
    ctx.lineTo(rx - 16, ey);
    ctx.lineTo(rx + 20, ey + 16);
    ctx.stroke();
  } else if (eyes === 'side') {
    for (const x of [lx, rx]) {
      ctx.fillStyle = '#ffffff';
      ctx.lineWidth = 9;
      ctx.beginPath();
      ctx.ellipse(x, ey, 24, 22, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = INK;
      ctx.beginPath();
      ctx.arc(x + 9, ey + 2, 10, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (eyes === 'sleep') {
    ctx.lineWidth = 11;
    for (const x of [lx, rx]) {
      ctx.beginPath();
      ctx.arc(x, ey - 8, 22, Math.PI * 0.15, Math.PI * 0.85);
      ctx.stroke();
    }
  }

  // BROWS
  ctx.strokeStyle = INK;
  ctx.lineWidth = 13;
  const by = eyes === 'wide' ? ey - 56 : ey - 42;
  if (brows === 'flat') {
    ctx.beginPath();
    ctx.moveTo(lx - 24, by); ctx.lineTo(lx + 24, by);
    ctx.moveTo(rx - 24, by); ctx.lineTo(rx + 24, by);
    ctx.stroke();
  } else if (brows === 'raised') {
    ctx.beginPath();
    ctx.arc(lx, by + 18, 28, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, by + 18, 28, Math.PI * 1.2, Math.PI * 1.8);
    ctx.stroke();
  } else if (brows === 'angry') {
    ctx.beginPath();
    ctx.moveTo(lx - 26, by - 10); ctx.lineTo(lx + 24, by + 14);
    ctx.moveTo(rx + 26, by - 10); ctx.lineTo(rx - 24, by + 14);
    ctx.stroke();
  } else if (brows === 'worried') {
    ctx.beginPath();
    ctx.moveTo(lx - 26, by + 14); ctx.lineTo(lx + 24, by - 10);
    ctx.moveTo(rx + 26, by + 14); ctx.lineTo(rx - 24, by - 10);
    ctx.stroke();
  } else if (brows === 'one-up') {
    ctx.beginPath();
    ctx.moveTo(lx - 24, by + 4); ctx.lineTo(lx + 24, by + 4);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(rx, by + 10, 26, Math.PI * 1.15, Math.PI * 1.85);
    ctx.stroke();
  }

  // MOUTH
  const my = H * 0.67;
  ctx.strokeStyle = INK;
  ctx.fillStyle = INK;
  ctx.lineWidth = 12;

  if (mouth === 'line') {
    ctx.beginPath();
    ctx.moveTo(W * 0.43, my);
    ctx.lineTo(W * 0.57, my);
    ctx.stroke();
  } else if (mouth === 'smirk') {
    ctx.beginPath();
    ctx.moveTo(W * 0.42, my + 4);
    ctx.quadraticCurveTo(W * 0.52, my + 10, W * 0.60, my - 10);
    ctx.stroke();
  } else if (mouth === 'o') {
    ctx.fillStyle = '#3a1a1a';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, my + 2, 22, 26, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'open-shout') {
    ctx.fillStyle = '#3a1518';
    ctx.beginPath();
    ctx.moveTo(W * 0.37, my - 14);
    ctx.lineTo(W * 0.63, my - 14);
    ctx.quadraticCurveTo(W * 0.64, my + 52, W * 0.5, my + 52);
    ctx.quadraticCurveTo(W * 0.36, my + 52, W * 0.37, my - 14);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Red tongue
    ctx.fillStyle = '#e04f5f';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, my + 34, 30, 14, 0, 0, Math.PI * 2);
    ctx.fill();
  } else if (mouth === 'grin-teeth') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(W * 0.36, my - 18, W * 0.28, 42, 16);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 6;
    for (let i = 1; i <= 3; i++) {
      const tx = W * (0.36 + (0.28 * i) / 4);
      ctx.beginPath();
      ctx.moveTo(tx, my - 16);
      ctx.lineTo(tx, my + 22);
      ctx.stroke();
    }
  } else if (mouth === 'grimace') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.roundRect(W * 0.35, my - 12, W * 0.30, 36, 12);
    ctx.fill();
    ctx.stroke();
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(W * 0.36, my + 6);
    ctx.lineTo(W * 0.64, my + 6);
    ctx.stroke();
    for (let i = 1; i <= 4; i++) {
      const tx = W * (0.35 + (0.30 * i) / 5);
      ctx.beginPath();
      ctx.moveTo(tx, my - 10);
      ctx.lineTo(tx, my + 22);
      ctx.stroke();
    }
  } else if (mouth === 'talk-a') {
    ctx.fillStyle = '#3a1518';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, my + 6, 30, 22, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  } else if (mouth === 'talk-e') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.ellipse(W * 0.5, my + 4, 34, 15, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // EXTRAS
  if (extras.includes('sweat-drop')) {
    const sx = W * 0.78;
    const sy = H * 0.26 + sweatOffset;
    ctx.fillStyle = '#7ad4ff';
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    ctx.beginPath();
    ctx.moveTo(sx, sy - 26);
    ctx.quadraticCurveTo(sx + 22, sy + 8, sx, sy + 24);
    ctx.quadraticCurveTo(sx - 22, sy + 8, sx, sy - 26);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // tiny white glint
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(sx - 5, sy + 6, 5, 0, Math.PI * 2);
    ctx.fill();
  }

  if (extras.includes('stress-lines')) {
    ctx.strokeStyle = INK;
    ctx.lineWidth = 8;
    for (let i = 0; i < 3; i++) {
      const a = -0.9 + i * 0.35;
      ctx.beginPath();
      ctx.moveTo(W * 0.8 + Math.cos(a) * 18, H * 0.22 + Math.sin(a) * 18);
      ctx.lineTo(W * 0.8 + Math.cos(a) * 44, H * 0.22 + Math.sin(a) * 44);
      ctx.stroke();
    }
  }

  tex.needsUpdate = true;
}

import * as THREE from 'three';
import { createFaceCanvas, drawFace } from './faces.js';
import { easeOutBack, lerp, clamp } from '../prng.js';

const INK_COLOR = 0x231a17;

/**
 * Builds a flat 2D ribbon mesh along a quadratic Bézier curve (rubber-hose limb).
 */
function buildBezierRibbonGeometry(p0, ctrl, p1, halfWidth, segments = 14) {
  const positions = [];
  const indices = [];
  const pts = [];
  for (let i = 0; i <= segments; i++) {
    const t = i / segments;
    const mt = 1 - t;
    const x = mt * mt * p0[0] + 2 * mt * t * ctrl[0] + t * t * p1[0];
    const y = mt * mt * p0[1] + 2 * mt * t * ctrl[1] + t * t * p1[1];
    pts.push([x, y]);
  }
  for (let i = 0; i <= segments; i++) {
    const prev = pts[Math.max(0, i - 1)];
    const next = pts[Math.min(segments, i + 1)];
    let dx = next[0] - prev[0];
    let dy = next[1] - prev[1];
    const len = Math.hypot(dx, dy) || 1;
    dx /= len;
    dy /= len;
    const nx = -dy * halfWidth;
    const ny = dx * halfWidth;
    positions.push(pts[i][0] + nx, pts[i][1] + ny, 0);
    positions.push(pts[i][0] - nx, pts[i][1] - ny, 0);
    if (i < segments) {
      const a = i * 2;
      indices.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

/**
 * Creates a painted 2D CanvasTexture for the head or jelly-bean body
 * with ink outline, dynamic light/shadow crescent, outfit details, and rim light.
 */
function createHeadTexture(lightDirX = -1, ambientTint = '#ffffff', rimColor = null) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  const cx = S / 2, cy = S / 2;
  const rx = S * 0.44, ry = S * 0.405; // 1.0 W x 0.92 H

  ctx.save();
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.clip();

  // Base warm white
  ctx.fillStyle = '#fbfbf9';
  ctx.fillRect(0, 0, S, S);

  // Shading crescent on side away from key light
  const shadowSide = lightDirX >= 0 ? -1 : 1;
  const gx0 = cx + shadowSide * rx * 0.25;
  const gx1 = cx + shadowSide * rx * 1.15;
  const grad = ctx.createLinearGradient(gx0, cy, gx1, cy);
  grad.addColorStop(0, 'rgba(216, 217, 226, 0)');
  grad.addColorStop(1, 'rgba(182, 186, 204, 0.72)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, S, S);

  // Scene ambient tint multiply
  if (ambientTint && ambientTint !== '#ffffff') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = ambientTint;
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  // Optional rim light stroke on lower/lit edge
  if (rimColor) {
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 14;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx - 5, ry - 5, 0, Math.PI * 0.15, Math.PI * 0.85);
    ctx.stroke();
  }

  // Thick warm brown-black ink outline
  ctx.strokeStyle = '#231a17';
  ctx.lineWidth = 20;
  ctx.beginPath();
  ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBodyTexture({
  color = '#2fb5a6',
  nametag = '',
  style = 'bean',
  lightDirX = -1,
  ambientTint = '#ffffff',
  rimColor = null,
}) {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');

  // Jelly-bean / capsule silhouette (wider at bottom)
  function traceBean() {
    ctx.beginPath();
    if (style === 'capsule-tall') {
      ctx.moveTo(S * 0.23, S * 0.14);
      ctx.quadraticCurveTo(S * 0.50, S * 0.04, S * 0.77, S * 0.14);
      ctx.quadraticCurveTo(S * 0.85, S * 0.55, S * 0.80, S * 0.84);
      ctx.quadraticCurveTo(S * 0.50, S * 0.96, S * 0.20, S * 0.84);
      ctx.quadraticCurveTo(S * 0.15, S * 0.55, S * 0.23, S * 0.14);
    } else {
      ctx.moveTo(S * 0.25, S * 0.18);
      ctx.quadraticCurveTo(S * 0.50, S * 0.06, S * 0.75, S * 0.18);
      ctx.quadraticCurveTo(S * 0.87, S * 0.56, S * 0.82, S * 0.82);
      ctx.quadraticCurveTo(S * 0.50, S * 0.96, S * 0.18, S * 0.82);
      ctx.quadraticCurveTo(S * 0.13, S * 0.56, S * 0.25, S * 0.18);
    }
    ctx.closePath();
  }

  ctx.save();
  traceBean();
  ctx.clip();

  // Base outfit colour with gentle vertical gradient (10% darker at bottom)
  const vgrad = ctx.createLinearGradient(0, S * 0.1, 0, S * 0.92);
  vgrad.addColorStop(0, color);
  vgrad.addColorStop(1, '#1c1816');
  ctx.fillStyle = color;
  ctx.fillRect(0, 0, S, S);
  ctx.globalAlpha = 0.18;
  ctx.fillStyle = vgrad;
  ctx.fillRect(0, 0, S, S);
  ctx.globalAlpha = 1;

  // Light/shadow split
  const shadowSide = lightDirX >= 0 ? -1 : 1;
  const sgrad = ctx.createLinearGradient(S * 0.5, 0, S * 0.5 + shadowSide * S * 0.42, 0);
  sgrad.addColorStop(0, 'rgba(0,0,0,0)');
  sgrad.addColorStop(1, 'rgba(20,16,32,0.32)');
  ctx.fillStyle = sgrad;
  ctx.fillRect(0, 0, S, S);

  // Collar V + buttons
  ctx.strokeStyle = '#231a17';
  ctx.lineWidth = 10;
  ctx.fillStyle = '#fbfbf9';
  ctx.beginPath();
  ctx.moveTo(S * 0.39, S * 0.12);
  ctx.lineTo(S * 0.50, S * 0.28);
  ctx.lineTo(S * 0.61, S * 0.12);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  for (let i = 0; i < 3; i++) {
    ctx.fillStyle = '#fbfbf9';
    ctx.beginPath();
    ctx.arc(S * 0.50, S * (0.37 + i * 0.11), 11, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  // Nametag
  if (nametag) {
    ctx.fillStyle = '#fbfbf9';
    ctx.strokeStyle = '#231a17';
    ctx.lineWidth = 7;
    ctx.fillRect(S * 0.53, S * 0.28, S * 0.24, S * 0.11);
    ctx.strokeRect(S * 0.53, S * 0.28, S * 0.24, S * 0.11);
    ctx.fillStyle = '#231a17';
    ctx.font = '800 32px "Poppins", Arial, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(nametag, S * 0.65, S * 0.338);
  }

  // Pocket on left
  ctx.strokeStyle = '#231a17';
  ctx.lineWidth = 8;
  ctx.strokeRect(S * 0.25, S * 0.30, S * 0.14, S * 0.13);

  // Ambient tint
  if (ambientTint && ambientTint !== '#ffffff') {
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = ambientTint;
    ctx.fillRect(0, 0, S, S);
    ctx.globalCompositeOperation = 'source-over';
  }
  ctx.restore();

  if (rimColor) {
    ctx.save();
    traceBean();
    ctx.strokeStyle = rimColor;
    ctx.lineWidth = 14;
    ctx.stroke();
    ctx.restore();
  }

  // Thick ink outline
  traceBean();
  ctx.strokeStyle = '#231a17';
  ctx.lineWidth = 20;
  ctx.stroke();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createHairOrHatTexture(kind = 'tuft-orange') {
  const S = 512;
  const c = document.createElement('canvas');
  c.width = S; c.height = S;
  const ctx = c.getContext('2d');
  ctx.strokeStyle = '#231a17';
  ctx.lineWidth = 18;
  ctx.lineJoin = 'round';

  if (kind === 'tuft-orange') {
    ctx.fillStyle = '#c86428';
    ctx.beginPath();
    ctx.moveTo(S * 0.12, S * 0.55);
    ctx.quadraticCurveTo(S * 0.14, S * 0.22, S * 0.34, S * 0.18);
    ctx.lineTo(S * 0.44, S * 0.06);
    ctx.lineTo(S * 0.55, S * 0.17);
    ctx.lineTo(S * 0.66, S * 0.09);
    ctx.lineTo(S * 0.72, S * 0.22);
    ctx.quadraticCurveTo(S * 0.88, S * 0.28, S * 0.88, S * 0.55);
    ctx.quadraticCurveTo(S * 0.65, S * 0.36, S * 0.50, S * 0.42);
    ctx.quadraticCurveTo(S * 0.32, S * 0.34, S * 0.12, S * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'tuft-brown') {
    ctx.fillStyle = '#6b4226';
    ctx.beginPath();
    ctx.moveTo(S * 0.12, S * 0.55);
    ctx.quadraticCurveTo(S * 0.14, S * 0.22, S * 0.34, S * 0.18);
    ctx.lineTo(S * 0.45, S * 0.06);
    ctx.lineTo(S * 0.56, S * 0.17);
    ctx.lineTo(S * 0.68, S * 0.10);
    ctx.lineTo(S * 0.74, S * 0.22);
    ctx.quadraticCurveTo(S * 0.88, S * 0.28, S * 0.88, S * 0.55);
    ctx.quadraticCurveTo(S * 0.65, S * 0.36, S * 0.50, S * 0.42);
    ctx.quadraticCurveTo(S * 0.32, S * 0.34, S * 0.12, S * 0.55);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'side-part-black') {
    ctx.fillStyle = '#252124';
    ctx.beginPath();
    ctx.moveTo(S * 0.12, S * 0.54);
    ctx.quadraticCurveTo(S * 0.12, S * 0.14, S * 0.52, S * 0.14);
    ctx.quadraticCurveTo(S * 0.88, S * 0.14, S * 0.88, S * 0.54);
    ctx.quadraticCurveTo(S * 0.66, S * 0.30, S * 0.36, S * 0.38);
    ctx.quadraticCurveTo(S * 0.24, S * 0.30, S * 0.12, S * 0.54);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (kind === 'naval-cap') {
    // Navy cap crown
    ctx.fillStyle = '#203661';
    ctx.beginPath();
    ctx.moveTo(S * 0.14, S * 0.48);
    ctx.quadraticCurveTo(S * 0.10, S * 0.16, S * 0.50, S * 0.14);
    ctx.quadraticCurveTo(S * 0.90, S * 0.16, S * 0.86, S * 0.48);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Visor
    ctx.fillStyle = '#15223d';
    ctx.beginPath();
    ctx.ellipse(S * 0.50, S * 0.48, S * 0.40, S * 0.08, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    // Gold badge
    ctx.fillStyle = '#f5c518';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.arc(S * 0.50, S * 0.31, S * 0.065, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// Pose library: limb targets in body-local coordinates (head diameter H = 0.56 world units)
export const POSES = {
  stand: {
    lArm: { ctrl: [-0.36, 0.72], end: [-0.34, 0.50] },
    rArm: { ctrl: [0.36, 0.72], end: [0.34, 0.50] },
    lLeg: { ctrl: [-0.14, 0.28], end: [-0.15, 0.0] },
    rLeg: { ctrl: [0.14, 0.28], end: [0.15, 0.0] },
    bodyTilt: 0, headTilt: 0,
  },
  'hand-on-hip': {
    lArm: { ctrl: [-0.46, 0.72], end: [-0.24, 0.56] },
    rArm: { ctrl: [0.44, 0.76], end: [0.46, 0.62] },
    lLeg: { ctrl: [-0.14, 0.28], end: [-0.16, 0.0] },
    rLeg: { ctrl: [0.15, 0.28], end: [0.18, 0.0] },
    bodyTilt: -0.04, headTilt: 0.05,
  },
  'arms-crossed': {
    lArm: { ctrl: [-0.38, 0.68], end: [0.14, 0.66] },
    rArm: { ctrl: [0.38, 0.66], end: [-0.14, 0.62] },
    lLeg: { ctrl: [-0.13, 0.28], end: [-0.14, 0.0] },
    rLeg: { ctrl: [0.13, 0.28], end: [0.14, 0.0] },
    bodyTilt: 0.02, headTilt: -0.04,
  },
  pull: {
    lArm: { ctrl: [0.15, 0.86], end: [0.46, 0.82] },
    rArm: { ctrl: [0.22, 0.70], end: [0.48, 0.72] },
    lLeg: { ctrl: [-0.28, 0.26], end: [-0.32, 0.0] },
    rLeg: { ctrl: [0.10, 0.26], end: [0.20, 0.0] },
    bodyTilt: 0.16, headTilt: -0.10,
  },
  shock: {
    lArm: { ctrl: [-0.46, 0.96], end: [-0.34, 1.18] },
    rArm: { ctrl: [0.46, 0.96], end: [0.34, 1.18] },
    lLeg: { ctrl: [-0.20, 0.26], end: [-0.24, 0.02] },
    rLeg: { ctrl: [0.20, 0.26], end: [0.24, 0.02] },
    bodyTilt: -0.06, headTilt: 0.04,
  },
  point: {
    lArm: { ctrl: [-0.42, 0.70], end: [-0.24, 0.55] },
    rArm: { ctrl: [0.40, 0.92], end: [0.64, 0.96] },
    lLeg: { ctrl: [-0.14, 0.28], end: [-0.16, 0.0] },
    rLeg: { ctrl: [0.16, 0.28], end: [0.20, 0.0] },
    bodyTilt: -0.05, headTilt: 0.03,
  },
  'jump-back': {
    lArm: { ctrl: [-0.50, 0.92], end: [-0.52, 1.14] },
    rArm: { ctrl: [0.50, 0.92], end: [0.52, 1.14] },
    lLeg: { ctrl: [-0.26, 0.28], end: [-0.34, 0.06] },
    rLeg: { ctrl: [0.26, 0.28], end: [0.34, 0.06] },
    bodyTilt: 0.10, headTilt: -0.08,
  },
};

export class StickCharacter {
  constructor(id, cfg = {}) {
    this.id = id;
    this.cfg = cfg;
    this.H = cfg.H ?? 0.56; // Head diameter in world units -> total height ~ 3H ≈ 1.68m
    this.group = new THREE.Group();
    this.rigGroup = new THREE.Group();
    this.group.add(this.rigGroup);

    this.bodyGroup = new THREE.Group();
    this.rigGroup.add(this.bodyGroup);

    this.headGroup = new THREE.Group();
    this.headGroup.position.set(0, this.H * 2.15, 0.02);
    this.bodyGroup.add(this.headGroup);

    // Textures & planes
    const bodyH = this.H * (cfg.bodyH ?? 1.05);
    const bodyW = this.H * 0.96;

    this.bodyMat = new THREE.MeshBasicMaterial({
      map: createBodyTexture({
        color: cfg.color || '#2fb5a6',
        nametag: cfg.nametag || '',
        style: cfg.body || 'bean',
      }),
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
    });
    this.bodyMesh = new THREE.Mesh(new THREE.PlaneGeometry(bodyW * 1.25, bodyH * 1.25), this.bodyMat);
    this.bodyMesh.position.set(0, this.H * 1.18, 0.01);
    this.bodyMesh.castShadow = true;
    this.bodyGroup.add(this.bodyMesh);

    this.headMat = new THREE.MeshBasicMaterial({
      map: createHeadTexture(),
      transparent: true,
      alphaTest: 0.15,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.headMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.H * 1.22, this.H * 1.22), this.headMat);
    this.headMesh.castShadow = true;
    this.headGroup.add(this.headMesh);

    // Face overlay plane
    this.faceCanvas = createFaceCanvas();
    drawFace(this.faceCanvas, { eyes: 'dot', brows: 'flat', mouth: 'smirk' });
    this.faceMat = new THREE.MeshBasicMaterial({
      map: this.faceCanvas.tex,
      transparent: true,
      depthWrite: false,
      side: THREE.DoubleSide,
      toneMapped: false,
    });
    this.faceMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.H * 1.02, this.H * 1.02), this.faceMat);
    this.faceMesh.position.set(0, 0, 0.025);
    this.faceMesh.renderOrder = 2;
    this.headGroup.add(this.faceMesh);

    // Hair / hat
    if (cfg.hair) {
      const hairMat = new THREE.MeshBasicMaterial({
        map: createHairOrHatTexture(cfg.hair),
        transparent: true,
        alphaTest: 0.15,
        side: THREE.DoubleSide,
      });
      const hairMesh = new THREE.Mesh(new THREE.PlaneGeometry(this.H * 1.32, this.H * 1.32), hairMat);
      hairMesh.position.set(0, this.H * 0.14, 0.02);
      hairMesh.castShadow = true;
      this.headGroup.add(hairMesh);
    }

    // Limbs + hands + feet + 1-of-1 white highlight spark on dot-hands
    this.limbMat = new THREE.MeshBasicMaterial({ color: INK_COLOR, side: THREE.DoubleSide });
    this.sparkMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
    this.limbs = {};
    for (const name of ['lArm', 'rArm', 'lLeg', 'rLeg']) {
      const mesh = new THREE.Mesh(new THREE.BufferGeometry(), this.limbMat);
      mesh.position.z = name.includes('Arm') ? 0.018 : -0.005;
      mesh.castShadow = true;
      this.bodyGroup.add(mesh);
      this.limbs[name] = mesh;
    }

    const handGeo = new THREE.CircleGeometry(this.H * 0.075, 16);
    const sparkGeo = new THREE.CircleGeometry(this.H * 0.022, 10);
    this.hands = {};
    for (const side of ['lHand', 'rHand']) {
      const g = new THREE.Group();
      const dot = new THREE.Mesh(handGeo, this.limbMat);
      dot.castShadow = true;
      const spark = new THREE.Mesh(sparkGeo, this.sparkMat);
      spark.position.set(-this.H * 0.022, this.H * 0.022, 0.004);
      g.add(dot, spark);
      g.position.z = 0.022;
      this.bodyGroup.add(g);
      this.hands[side] = g;
    }

    const footGeo = new THREE.CircleGeometry(this.H * 0.08, 14);
    footGeo.scale(1.5, 0.72, 1);
    this.feet = {};
    for (const side of ['lFoot', 'rFoot']) {
      const m = new THREE.Mesh(footGeo, this.limbMat);
      m.position.z = -0.004;
      m.castShadow = true;
      this.bodyGroup.add(m);
      this.feet[side] = m;
    }

    this._lastLightingKey = '';
    this._lastFaceKey = '';
  }

  setSceneTint(lightDirX, ambientTint, rimColor) {
    const key = `${Math.sign(lightDirX)}|${ambientTint}|${rimColor || ''}`;
    if (key === this._lastLightingKey) return;
    this._lastLightingKey = key;
    this.headMat.map = createHeadTexture(lightDirX, ambientTint, rimColor);
    this.headMat.needsUpdate = true;
    this.bodyMat.map = createBodyTexture({
      color: this.cfg.color || '#2fb5a6',
      nametag: this.cfg.nametag || '',
      style: this.cfg.body || 'bean',
      lightDirX,
      ambientTint,
      rimColor,
    });
    this.bodyMat.needsUpdate = true;
  }

  /**
   * Cylindrical billboard: faces camera around world Y axis only so character stays upright.
   */
  faceCamera(camera) {
    const dx = camera.position.x - this.group.position.x;
    const dz = camera.position.z - this.group.position.z;
    this.group.rotation.y = Math.atan2(dx, dz);
  }

  updatePose({
    poseName = 'stand',
    prevPoseName = null,
    poseBlend = 1,
    time = 0,
    seedOffset = 0,
    squash = 1,
    face = { eyes: 'dot', brows: 'flat', mouth: 'smirk', extras: [] },
    flipX = false,
  }) {
    const pB = POSES[poseName] || POSES.stand;
    const pA = prevPoseName && POSES[prevPoseName] ? POSES[prevPoseName] : pB;
    const k = easeOutBack(clamp(poseBlend, 0, 1));

    // Idle breathing squash ±1.5% at 0.4 Hz + subtle head bob
    const breath = 1 + Math.sin((time + seedOffset) * Math.PI * 2 * 0.4) * 0.015;
    const finalSquash = squash * breath;
    this.rigGroup.scale.set((flipX ? -1 : 1) / Math.sqrt(finalSquash), finalSquash, 1);

    this.bodyGroup.rotation.z = lerp(pA.bodyTilt, pB.bodyTilt, k);
    this.headGroup.rotation.z = lerp(pA.headTilt, pB.headTilt, k) + Math.sin((time + seedOffset) * 2.4) * 0.025;
    this.headGroup.position.y = this.H * 2.12 + Math.sin((time + seedOffset) * 2.5) * 0.008;

    // Periodic 2-frame blink every ~3.2s unless wide/squint
    const blinkCycle = (time + seedOffset * 1.7) % 3.2;
    const isBlinking = blinkCycle > 3.12 && face.eyes !== 'wide' && face.eyes !== 'squint';
    const eyes = isBlinking ? 'sleep' : (face.eyes || 'dot');
    const sweatOff = (face.extras || []).includes('sweat-drop') ? ((time * 120) % 65) : 0;
    const faceKey = `${eyes}|${face.brows}|${face.mouth}|${(face.extras || []).join(',')}|${Math.round(sweatOff)}`;
    if (faceKey !== this._lastFaceKey) {
      this._lastFaceKey = faceKey;
      drawFace(this.faceCanvas, {
        eyes,
        brows: face.brows || 'flat',
        mouth: face.mouth || 'smirk',
        extras: face.extras || [],
        sweatOffset: sweatOff,
      });
    }

    // Update rubber-hose Bézier limbs
    const s = this.H / 0.56;
    const limbHalfW = 0.027 * s;
    const roots = {
      lArm: [-0.22 * s, 0.84 * s],
      rArm: [0.22 * s, 0.84 * s],
      lLeg: [-0.12 * s, 0.46 * s],
      rLeg: [0.12 * s, 0.46 * s],
    };

    for (const key of ['lArm', 'rArm', 'lLeg', 'rLeg']) {
      const cx = lerp(pA[key].ctrl[0], pB[key].ctrl[0], k) * s;
      const cy = lerp(pA[key].ctrl[1], pB[key].ctrl[1], k) * s;
      const ex = lerp(pA[key].end[0], pB[key].end[0], k) * s;
      const ey = lerp(pA[key].end[1], pB[key].end[1], k) * s;

      this.limbs[key].geometry.dispose();
      this.limbs[key].geometry = buildBezierRibbonGeometry(roots[key], [cx, cy], [ex, ey], limbHalfW);

      if (key === 'lArm') this.hands.lHand.position.set(ex, ey, 0.022);
      if (key === 'rArm') this.hands.rHand.position.set(ex, ey, 0.022);
      if (key === 'lLeg') this.feet.lFoot.position.set(ex - 0.03 * s, Math.max(0.03 * s, ey), -0.004);
      if (key === 'rLeg') this.feet.rFoot.position.set(ex + 0.03 * s, Math.max(0.03 * s, ey), -0.004);
    }
  }
}

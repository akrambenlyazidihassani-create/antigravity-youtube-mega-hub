import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function easeOutBack(x) {
  const t = clamp(x, 0, 1);
  const c1 = 1.70158;
  const c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}

function smoothstep(edge0, edge1, x) {
  const t = clamp((x - edge0) / (edge1 - edge0), 0, 1);
  return t * t * (3 - 2 * t);
}

const BLOCK_W = 5.2;
const BLOCK_H = 0.92;
const BLOCK_D = 5.2;
const MAX_ROUND_INSTANCES = 400;   // up to 16x16 (256) with chunky beveled RoundedBoxGeometry
const MAX_FINE_INSTANCES = 4356;   // up to 64x64 (4096) with crisp 3D BoxGeometry prisms

export class ChopPixelsRenderer {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');

    // Integral image cache (O(1) region RGB average)
    this._cachedRgbRef = null;
    this._satR = null;
    this._satG = null;
    this._satB = null;
    this._satSize = 0;

    // Uploaded HD photo cache
    this._hdUrl = null;
    this._hdImg = null;

    // 3D WebGL scene state (lazy-initialized)
    this._glReady = false;
    this._glFailed = false;
    this._glRenderer = null;
    this._scene = null;
    this._camera = null;
    this._stageGroup = null;
    this._boardMesh = null;
    this._boardEdgeMesh = null;
    this._boardStyle = null;
    this._boardTextures = {};

    // Pixel geometry layers
    this._roundInst = null;
    this._fineInst = null;
    this._slabMesh = null;
    this._slabTopCanvas = null;
    this._slabTopCtx = null;
    this._slabTopTex = null;
    this._slabFrontCanvas = null;
    this._slabFrontCtx = null;
    this._slabFrontTex = null;
    this._slabSideCanvas = null;
    this._slabSideCtx = null;
    this._slabSideTex = null;
    this._lastSlabKey = '';

    // Knife 3D rig
    this._knifeGroup = null;

    // Reusable Three.js scratch objects (zero per-frame GC churn)
    this._dummy = new THREE.Object3D();
    this._tmpColor = new THREE.Color();
    this._lastW = 0;
    this._lastH = 0;
  }

  _init3D() {
    if (this._glReady || this._glFailed) return;
    try {
      const renderer = new THREE.WebGLRenderer({
        antialias: true,
        alpha: false,
        preserveDrawingBuffer: true,
        powerPreference: 'high-performance',
      });
      renderer.toneMapping = THREE.ACESFilmicToneMapping;
      renderer.toneMappingExposure = 1.05;
      renderer.outputColorSpace = THREE.SRGBColorSpace;
      renderer.shadowMap.enabled = true;
      renderer.shadowMap.type = THREE.PCFSoftShadowMap;
      renderer.setPixelRatio(1);

      const scene = new THREE.Scene();
      scene.background = new THREE.Color('#191512');

      // Realistic studio softbox reflections via built-in RoomEnvironment
      const pmrem = new THREE.PMREMGenerator(renderer);
      const envTex = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
      scene.environment = envTex;
      scene.environmentIntensity = 0.44;
      pmrem.dispose();

      const camera = new THREE.PerspectiveCamera(34, 9 / 16, 0.1, 60);

      // Studio lighting: warm overhead-left softbox key + cool right fill + warm wood bounce
      const keyLight = new THREE.DirectionalLight(0xfff7ec, 2.35);
      keyLight.position.set(-4.0, 13.5, 4.6);
      keyLight.castShadow = true;
      keyLight.shadow.mapSize.set(2048, 2048);
      keyLight.shadow.camera.left = -6.8;
      keyLight.shadow.camera.right = 6.8;
      keyLight.shadow.camera.top = 6.8;
      keyLight.shadow.camera.bottom = -6.8;
      keyLight.shadow.camera.near = 4.0;
      keyLight.shadow.camera.far = 26.0;
      keyLight.shadow.bias = -0.00045;
      keyLight.shadow.normalBias = 0.025;
      keyLight.shadow.radius = 2.8;
      scene.add(keyLight);

      const fillLight = new THREE.DirectionalLight(0xe4eeff, 0.55);
      fillLight.position.set(6.5, 8.0, -3.5);
      scene.add(fillLight);

      const rimLight = new THREE.DirectionalLight(0xfff1dc, 0.38);
      rimLight.position.set(0.0, 5.0, -8.0);
      scene.add(rimLight);

      const hemi = new THREE.HemisphereLight(0xfff8f0, 0x3f2e20, 0.42);
      scene.add(hemi);

      // Dark matte studio countertop under the cutting board
      const counterGeo = new THREE.PlaneGeometry(40, 40);
      const counterMat = new THREE.MeshStandardMaterial({
        color: 0x1e1916,
        roughness: 0.92,
        metalness: 0.04,
      });
      const counterMesh = new THREE.Mesh(counterGeo, counterMat);
      counterMesh.rotation.x = -Math.PI / 2;
      counterMesh.position.y = -0.54;
      counterMesh.receiveShadow = true;
      scene.add(counterMesh);

      // Stage group (cutting board + pixels + knife rotate gently together like @chop.pixels)
      const stageGroup = new THREE.Group();
      scene.add(stageGroup);

      // Cutting board (top surface sits at y = 0.0)
      const boardGeo = new RoundedBoxGeometry(16.5, 0.52, 7.7, 4, 0.08);
      const boardMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.62,
        metalness: 0.02,
      });
      const boardMesh = new THREE.Mesh(boardGeo, boardMat);
      boardMesh.position.set(0, -0.26, 0.05);
      boardMesh.receiveShadow = true;
      boardMesh.castShadow = true;
      stageGroup.add(boardMesh);

      // Warm darker wooden bevel lip along front edge of the board (authentic @chop.pixels detail)
      const edgeGeo = new THREE.BoxGeometry(16.4, 0.14, 0.08);
      const edgeMat = new THREE.MeshStandardMaterial({
        color: 0xb67d43,
        roughness: 0.58,
        metalness: 0.02,
      });
      const boardEdgeMesh = new THREE.Mesh(edgeGeo, edgeMat);
      boardEdgeMesh.position.set(0, -0.42, 3.88);
      boardEdgeMesh.receiveShadow = true;
      stageGroup.add(boardEdgeMesh);

      // Layer A: Chunky rounded ceramic/clay 3D cubes (<= 16x16)
      const roundGeo = new RoundedBoxGeometry(1, 1, 1, 3, 0.12);
      const roundMat = new THREE.MeshPhysicalMaterial({
        color: 0xffffff,
        roughness: 0.38,
        metalness: 0.0,
        clearcoat: 0.16,
        clearcoatRoughness: 0.42,
      });
      const roundInst = new THREE.InstancedMesh(roundGeo, roundMat, MAX_ROUND_INSTANCES);
      roundInst.castShadow = true;
      roundInst.receiveShadow = true;
      roundInst.count = 0;
      roundInst.frustumCulled = false;
      stageGroup.add(roundInst);

      // Layer B: Fine 3D extruded pixel columns (17x17 .. 64x64)
      const fineGeo = new THREE.BoxGeometry(1, 1, 1);
      const fineMat = new THREE.MeshStandardMaterial({
        color: 0xffffff,
        roughness: 0.44,
        metalness: 0.0,
      });
      const fineInst = new THREE.InstancedMesh(fineGeo, fineMat, MAX_FINE_INSTANCES);
      fineInst.castShadow = true;
      fineInst.receiveShadow = true;
      fineInst.count = 0;
      fineInst.frustumCulled = false;
      stageGroup.add(fineInst);

      // Layer C: High-res 3D extruded slab (> 64x64 or HD photo reveal)
      const slabTopCanvas = document.createElement('canvas');
      slabTopCanvas.width = 512;
      slabTopCanvas.height = 512;
      const slabTopCtx = slabTopCanvas.getContext('2d');
      const slabTopTex = new THREE.CanvasTexture(slabTopCanvas);
      slabTopTex.colorSpace = THREE.SRGBColorSpace;
      slabTopTex.anisotropy = 8;

      const slabFrontCanvas = document.createElement('canvas');
      slabFrontCanvas.width = 512;
      slabFrontCanvas.height = 32;
      const slabFrontCtx = slabFrontCanvas.getContext('2d');
      const slabFrontTex = new THREE.CanvasTexture(slabFrontCanvas);
      slabFrontTex.colorSpace = THREE.SRGBColorSpace;

      const slabSideCanvas = document.createElement('canvas');
      slabSideCanvas.width = 512;
      slabSideCanvas.height = 32;
      const slabSideCtx = slabSideCanvas.getContext('2d');
      const slabSideTex = new THREE.CanvasTexture(slabSideCanvas);
      slabSideTex.colorSpace = THREE.SRGBColorSpace;

      const slabGeo = new THREE.BoxGeometry(BLOCK_W, BLOCK_H, BLOCK_D);
      const topMat = new THREE.MeshPhysicalMaterial({
        map: slabTopTex,
        roughness: 0.34,
        metalness: 0.0,
        clearcoat: 0.14,
        clearcoatRoughness: 0.38,
      });
      const frontMat = new THREE.MeshStandardMaterial({
        map: slabFrontTex,
        roughness: 0.52,
        metalness: 0.0,
      });
      const sideMat = new THREE.MeshStandardMaterial({
        map: slabSideTex,
        roughness: 0.52,
        metalness: 0.0,
      });
      // BoxGeometry material order: +x, -x, +y (top), -y (bottom), +z (front), -z (back)
      const slabMesh = new THREE.Mesh(slabGeo, [sideMat, sideMat, topMat, frontMat, frontMat, frontMat]);
      slabMesh.position.set(0, BLOCK_H * 0.5, 0);
      slabMesh.castShadow = true;
      slabMesh.receiveShadow = true;
      slabMesh.visible = false;
      stageGroup.add(slabMesh);

      // 3D Japanese Chef Knife (Kiritsuke / Santoku)
      const knifeGroup = this._buildKnife3D();
      stageGroup.add(knifeGroup);

      this._glRenderer = renderer;
      this._scene = scene;
      this._camera = camera;
      this._stageGroup = stageGroup;
      this._boardMesh = boardMesh;
      this._boardEdgeMesh = boardEdgeMesh;
      this._roundInst = roundInst;
      this._fineInst = fineInst;
      this._slabMesh = slabMesh;
      this._slabTopCanvas = slabTopCanvas;
      this._slabTopCtx = slabTopCtx;
      this._slabTopTex = slabTopTex;
      this._slabFrontCanvas = slabFrontCanvas;
      this._slabFrontCtx = slabFrontCtx;
      this._slabFrontTex = slabFrontTex;
      this._slabSideCanvas = slabSideCanvas;
      this._slabSideCtx = slabSideCtx;
      this._slabSideTex = slabSideTex;
      this._knifeGroup = knifeGroup;
      this._glReady = true;
    } catch (err) {
      console.error('[ChopPixelsRenderer] WebGL 3D init failed:', err);
      this._glFailed = true;
    }
  }

  _buildKnife3D() {
    const knife = new THREE.Group();

    // Blade profile in XY plane (origin at bottom razor edge center of cutting zone)
    // Length spans x = -3.45 (sharp K-tip) to x = +3.15 (heel), height y = 0 (edge) to y = 0.96 (spine)
    const bladeShape = new THREE.Shape();
    bladeShape.moveTo(-3.55, 0.04);    // razor tip
    bladeShape.lineTo(-2.75, 0.94);    // slanted Kiritsuke reverse-tanto spine
    bladeShape.lineTo(3.15, 0.92);     // straight spine to heel
    bladeShape.lineTo(3.15, 0.08);     // heel vertical drop
    bladeShape.quadraticCurveTo(2.95, 0.0, 2.55, 0.0); // heel curve
    bladeShape.lineTo(-3.2, 0.0);      // razor edge
    bladeShape.quadraticCurveTo(-3.45, 0.0, -3.55, 0.04);

    const bladeGeo = new THREE.ExtrudeGeometry(bladeShape, {
      depth: 0.036,
      bevelEnabled: true,
      bevelThickness: 0.016,
      bevelSize: 0.014,
      bevelSegments: 2,
    });
    bladeGeo.translate(0, 0, -0.018);

    const bladeMat = new THREE.MeshPhysicalMaterial({
      color: 0xf4f7fb,
      metalness: 0.92,
      roughness: 0.14,
      clearcoat: 0.35,
      clearcoatRoughness: 0.12,
    });
    const bladeMesh = new THREE.Mesh(bladeGeo, bladeMat);
    bladeMesh.castShadow = true;
    bladeMesh.receiveShadow = true;
    knife.add(bladeMesh);

    // Subtle dark steel tang neck between blade heel and white ferrule
    const tangGeo = new THREE.BoxGeometry(0.28, 0.34, 0.08);
    const tangMesh = new THREE.Mesh(tangGeo, bladeMat);
    tangMesh.position.set(3.26, 0.66, 0);
    tangMesh.castShadow = true;
    knife.add(tangMesh);

    // Crisp matte white Japanese ferrule / bolster (matches @chop.pixels frame_030!)
    const ferruleGeo = new RoundedBoxGeometry(0.56, 0.38, 0.30, 2, 0.04);
    const ferruleMat = new THREE.MeshStandardMaterial({
      color: 0xf3f1ec,
      roughness: 0.35,
      metalness: 0.02,
    });
    const ferruleMesh = new THREE.Mesh(ferruleGeo, ferruleMat);
    ferruleMesh.position.set(3.64, 0.66, 0);
    ferruleMesh.castShadow = true;
    ferruleMesh.receiveShadow = true;
    knife.add(ferruleMesh);

    // Warm octagonal walnut wooden handle
    const handleGeo = new RoundedBoxGeometry(2.85, 0.40, 0.32, 2, 0.06);
    const handleMat = new THREE.MeshStandardMaterial({
      color: 0x7a4b2c,
      roughness: 0.56,
      metalness: 0.02,
    });
    const handleMesh = new THREE.Mesh(handleGeo, handleMat);
    handleMesh.position.set(5.32, 0.66, 0);
    handleMesh.castShadow = true;
    handleMesh.receiveShadow = true;
    knife.add(handleMesh);

    return knife;
  }

  _getBoardTexture(style) {
    const key = style || 'maple';
    if (this._boardTextures[key]) return this._boardTextures[key];

    const c = document.createElement('canvas');
    c.width = 1024;
    c.height = 512;
    const g = c.getContext('2d');

    if (key === 'walnut') {
      const grad = g.createLinearGradient(0, 0, 0, c.height);
      grad.addColorStop(0, '#62432e');
      grad.addColorStop(0.5, '#543724');
      grad.addColorStop(1, '#462d1d');
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 160; i++) {
        const y = (i / 160) * c.height;
        g.strokeStyle = i % 3 === 0 ? 'rgba(26,14,6,0.18)' : 'rgba(130,90,56,0.09)';
        g.lineWidth = 1 + (i % 4);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(c.width * 0.33, y + Math.sin(i * 0.7) * 5, c.width * 0.66, y - Math.cos(i * 0.5) * 5, c.width, y + Math.sin(i) * 3);
        g.stroke();
      }
    } else if (key === 'marble') {
      const grad = g.createLinearGradient(0, 0, c.width, c.height);
      grad.addColorStop(0, '#eceff3');
      grad.addColorStop(0.5, '#dfe5ec');
      grad.addColorStop(1, '#d2dae3');
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);
      for (let i = 0; i < 38; i++) {
        const y = (i / 38) * c.height;
        g.strokeStyle = i % 2 === 0 ? 'rgba(110,124,142,0.13)' : 'rgba(255,255,255,0.22)';
        g.lineWidth = 1.5 + (i % 3);
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(c.width * 0.25, y + Math.sin(i * 1.4) * 28, c.width * 0.7, y - Math.cos(i * 0.9) * 24, c.width, y + Math.sin(i * 2.1) * 18);
        g.stroke();
      }
    } else {
      // Warm light maple cutting board matching @chop.pixels
      const grad = g.createLinearGradient(0, 0, 0, c.height);
      grad.addColorStop(0, '#e8d7b6');
      grad.addColorStop(0.5, '#e2cdA6');
      grad.addColorStop(1, '#d8be90');
      g.fillStyle = grad;
      g.fillRect(0, 0, c.width, c.height);

      // Fine horizontal butcher-block wood fibers
      for (let i = 0; i < 190; i++) {
        const y = (i / 190) * c.height;
        g.strokeStyle = i % 4 === 0 ? 'rgba(155,116,66,0.11)' : 'rgba(255,246,228,0.09)';
        g.lineWidth = 1 + (i % 3) * 0.7;
        g.beginPath();
        g.moveTo(0, y);
        g.bezierCurveTo(c.width * 0.3, y + Math.sin(i * 0.6) * 3.5, c.width * 0.7, y - Math.cos(i * 0.4) * 3.5, c.width, y + Math.sin(i * 0.8) * 2);
        g.stroke();
      }
    }

    const tex = new THREE.CanvasTexture(c);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.anisotropy = 8;
    this._boardTextures[key] = tex;
    return tex;
  }

  _syncBoardStyle(style) {
    const key = style || 'maple';
    if (this._boardStyle === key) return;
    this._boardStyle = key;
    this._boardMesh.material.map = this._getBoardTexture(key);
    this._boardMesh.material.needsUpdate = true;
    const edgeColors = { maple: 0xb67d43, walnut: 0x352013, marble: 0x94a3b8 };
    this._boardEdgeMesh.material.color.setHex(edgeColors[key] || 0xb67d43);
  }

  _ensureIntegral(bp) {
    if (this._cachedRgbRef === bp.imgRgb && this._satR) return;
    this._cachedRgbRef = bp.imgRgb;
    const S = bp.imgSize || 128;
    this._satSize = S;
    const stride = S + 1;
    const satR = new Float64Array(stride * stride);
    const satG = new Float64Array(stride * stride);
    const satB = new Float64Array(stride * stride);
    const rgb = bp.imgRgb;

    for (let y = 1; y <= S; y++) {
      let rowR = 0;
      let rowG = 0;
      let rowB = 0;
      for (let x = 1; x <= S; x++) {
        const idx = ((y - 1) * S + (x - 1)) * 3;
        rowR += rgb ? rgb[idx] : 220;
        rowG += rgb ? rgb[idx + 1] : 215;
        rowB += rgb ? rgb[idx + 2] : 208;
        const cur = y * stride + x;
        const up = (y - 1) * stride + x;
        satR[cur] = satR[up] + rowR;
        satG[cur] = satG[up] + rowG;
        satB[cur] = satB[up] + rowB;
      }
    }
    this._satR = satR;
    this._satG = satG;
    this._satB = satB;
    this._lastSlabKey = '';
  }

  _avgRgb(u0, v0, u1, v1) {
    const S = this._satSize;
    const stride = S + 1;
    const x0 = clamp(Math.floor(u0 * S), 0, S - 1);
    const y0 = clamp(Math.floor(v0 * S), 0, S - 1);
    const x1 = clamp(Math.max(x0 + 1, Math.ceil(u1 * S)), 1, S);
    const y1 = clamp(Math.max(y0 + 1, Math.ceil(v1 * S)), 1, S);
    const area = Math.max(1, (x1 - x0) * (y1 - y0));

    const a = y1 * stride + x1;
    const b = y0 * stride + x1;
    const c = y1 * stride + x0;
    const d = y0 * stride + x0;

    return [
      Math.round((this._satR[a] - this._satR[b] - this._satR[c] + this._satR[d]) / area),
      Math.round((this._satG[a] - this._satG[b] - this._satG[c] + this._satG[d]) / area),
      Math.round((this._satB[a] - this._satB[b] - this._satB[c] + this._satB[d]) / area),
    ];
  }

  _syncHdImg(url) {
    if (url === this._hdUrl) return;
    this._hdUrl = url;
    this._hdImg = null;
    this._lastSlabKey = '';
    if (!url) return;
    const img = new Image();
    img.onload = () => {
      if (this._hdUrl === url) {
        this._hdImg = img;
        this._lastSlabKey = '';
      }
    };
    img.src = url;
  }

  _updateSlabTextures(colBounds, rowBounds, nCols, nRows, isReveal, revealAlpha) {
    const key = `${nCols}x${nRows}|${isReveal ? revealAlpha.toFixed(2) : '0'}|${this._hdImg ? 1 : 0}`;
    if (this._lastSlabKey === key) return;
    this._lastSlabKey = key;

    const topCtx = this._slabTopCtx;
    const tw = this._slabTopCanvas.width;
    const th = this._slabTopCanvas.height;

    for (let r = 0; r < nRows; r++) {
      const v0 = rowBounds[r];
      const v1 = rowBounds[r + 1];
      const py = Math.floor(v0 * th);
      const ph = Math.max(1, Math.ceil(v1 * th) - py);
      for (let c = 0; c < nCols; c++) {
        const u0 = colBounds[c];
        const u1 = colBounds[c + 1];
        const px = Math.floor(u0 * tw);
        const pw = Math.max(1, Math.ceil(u1 * tw) - px);
        const [R, G, B] = this._avgRgb(u0, v0, u1, v1);
        topCtx.fillStyle = `rgb(${R},${G},${B})`;
        topCtx.fillRect(px, py, pw, ph);
      }
    }

    // Subtle crisp pixel grooves (fades out cleanly during HD reveal)
    const grooveAlpha = isReveal ? Math.max(0, 1 - revealAlpha * 1.4) * 0.28 : 0.26;
    if (grooveAlpha > 0.01) {
      topCtx.strokeStyle = `rgba(18, 14, 10, ${grooveAlpha})`;
      topCtx.lineWidth = nCols >= 128 ? 0.75 : 1.1;
      for (let c = 1; c < nCols; c++) {
        const gx = Math.round(colBounds[c] * tw) + 0.5;
        topCtx.beginPath();
        topCtx.moveTo(gx, 0);
        topCtx.lineTo(gx, th);
        topCtx.stroke();
      }
      for (let r = 1; r < nRows; r++) {
        const gy = Math.round(rowBounds[r] * th) + 0.5;
        topCtx.beginPath();
        topCtx.moveTo(0, gy);
        topCtx.lineTo(tw, gy);
        topCtx.stroke();
      }
    }

    // Smooth HD photo crossfade on final reveal
    if (isReveal && this._hdImg && revealAlpha > 0.01) {
      topCtx.save();
      topCtx.globalAlpha = revealAlpha;
      topCtx.drawImage(this._hdImg, 0, 0, tw, th);
      topCtx.restore();
    }
    this._slabTopTex.needsUpdate = true;

    // Front vertical face stripes (matches bottom row colors)
    const fCtx = this._slabFrontCtx;
    const fw = this._slabFrontCanvas.width;
    const fh = this._slabFrontCanvas.height;
    for (let c = 0; c < nCols; c++) {
      const u0 = colBounds[c];
      const u1 = colBounds[c + 1];
      const px = Math.floor(u0 * fw);
      const pw = Math.max(1, Math.ceil(u1 * fw) - px);
      const [R, G, B] = this._avgRgb(u0, 0.94, u1, 1.0);
      fCtx.fillStyle = `rgb(${R},${G},${B})`;
      fCtx.fillRect(px, 0, pw, fh);
    }
    if (grooveAlpha > 0.01) {
      fCtx.strokeStyle = `rgba(18, 14, 10, ${grooveAlpha * 1.15})`;
      fCtx.lineWidth = 1;
      for (let c = 1; c < nCols; c++) {
        const gx = Math.round(colBounds[c] * fw) + 0.5;
        fCtx.beginPath();
        fCtx.moveTo(gx, 0);
        fCtx.lineTo(gx, fh);
        fCtx.stroke();
      }
    }
    this._slabFrontTex.needsUpdate = true;

    // Side vertical face stripes
    const sCtx = this._slabSideCtx;
    const sw = this._slabSideCanvas.width;
    const sh = this._slabSideCanvas.height;
    for (let r = 0; r < nRows; r++) {
      const v0 = rowBounds[r];
      const v1 = rowBounds[r + 1];
      const px = Math.floor(v0 * sw);
      const pw = Math.max(1, Math.ceil(v1 * sw) - px);
      const [R, G, B] = this._avgRgb(0.94, v0, 1.0, v1);
      sCtx.fillStyle = `rgb(${R},${G},${B})`;
      sCtx.fillRect(px, 0, pw, sh);
    }
    this._slabSideTex.needsUpdate = true;
  }

  _drawImpactText(ctx, text, x, y, fontSize, fillColor = '#ffffff') {
    ctx.save();
    ctx.font = `900 ${fontSize}px Impact, "Arial Black", "Segoe UI", sans-serif`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineJoin = 'round';
    ctx.shadowColor = 'rgba(0,0,0,0.78)';
    ctx.shadowBlur = Math.max(8, fontSize * 0.22);
    ctx.shadowOffsetY = Math.max(2, fontSize * 0.07);
    ctx.lineWidth = Math.max(5, Math.round(fontSize * 0.145));
    ctx.strokeStyle = '#070605';
    ctx.strokeText(text, x, y);
    ctx.shadowBlur = 0;
    ctx.shadowOffsetY = 0;
    ctx.fillStyle = fillColor;
    ctx.fillText(text, x, y);
    ctx.restore();
  }

  renderAtTime(blueprint, timeSec) {
    return this.render(blueprint, timeSec);
  }

  render(blueprint, timeSec) {
    if (!blueprint || !blueprint.schedule) return;
    this._init3D();
    this._ensureIntegral(blueprint);
    this._syncHdImg(blueprint.hdUrl || null);

    const w = this.canvas.width;
    const h = this.canvas.height;
    const ctx = this.ctx;
    const t = Math.max(0, timeSec || 0);
    const { cuts, revealTime } = blueprint.schedule;

    // 1. Collect all cuts completed up to time t
    const vSet = new Set([0, 1]);
    const hSet = new Set([0, 1]);
    let cutCount = 0;
    let activeCut = null;
    let nextCut = null;
    let chopDepth = 0;

    for (let i = 0; i < cuts.length; i++) {
      const c = cuts[i];
      if (c.t <= t) {
        cutCount++;
        if (c.axis === 'v') vSet.add(c.posNorm);
        else hSet.add(c.posNorm);
        activeCut = c;
      } else {
        nextCut = c;
        break;
      }
    }

    const colBounds = Array.from(vSet).sort((a, b) => a - b);
    const rowBounds = Array.from(hSet).sort((a, b) => a - b);
    const nCols = Math.max(1, colBounds.length - 1);
    const nRows = Math.max(1, rowBounds.length - 1);
    const pixelCount = nCols * nRows;
    const isReveal = t >= revealTime;

    // Compute smooth chop cycle: lift -> slide -> chop down -> hold briefly -> lift
    let displayCut = activeCut || nextCut;
    let knifeLift = 1.0; // 0 = seated on board, 1 = raised
    let knifeAngleTarget = 0;

    if (!isReveal && displayCut) {
      if (activeCut) {
        const dt = t - activeCut.t;
        const gap = nextCut ? Math.max(0.06, nextCut.t - activeCut.t) : 0.35;
        const holdDur = Math.min(0.14, gap * 0.42);
        const liftDur = Math.min(0.18, gap * 0.45);
        if (dt < holdDur) {
          chopDepth = 1 - (dt / Math.max(0.01, holdDur)) * 0.15;
          knifeLift = 0.0;
        } else if (dt < holdDur + liftDur) {
          const u = (dt - holdDur) / Math.max(0.01, liftDur);
          chopDepth = Math.max(0, (1 - u) * 0.85);
          knifeLift = smoothstep(0, 1, u) * 0.92;
        } else if (nextCut && nextCut.t - t < 0.12) {
          // Anticipation drop right into nextCut
          const u = clamp(1 - (nextCut.t - t) / 0.12, 0, 1);
          displayCut = nextCut;
          knifeLift = (1 - smoothstep(0, 1, u)) * 0.92;
          chopDepth = smoothstep(0.55, 1, u) * 0.5;
        } else {
          chopDepth = 0;
          knifeLift = 0.92;
          if (nextCut) displayCut = nextCut;
        }
      } else if (nextCut) {
        // Intro before first cut: knife glides in and prepares to chop
        const u = clamp(1 - (nextCut.t - t) / 0.35, 0, 1);
        knifeLift = 1.6 - smoothstep(0, 1, u) * 0.9;
        chopDepth = 0;
      }
      knifeAngleTarget = displayCut.axis === 'v' ? Math.PI / 2 : 0;
    }

    // 2. Render 3D PBR Studio Scene via Three.js
    if (this._glReady) {
      if (this._lastW !== w || this._lastH !== h) {
        this._lastW = w;
        this._lastH = h;
        this._glRenderer.setSize(w, h, false);
        this._camera.aspect = w / h;
        const isLand = w > h;
        this._camera.fov = isLand ? 33 : 34;
        if (isLand) {
          this._camera.position.set(0, 10.6, 5.6);
          this._camera.lookAt(0, -0.1, 0.15);
        } else {
          // Framed so the 5.2x5.2 block spans ~72% of 9:16 width with full board margins,
          // dark studio backdrop cleanly behind top title, and full knife tip + handle visible.
          this._camera.position.set(0, 18.2, 8.9);
          this._camera.lookAt(0, -0.15, 0.18);
        }
        this._camera.updateProjectionMatrix();
      }

      this._syncBoardStyle(blueprint.boardStyle || 'maple');

      // Subtle authentic board rotation angle (shifts gently between horizontal & vertical passes)
      const targetBoardYaw = isReveal
        ? 0.0
        : (displayCut && displayCut.axis === 'v' ? -0.065 : 0.045);
      this._stageGroup.rotation.y = targetBoardYaw;

      // Choose the optimal 3D pixel layer
      const useRoundCubes = !isReveal && nCols <= 16 && nRows <= 16 && pixelCount <= MAX_ROUND_INSTANCES;
      const useFinePrisms = !isReveal && !useRoundCubes && pixelCount <= MAX_FINE_INSTANCES;
      const useSlab = !useRoundCubes && !useFinePrisms;

      this._roundInst.visible = useRoundCubes;
      this._fineInst.visible = useFinePrisms;
      this._slabMesh.visible = useSlab;

      const partShift = (!isReveal && activeCut && chopDepth > 0.02)
        ? chopDepth * (nCols <= 16 ? 0.16 : 0.07)
        : 0;

      if (useRoundCubes || useFinePrisms) {
        const inst = useRoundCubes ? this._roundInst : this._fineInst;
        const gap = useRoundCubes
          ? Math.min(0.045, 0.028 + 0.015 * (1 - nCols / 16))
          : (nCols <= 32 ? 0.014 : 0.006);
        const dummy = this._dummy;
        const tmpColor = this._tmpColor;
        let idx = 0;

        for (let r = 0; r < nRows; r++) {
          const v0 = rowBounds[r];
          const v1 = rowBounds[r + 1];
          const cellD = Math.max(0.01, (v1 - v0) * BLOCK_D - gap);
          let cz = -BLOCK_D * 0.5 + ((v0 + v1) * 0.5) * BLOCK_D;

          if (partShift > 0 && activeCut && activeCut.axis === 'h') {
            cz += v0 >= activeCut.posNorm - 1e-4 ? partShift : -partShift * 0.35;
          }

          for (let c = 0; c < nCols; c++) {
            const u0 = colBounds[c];
            const u1 = colBounds[c + 1];
            const cellW = Math.max(0.01, (u1 - u0) * BLOCK_W - gap);
            let cx = -BLOCK_W * 0.5 + ((u0 + u1) * 0.5) * BLOCK_W;

            if (partShift > 0 && activeCut && activeCut.axis === 'v') {
              cx += u0 >= activeCut.posNorm - 1e-4 ? partShift : -partShift * 0.35;
            }

            dummy.position.set(cx, BLOCK_H * 0.5, cz);
            dummy.rotation.set(0, 0, 0);
            dummy.scale.set(cellW, BLOCK_H, cellD);
            dummy.updateMatrix();
            inst.setMatrixAt(idx, dummy.matrix);

            const [R, G, B] = this._avgRgb(u0, v0, u1, v1);
            tmpColor.setRGB(R / 255, G / 255, B / 255, THREE.SRGBColorSpace);
            inst.setColorAt(idx, tmpColor);
            idx++;
          }
        }
        inst.count = idx;
        inst.instanceMatrix.needsUpdate = true;
        if (inst.instanceColor) inst.instanceColor.needsUpdate = true;
      } else {
        const revAlpha = isReveal ? clamp((t - revealTime) / 0.55, 0, 1) : 0;
        this._updateSlabTextures(colBounds, rowBounds, nCols, nRows, isReveal, revAlpha);
      }

      // Position 3D Japanese Chef Knife
      if (!isReveal && displayCut) {
        this._knifeGroup.visible = true;
        const cutY = 0.02 + knifeLift * 1.85;
        if (displayCut.axis === 'h') {
          const kz = -BLOCK_D * 0.5 + displayCut.posNorm * BLOCK_D;
          this._knifeGroup.position.set(0.15, cutY, kz);
          this._knifeGroup.rotation.set(0, 0, -0.03 * knifeLift);
        } else {
          const kx = -BLOCK_W * 0.5 + displayCut.posNorm * BLOCK_W;
          // Rotate -PI/2 around Y so tip points toward -Z (back of board) and handle extends toward +Z (bottom-right viewer)
          this._knifeGroup.position.set(kx, cutY, 0.25);
          this._knifeGroup.rotation.set(0, -Math.PI / 2, -0.03 * knifeLift);
        }
      } else {
        // Withdraw knife cleanly on reveal
        const hideU = isReveal ? clamp((t - revealTime) / 0.35, 0, 1) : 1;
        if (hideU >= 1) {
          this._knifeGroup.visible = false;
        } else {
          this._knifeGroup.visible = true;
          this._knifeGroup.position.y = 0.05 + hideU * 6.5;
          this._knifeGroup.position.x += hideU * 2.5;
        }
      }

      // Render 3D scene and blit onto the 2D master canvas
      this._glRenderer.render(this._scene, this._camera);
      ctx.drawImage(this._glRenderer.domElement, 0, 0, w, h);
    } else {
      // Fallback background if WebGL is unavailable
      ctx.fillStyle = '#181412';
      ctx.fillRect(0, 0, w, h);
    }

    // 3. Crisp Authentic @chop.pixels Typography Overlay
    const isLand = w > h;
    const topY = isLand ? h * 0.125 : h * 0.165;
    if (isReveal) {
      const pop = easeOutBack(clamp((t - revealTime) / 0.42, 0, 1));
      ctx.save();
      ctx.translate(w * 0.5, topY);
      ctx.scale(pop, pop);
      this._drawImpactText(
        ctx,
        (blueprint.answer || 'REVEALED!').toUpperCase(),
        0,
        0,
        Math.round(Math.min(w, h) * (isLand ? 0.105 : 0.118)),
        '#fde047'
      );
      ctx.restore();
    } else {
      const lines = (blueprint.question || 'CAN YOU GUESS\nTHE ANIMAL?').toUpperCase().split(/\r?\n/);
      const fSize = Math.round(Math.min(w, h) * (isLand ? 0.064 : 0.082));
      lines.forEach((ln, idx) => {
        this._drawImpactText(
          ctx,
          ln.trim(),
          w * 0.5,
          topY + (idx - (lines.length - 1) * 0.5) * (fSize * 1.12),
          fSize,
          '#ffffff'
        );
      });
    }

    // Bottom live counters ("13 CUTS" / "56 PIXELS") positioned along the front edge of the board
    const botY = isLand ? h * 0.855 : h * 0.725;
    const smallPx = Math.round(Math.min(w, h) * (isLand ? 0.036 : 0.042));
    const bigPx = Math.round(Math.min(w, h) * (isLand ? 0.064 : 0.078));
    const cutLabel = `${cutCount.toLocaleString()} ${cutCount === 1 ? 'CUT' : 'CUTS'}`;
    const pixLabel = `${pixelCount.toLocaleString()} ${pixelCount === 1 ? 'PIXEL' : 'PIXELS'}`;
    this._drawImpactText(ctx, cutLabel, w * 0.5, botY, smallPx, '#ffffff');
    this._drawImpactText(ctx, pixLabel, w * 0.5, botY + bigPx * 0.92, bigPx, '#ffffff');
  }

  dispose() {
    if (this._glRenderer) {
      this._glRenderer.dispose();
      this._glRenderer = null;
      this._glReady = false;
    }
  }
}

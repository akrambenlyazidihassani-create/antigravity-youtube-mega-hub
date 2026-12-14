import * as THREE from 'three';

/**
 * Named lighting presets matching Section 5 of ANTIGRAVITY_PROMPT.md.
 * Returns scene lights + post-processing parameters + character ambient tinting.
 */
export const LIGHTING_PRESETS = {
  'fluorescent-institutional': {
    bg: 0x263544,
    fog: { color: 0x263544, near: 6, far: 18 },
    key: { color: 0xeef6ff, intensity: 2.9, pos: [-2.4, 4.4, 3.2] },
    hemi: { sky: 0xd8ecff, ground: 0x3b4856, intensity: 1.05 },
    fill: { color: 0xbcd4f5, intensity: 0.9, pos: [2.8, 2.2, 2.5] },
    bloom: { threshold: 1.15, strength: 0.25, radius: 0.35 },
    charTint: '#f2f5f9',
    charRim: null,
    vignette: 0.24,
  },
  'control-room-blue': {
    bg: 0x0c162b,
    fog: { color: 0x0c162b, near: 5, far: 16 },
    key: { color: 0x5c94ff, intensity: 1.9, pos: [-2.0, 3.8, 2.8] },
    hemi: { sky: 0x3660b8, ground: 0x1a162c, intensity: 0.85 },
    fill: { color: 0xff4b4b, intensity: 1.3, pos: [2.2, 2.4, 1.5] },
    bloom: { threshold: 1.10, strength: 0.32, radius: 0.40 },
    charTint: '#c8dcff',
    charRim: '#ff5555',
    vignette: 0.32,
  },
  'day-interior-window': {
    bg: 0x0f3b5c,
    fog: { color: 0x0f3b5c, near: 7, far: 20 },
    key: { color: 0xfff0d8, intensity: 3.0, pos: [-2.8, 4.5, 3.0] },
    hemi: { sky: 0xbce6ff, ground: 0x2a4559, intensity: 0.95 },
    fill: { color: 0x5ce8ff, intensity: 1.0, pos: [3.2, 2.5, 2.0] },
    bloom: { threshold: 1.12, strength: 0.28, radius: 0.38 },
    charTint: '#f7f4ee',
    charRim: '#70eeff',
    vignette: 0.26,
  },
  'night-cell-moon': {
    bg: 0x091d36,
    fog: { color: 0x091d36, near: 5, far: 15 },
    key: { color: 0x67d8ff, intensity: 2.3, pos: [2.6, 3.2, 2.8] },
    hemi: { sky: 0x255685, ground: 0x181326, intensity: 0.80 },
    fill: { color: 0xffa64d, intensity: 1.2, pos: [-2.2, 1.2, 2.2] },
    bloom: { threshold: 1.10, strength: 0.35, radius: 0.40 },
    charTint: '#c8e4ff',
    charRim: '#ffb347',
    vignette: 0.30,
  },
  'ocean-exterior': {
    bg: 0x082a47,
    fog: { color: 0x082a47, near: 8, far: 24 },
    key: { color: 0x99ecff, intensity: 3.2, pos: [-2.5, 6.0, 4.0] },
    hemi: { sky: 0x62d4ff, ground: 0x081a2c, intensity: 0.90 },
    fill: { color: 0xffe49e, intensity: 0.95, pos: [3.0, 1.5, 2.5] },
    bloom: { threshold: 1.10, strength: 0.35, radius: 0.42 },
    charTint: '#d8f4ff',
    charRim: '#80e8ff',
    vignette: 0.30,
  },
  'exterior-sunny': {
    bg: 0x7ec4f2,
    fog: { color: 0x9fd6f8, near: 10, far: 26 },
    key: { color: 0xffecc9, intensity: 3.2, pos: [-3.2, 6.0, 3.8] },
    hemi: { sky: 0xd4efff, ground: 0x4b6e3f, intensity: 1.05 },
    fill: { color: 0xfff3d4, intensity: 0.75, pos: [3.0, 2.2, 2.5] },
    bloom: { threshold: 1.15, strength: 0.25, radius: 0.36 },
    charTint: '#fffbf2',
    charRim: null,
    vignette: 0.20,
  },
  'golden-sunrise': {
    bg: 0xf0b265,
    fog: { color: 0xf4c47f, near: 9, far: 24 },
    key: { color: 0xffe09e, intensity: 3.4, pos: [1.5, 5.5, 3.5] },
    hemi: { sky: 0xffe6b3, ground: 0x3b592c, intensity: 1.0 },
    fill: { color: 0xffc66e, intensity: 0.9, pos: [-2.5, 2.5, 2.5] },
    bloom: { threshold: 1.12, strength: 0.32, radius: 0.40 },
    charTint: '#fff4de',
    charRim: '#ffd470',
    vignette: 0.24,
  },
};

export function createLightRig(scene) {
  const key = new THREE.DirectionalLight(0xffffff, 2.8);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.near = 0.5;
  key.shadow.camera.far = 20;
  const d = 5.5;
  key.shadow.camera.left = -d;
  key.shadow.camera.right = d;
  key.shadow.camera.top = d;
  key.shadow.camera.bottom = -d;
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;

  const hemi = new THREE.HemisphereLight(0xd8ecff, 0x3b4856, 0.85);
  const fill = new THREE.PointLight(0xffffff, 1.0, 12);
  scene.add(key, hemi, fill);

  return {
    key,
    hemi,
    fill,
    apply(presetName) {
      const p = LIGHTING_PRESETS[presetName] || LIGHTING_PRESETS['fluorescent-institutional'];
      scene.background = new THREE.Color(p.bg);
      scene.fog = new THREE.Fog(p.fog.color, p.fog.near, p.fog.far);
      key.color.setHex(p.key.color);
      key.intensity = p.key.intensity;
      key.position.set(...p.key.pos);
      hemi.color.setHex(p.hemi.sky);
      hemi.groundColor.setHex(p.hemi.ground);
      hemi.intensity = p.hemi.intensity;
      fill.color.setHex(p.fill.color);
      fill.intensity = p.fill.intensity;
      fill.position.set(...p.fill.pos);
      return p;
    },
  };
}

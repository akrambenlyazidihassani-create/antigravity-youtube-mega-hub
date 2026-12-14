const DEG = Math.PI / 180;

function smoothFlowLocal(x) {
  const t = Math.max(0, Math.min(1, x));
  return 0.72 * t + 0.28 * (0.5 - 0.5 * Math.cos(Math.PI * t));
}

function popcount(n) {
  let x = n;
  let c = 0;
  while (x > 0) {
    c += x & 1;
    x >>= 1;
  }
  return c;
}

function isPrime(n) {
  if (n < 2) return false;
  for (let i = 2; i * i <= n; i++) {
    if (n % i === 0) return false;
  }
  return true;
}

const PHI = (1 + Math.sqrt(5)) / 2;

// Base Heighway Dragon spec (used when fractalId === 'dragon')
export const BASE_DRAGON_SPEC = {
  id: 'dragon',
  tileCount: 4,
  foldScale: 1,
  angleFn: () => Math.PI / 2,
};

/**
 * 25 mesmerizing Dragon-family folding fractals.
 * Every single one uses true continuous hinge-folding from the previous fold,
 * permanent per-generation ink colors, Catmull-Rom spline camera,
 * N-way Zero-Overlap/Rosette Reveal, and Reverse Unfold!
 */
export const DRAGON_FAMILY_TYPES = [
  // --- Group A: Iconic Paperfolding Sign Sequences (±90°) ---
  {
    id: 'dragon_alt',
    name: '⚡ Alternating Paperfold Dragon (±90°)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'ALTERNATE FOLD {N}×',
    hookSub: 'UP · DOWN · UP · DOWN',
    revealTop: '4 ALTERNATING',
    revealSub: 'STAIRCASE SYMMETRY',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 90 : -90) * DEG,
  },
  {
    id: 'dragon_period3',
    name: '🌊 Baroque 3-Fold Dragon (+ + −)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD + + − ({N}×)',
    hookSub: 'WATCH THE WAVE FORM',
    revealTop: 'BAROQUE DRAGON',
    revealSub: 'PERIOD-3 SPIRAL',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 3 === 2 ? -90 : 90) * DEG,
  },
  {
    id: 'dragon_period4',
    name: '🦋 Double-Wing Dragon (+ + − −)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD + + − − ({N}×)',
    hookSub: 'TWIN WINGS APPEAR',
    revealTop: 'DOUBLE-WING',
    revealSub: '4-FOLD CHEVRON',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 4 < 2 ? 90 : -90) * DEG,
  },
  {
    id: 'dragon_cathedral',
    name: '⛪ Cathedral Rose Dragon (+ + + −)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD + + + − ({N}×)',
    hookSub: 'GOTHIC GEOMETRY',
    revealTop: 'CATHEDRAL ROSE',
    revealSub: '4-WAY STAINED GLASS',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 4 === 3 ? -90 : 90) * DEG,
  },
  {
    id: 'dragon_thue_morse',
    name: '🔮 Thue-Morse Quasicrystal Dragon',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'THUE-MORSE FOLD {N}×',
    hookSub: 'NEVER REPEATS ITSELF',
    revealTop: 'QUASICRYSTAL',
    revealSub: 'APERIODIC PERFECTION',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (popcount(f) % 2 === 0 ? 90 : -90) * DEG,
  },
  {
    id: 'dragon_fibonacci',
    name: '🐚 Fibonacci Word Dragon (Sturmian)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FIBONACCI FOLDS {N}×',
    hookSub: 'GOLDEN WORD SEQUENCE',
    revealTop: 'FIBONACCI DRAGON',
    revealSub: 'STURMIAN SYMMETRY',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => {
      const bit = Math.floor((f + 2) / PHI) - Math.floor((f + 1) / PHI);
      return (bit === 1 ? 90 : -90) * DEG;
    },
  },
  {
    id: 'dragon_prime',
    name: '🔢 Prime-Sign Dragon',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'PRIME FOLDS ({N}×)',
    hookSub: 'PRIME = LEFT · COMP = RIGHT',
    revealTop: 'PRIME DRAGON',
    revealSub: 'NUMBER THEORY ART',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (isPrime(f + 2) ? 90 : -90) * DEG,
  },
  {
    id: 'dragon_rudin',
    name: '🧬 Rudin-Shapiro Dragon',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'RUDIN-SHAPIRO {N}×',
    hookSub: 'SPECTRAL PAPERFOLD',
    revealTop: 'RUDIN-SHAPIRO',
    revealSub: '4-DRAGON LATTICE',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => {
      // Count adjacent 11 pairs in binary(f)
      let x = f;
      let pairs = 0;
      while (x > 0) {
        if ((x & 3) === 3) pairs++;
        x >>= 1;
      }
      return (pairs % 2 === 0 ? 90 : -90) * DEG;
    },
  },

  // --- Group B: Constant-Angle Spiral Dragons (72° to 144°) ---
  {
    id: 'dragon_72',
    name: '⭐ Golden Pentagon Dragon (72°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'FOLD BY 72° ({N}×)',
    hookSub: '5-FOLD SPIRAL BLOOM',
    revealTop: '5 PENTAGON DRAGONS',
    revealSub: 'GOLDEN STAR ROSETTE',
    tileCount: 5,
    foldScale: 1,
    angleFn: () => 72 * DEG,
  },
  {
    id: 'dragon_80',
    name: '🐚 Nautilus Spiral Dragon (80°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'FOLD BY 80° ({N}×)',
    hookSub: 'OCEAN SHELL SPIRAL',
    revealTop: '6 NAUTILUS DRAGONS',
    revealSub: 'SPIRAL VORTEX',
    tileCount: 6,
    foldScale: 1,
    angleFn: () => 80 * DEG,
  },
  {
    id: 'dragon_84',
    name: '🌀 Seafoam Swirl Dragon (84°)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD BY 84° ({N}×)',
    hookSub: '6° OFF RIGHT ANGLE',
    revealTop: '4 SEAFOAM DRAGONS',
    revealSub: 'HYPNOTIC SWIRL',
    tileCount: 4,
    foldScale: 1,
    angleFn: () => 84 * DEG,
  },
  {
    id: 'dragon_96',
    name: '🔥 Phoenix Wing Dragon (96°)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD BY 96° ({N}×)',
    hookSub: 'FEATHERED FLAME SPIRAL',
    revealTop: '4 PHOENIX DRAGONS',
    revealSub: 'RADIANT SYMMETRY',
    tileCount: 4,
    foldScale: 1,
    angleFn: () => 96 * DEG,
  },
  {
    id: 'dragon_100',
    name: '🏛️ Baroque Scroll Dragon (100°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'FOLD BY 100° ({N}×)',
    hookSub: 'ORNATE SCROLLWORK',
    revealTop: '4 BAROQUE SCROLLS',
    revealSub: 'ROYAL ORNAMENT',
    tileCount: 4,
    foldScale: 1,
    angleFn: () => 100 * DEG,
  },
  {
    id: 'dragon_108',
    name: '👑 Exact Golden Ratio φ Dragon (108°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'FOLD BY 108° ({N}×)',
    hookSub: 'GROWS BY EXACT φ = 1.618',
    revealTop: '5 GOLDEN DRAGONS',
    revealSub: 'PURE φ GEOMETRY',
    tileCount: 5,
    foldScale: 1,
    angleFn: () => 108 * DEG,
  },
  {
    id: 'dragon_120',
    name: '🔺 Triangular Crystal Dragon (120°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'FOLD BY 120° ({N}×)',
    hookSub: 'HEXAGONAL LATTICE',
    revealTop: '3 CRYSTAL DRAGONS',
    revealSub: '120° INTERLOCK',
    tileCount: 3,
    foldScale: 1,
    angleFn: () => 120 * DEG,
  },
  {
    id: 'dragon_135',
    name: '❄️ Octagonal Frost Dragon (135°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'FOLD BY 135° ({N}×)',
    hookSub: 'ICE CRYSTAL LACE',
    revealTop: '8 FROST DRAGONS',
    revealSub: 'OCTAGONAL SNOWFLAKE',
    tileCount: 8,
    foldScale: 1,
    angleFn: () => 135 * DEG,
  },
  {
    id: 'dragon_golden_angle',
    name: '🌻 Golden Angle Dragon (137.5°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'FOLD BY 137.5° ({N}×)',
    hookSub: 'NATURE’S GOLDEN ANGLE',
    revealTop: '5 GOLDEN DRAGONS',
    revealSub: 'IRRATIONAL HARMONY',
    tileCount: 5,
    foldScale: 1,
    angleFn: () => 137.507764 * DEG,
  },
  {
    id: 'dragon_144',
    name: '💥 Pentagram Starburst Dragon (144°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'FOLD BY 144° ({N}×)',
    hookSub: 'SHARP STAR FRACTAL',
    revealTop: '5 STAR DRAGONS',
    revealSub: 'PENTAGRAM BLOOM',
    tileCount: 5,
    foldScale: 1,
    angleFn: () => 144 * DEG,
  },

  // --- Group C: Dual-Angle & Alternating-Angle Origami Dragons ---
  {
    id: 'dragon_60_120',
    name: '🐝 Honeycomb Hex-Dragon (60° / 120°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: '60° THEN 120° ({N}×)',
    hookSub: 'HEXAGONAL ORIGAMI',
    revealTop: '6 HEX DRAGONS',
    revealSub: 'HONEYCOMB ROSETTE',
    tileCount: 6,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 60 : 120) * DEG,
  },
  {
    id: 'dragon_72_144',
    name: '✴️ Golden Star Dragon (72° / 144°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: '72° THEN 144° ({N}×)',
    hookSub: 'DUAL PENTAGON FOLDS',
    revealTop: '5 STAR DRAGONS',
    revealSub: 'SACRED 5-FOLD WEB',
    tileCount: 5,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 72 : 144) * DEG,
  },
  {
    id: 'dragon_75_alt',
    name: '⚡ Electric Lightning Dragon (±75°)',
    maxFoldsDefault: 12,
    minFolds: 6,
    maxFolds: 14,
    hookTop: 'ALTERNATE ±75° ({N}×)',
    hookSub: 'FRACTAL LIGHTNING',
    revealTop: '4 LIGHTNING BOLTS',
    revealSub: 'ELECTRIC SYMMETRY',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 75 : -75) * DEG,
  },
  {
    id: 'dragon_108_alt',
    name: '💎 Diamond Lattice Dragon (±108°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'ALTERNATE ±108° ({N}×)',
    hookSub: 'GOLDEN DIAMOND WEAVE',
    revealTop: '4 DIAMOND DRAGONS',
    revealSub: 'CRYSTAL TAPESTRY',
    tileCount: 4,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 108 : -108) * DEG,
  },
  {
    id: 'dragon_120_alt',
    name: '🔺 Sierpiński-Edge Dragon (±120°)',
    maxFoldsDefault: 11,
    minFolds: 6,
    maxFolds: 13,
    hookTop: 'ALTERNATE ±120° ({N}×)',
    hookSub: 'TRIANGULAR FILIGREE',
    revealTop: '3 FILIGREE DRAGONS',
    revealSub: 'EQUILATERAL CROWN',
    tileCount: 3,
    foldScale: 1,
    angleFn: (f) => (f % 2 === 0 ? 120 : -120) * DEG,
  },

  // --- Group D: Tapered Similarity-Scaled Dragons ---
  {
    id: 'dragon_seahorse',
    name: '🐴 Seahorse Tail Dragon (90° · 0.86×)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'FOLD & TAPER ({N}×)',
    hookSub: '0.86× SCALE PER FOLD',
    revealTop: '4 SEAHORSE TAILS',
    revealSub: 'PINWHEEL SPIRAL',
    tileCount: 4,
    foldScale: 0.86,
    angleFn: () => 90 * DEG,
  },
  {
    id: 'dragon_fern_spiral',
    name: '🌿 Spiral Fern Dragon (78° · 0.90×)',
    maxFoldsDefault: 13,
    minFolds: 6,
    maxFolds: 15,
    hookTop: 'SPIRAL & TAPER ({N}×)',
    hookSub: 'BOTANICAL FRACTAL CURL',
    revealTop: '5 FERN SPIRALS',
    revealSub: 'ORGANIC ROSETTE',
    tileCount: 5,
    foldScale: 0.90,
    angleFn: () => 78 * DEG,
  },
];

const SPEC_MAP = new Map([
  ['dragon', BASE_DRAGON_SPEC],
  ...DRAGON_FAMILY_TYPES.map((d) => [d.id, d]),
]);

export function getDragonSpec(fractalId) {
  return SPEC_MAP.get(fractalId) || null;
}

/**
 * Generalized high-speed Float32Array hinge-folding generator for Heighway Dragon
 * and all 25 Dragon-family fractals.
 * Every fold f -> f+1 rotates & scales a copy of fold f around its endpoint pivot,
 * guaranteeing 100% geometric identity across every fold boundary.
 */
export function buildDragonFamilyTyped(spec, folds, frac = 0) {
  let count = 2;
  let xy = new Float32Array([-0.5, 0, 0.5, 0]);
  const s = spec.foldScale ?? 1;

  for (let f = 0; f < folds; f++) {
    const px = xy[(count - 1) * 2];
    const py = xy[(count - 1) * 2 + 1];
    const angle = spec.angleFn(f);
    const cosA = Math.cos(angle) * s;
    const sinA = Math.sin(angle) * s;

    const nextCount = count * 2 - 1;
    const next = new Float32Array(nextCount * 2);
    next.set(xy);
    let outIdx = count * 2;
    for (let i = count - 2; i >= 0; i--) {
      const dx = xy[i * 2] - px;
      const dy = xy[i * 2 + 1] - py;
      next[outIdx++] = px + dx * cosA - dy * sinA;
      next[outIdx++] = py + dx * sinA + dy * cosA;
    }
    xy = next;
    count = nextCount;
  }

  const pivotX = xy[(count - 1) * 2];
  const pivotY = xy[(count - 1) * 2 + 1];

  if (frac > 0.0001) {
    const flow = smoothFlowLocal(frac);
    const angle = spec.angleFn(folds) * flow;
    const curS = 1 + (s - 1) * flow;
    const cosA = Math.cos(angle) * curS;
    const sinA = Math.sin(angle) * curS;

    const nextCount = count * 2 - 1;
    const next = new Float32Array(nextCount * 2);
    next.set(xy);
    let outIdx = count * 2;
    for (let i = count - 2; i >= 0; i--) {
      const dx = xy[i * 2] - pivotX;
      const dy = xy[i * 2 + 1] - pivotY;
      next[outIdx++] = pivotX + dx * cosA - dy * sinA;
      next[outIdx++] = pivotY + dx * sinA + dy * cosA;
    }
    xy = next;
    count = nextCount;
  }

  return { xy, count, pivotX, pivotY };
}

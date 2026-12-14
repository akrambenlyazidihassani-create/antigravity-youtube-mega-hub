/**
 * Interactive Live Music Engine ("Type Your Name -> Hear It as Music LIVE", Sound Factory style).
 * Real-time Web Audio polyphonic math synth + 1080x1920 vertical 9:16 Canvas renderer:
 *  - Every character -> f = 261.6 * 2^(n/12) Hz (16 chars = 2 bars, layered polyphony)
 *  - v(t) watching -> drone: floor(log2(v)) -> ambient harmonic drone
 *  - "DROP" (3/3) -> build-up -> liquid ink paint-drip transition -> inverted black DROP mode
 *  - Like -> BEAT BOOST (claps + shakers + heart ripples + slide-in banner)
 *  - Subscribe -> chime + 12-segment waveform unlock bar + bouncing "+1 THANK YOU" physics ball
 */

const SYNTH_SOUNDS = [
  { id: 'FM', label: 'FM', formula: 'x(t) = sin(2πft + 2·sin(4πft))' },
  { id: 'PULSE', label: 'PULSE WAVE', formula: 'x(t) = sgn(sin(2πft) − 0.2)' },
  { id: 'BELL', label: 'BELL', formula: 'x(t) = e⁻⁴ᵗ·sin(2πft + 3·sin(2.76·2πft))' },
  { id: 'SAW', label: 'SAW SYNTH', formula: 'x(t) = Σ (−1)ᵏ·sin(2πkft) / k' },
];

const DRONE_NOTES = [
  { name: 'C4', semi: 0 },
  { name: 'D4', semi: 2 },
  { name: 'E4', semi: 4 },
  { name: 'F4', semi: 5 },
  { name: 'G4', semi: 7 },
  { name: 'A4', semi: 9 },
  { name: 'B4', semi: 11 },
  { name: 'C5', semi: 12 },
];

// Clean profanity filter so inappropriate chat messages are skipped
const BAD_WORDS = ['fuck', 'shit', 'bitch', 'asshole', 'cunt', 'nigg', 'faggot', 'dick', 'pussy', 'slut', 'whore'];

const LIVE_I18N = {
  en: {
    followers: 'followers',
    subscribers: 'subscribers',
    likePrompt: 'tap ♥ = BEAT BOOST 🔥',
    beatBoost: '⚡ BEAT BOOSTED!',
    headline: 'Comment your NAME → Hear your melody',
    watching: (v) => `v(t) = ${v} live`,
    drone: (k, note) => `drone: ⌊log₂ v⌋ = ${k} → ${note}`,
    sound: (label) => `sound: ${label}`,
    idleTitle: 'TYPE YOUR NAME! 👇',
    idleSub: 'every letter turns into live math music',
    byUser: (u) => `melody by ${u}`,
    next: (txt) => `up next: ${txt}`,
    nextYou: 'YOUR NAME!',
    dropPrompt: 'Spam DROP to unleash the bass! 🔥',
    dropFull: (u) => `💥 DROP UNLEASHED BY ${u}!`,
    dropWith: (list) => `with ${list}`,
    beatBanner: '🔥 +1 BEAT BOOST!',
    subLine1: 'LEGEND!',
    subLine2Follow: 'THANKS FOR FOLLOWING!',
    subLine2Sub: 'THANKS FOR SUBSCRIBING!',
    newSound: (label) => `UNLOCKED: ${label} 🔥`,
    giftBanner: (u, g) => `🎁 ${u} DROPPED ${g}!`,
    mathCardTitle: 'LIVE MATH → SOUND',
    mathStep1: 'Letter → Note n → Pitch (Hz)',
    mathAxisY: 'sound y(t)',
    mathAxisT: 'time t',
  },
  fr: {
    followers: 'abonnés',
    subscribers: 'abonnés',
    likePrompt: 'tapote ♥ = BOOST 🔥',
    beatBoost: '⚡ BEAT EN FEU !',
    headline: 'Écris ton PRÉNOM → Écoute ta mélodie',
    watching: (v) => `v(t) = ${v} en direct`,
    drone: (k, note) => `drone : ⌊log₂ v⌋ = ${k} → ${note}`,
    sound: (label) => `son : ${label}`,
    idleTitle: 'TON PRÉNOM EN MUSIQUE ! 👇',
    idleSub: 'chaque lettre devient une note de maths en direct',
    byUser: (u) => `mélodie de ${u}`,
    next: (txt) => `suivant : ${txt}`,
    nextYou: 'TON PRÉNOM !',
    dropPrompt: 'Spamme DROP pour tout faire exploser ! 🔥',
    dropFull: (u) => `💥 DROP LANCÉ PAR ${u} !`,
    dropWith: (list) => `avec ${list}`,
    beatBanner: '🔥 +1 BEAT EN FEU !',
    subLine1: 'MERCI 🔥',
    subLine2Follow: 'BIENVENUE DANS LE LIVE !',
    subLine2Sub: 'BIENVENUE DANS LE LIVE !',
    newSound: (label) => `NOUVEAU SON : ${label} 🔥`,
    giftBanner: (u, g) => `🎁 LÉGENDE ${u} ENVOIE ${g} !`,
    mathCardTitle: 'MATHS EN DIRECT → SON',
    mathStep1: 'Lettre → Note n → Fréquence (Hz)',
    mathAxisY: 'son y(t)',
    mathAxisT: 'temps t',
  },
  ar: {
    followers: 'متابعين',
    subscribers: 'مشتركين',
    likePrompt: 'كبّس لايك = نار 🔥',
    beatBoost: '⚡ الإيقاع شاعل!',
    headline: 'اكتب اسمك واسمع لحنك بالرياضيات',
    watching: (v) => `المشاهدون الآن: ${v}`,
    drone: (k, note) => `drone: ⌊log₂ v⌋ = ${k} → ${note}`,
    sound: (label) => `الآلة: \u2066${label}\u2069`,
    idleTitle: 'جرّب تكتب اسمك الآن! 👇',
    idleSub: 'كل حرف من اسمك يتحوّل لنغمة موسيقية مباشرة',
    byUser: (u) => `لحن \u2066${u}\u2069`,
    next: (txt) => `القادم: ${txt}`,
    nextYou: 'اسمك أنت!',
    dropPrompt: 'اكتبوا دروب أو \u2066DROP\u2069 لتفجير الإيقاع! 🔥',
    dropFull: (u) => `💥 انفجار الإيقاع من \u2066${u}\u2069!`,
    dropWith: (list) => `بمشاركة \u2066${list}\u2069`,
    beatBanner: '🔥 +1 كبّس أكثر!',
    subLine1: 'شكراً يا بطل!',
    subLine2Follow: 'نوّرت البث 🔥',
    subLine2Sub: 'نوّرت البث 🔥',
    newSound: (label) => `صوت جديد: \u2066${label}\u2069 🔥`,
    giftBanner: (u, g) => `🎁 الأسطورة \u2066${u}\u2069 فجّر البث بـ \u2066${g}\u2069!`,
    mathCardTitle: 'معادلة الصوت بالرياضيات 📐',
    mathStep1: 'الحرف ← رقم النغمة ← التردد بالهرتز',
    mathAxisY: 'الموجة y(t)',
    mathAxisT: 'الزمن t',
  },
};

const DEMO_CHATTERS_BY_LANG = {
  en: [
    { user: '@sarah_vibes', msg: 'SARAH' },
    { user: '@alex_99', msg: 'ALEX MUSIC 🔥' },
    { user: '@maya_star', msg: 'MAYA ❤️' },
    { user: '@leo_beats', msg: 'DROP' },
    { user: '@zoe_live', msg: 'ZOE LOVES MATH' },
    { user: '@kai_wave', msg: 'DROP' },
    { user: '@adam_pro', msg: 'MOROCCO 🇲🇦' },
    { user: '@luna_x', msg: 'DROP' },
  ],
  fr: [
    { user: '@camille_fr', msg: 'CAMILLE ❤️' },
    { user: '@youssef_ma', msg: 'YOUSSEF 🇲🇦' },
    { user: '@ines_live', msg: 'INÈS MUSIQUE' },
    { user: '@lucas_99', msg: 'DROP' },
    { user: '@sofiane_dz', msg: 'SOFIANE 🔥' },
    { user: '@claire_m', msg: 'DROP' },
    { user: '@amine_pro', msg: 'AMINE LIVE' },
    { user: '@hugo_x', msg: 'DROP' },
  ],
  ar: [
    { user: '@youssef_ma', msg: 'يوسف 🇲🇦' },
    { user: '@amina_star', msg: 'أمينة ❤️' },
    { user: '@karim_live', msg: 'دروب' },
    { user: '@sara_99', msg: 'سارة 🔥' },
    { user: '@omar_pro', msg: 'المغرب 🇲🇦' },
    { user: '@nadia_vibes', msg: 'دروب' },
    { user: '@mehdi_x', msg: 'مهدي 🎵' },
    { user: '@salma_live', msg: 'DROP' },
  ],
};

// C Major / A Minor Pentatonic semitone offsets across 2+ octaves (matches Sound Factory: E=4->330Hz, I=7->392Hz, L=9->440Hz, U=19->784Hz)
// Guarantees EVERY random comment, Arabic/French/English word, emoji, and 4-layer polyphony ALWAYS harmonizes beautifully!
const PENTATONIC_N = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export function charToNoteInfo(ch) {
  const raw = (ch || ' ').replace(/[\u200B-\u200F\uFE0E\uFE0F]/g, '');
  if (!raw || raw === ' ' || raw === '\t') return null;
  // Normalize French/Latin accents (É, È, Ê, À, Ç) to base A-Z while preserving Arabic & emojis
  const norm = raw.normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const up = (norm || raw).toUpperCase();
  let deg = 0;
  const code = up.codePointAt(0) || 65;
  if (code >= 65 && code <= 90) {
    // Latin A..Z -> smooth upward pentatonic mapping
    deg = Math.floor(((code - 65) / 25) * (PENTATONIC_N.length - 1));
  } else if (code >= 0x0621 && code <= 0x06cc) {
    // Arabic alphabet (ء..ی) -> smooth upward pentatonic mapping!
    deg = Math.floor(((code - 0x0621) / (0x06cc - 0x0621)) * (PENTATONIC_N.length - 1));
  } else if (code >= 48 && code <= 57) {
    deg = 4 + ((code - 48) % (PENTATONIC_N.length - 4));
  } else {
    deg = 2 + (code % (PENTATONIC_N.length - 2));
  }
  const n = PENTATONIC_N[Math.max(0, Math.min(PENTATONIC_N.length - 1, deg))];
  const freq = 261.6256 * Math.pow(2, n / 12);
  return { ch: raw, n, freq };
}

export class InteractiveLiveEngine {
  constructor(canvas) {
    this.canvas = canvas;
    this.ctx = canvas.getContext('2d');
    this.aspect = '9:16'; // '9:16' (1080x1920) | '16:9' (1920x1080)
    this.W = 1080;
    this.H = 1920;

    // Stream live metrics + platform & language ('en' | 'fr' | 'ar')
    this.platform = 'tiktok'; // 'tiktok' | 'youtube'
    this.lang = 'en';
    this.subscribers = 18959;
    this.subProgress = 8; // out of 12 segments toward next sound
    this.likes = 192;
    this.viewers = 53;
    this.bpm = 126;
    this.giftBannerT = 0;
    this.giftBannerText = '';

    // Synth & state
    this.soundIdx = 0;
    this.isRunning = false;
    this.interactionMode = 'real'; // 'real' | 'hybrid' | 'fictive'
    this.demoBotEnabled = false;
    this.isLiveConnected = false; // true when connected to real TikTok/YouTube live
    this.lastRealEventSec = -99;
    this.rafId = 0;
    this.clockWorker = null;
    this.clockInterval = null;
    this.lastClockMs = 0;
    this.lastFrameMs = 0;
    this.elapsedSec = 0;

    // Sequencer timing (16 sixteenth-note steps = 1 bar or 8th notes = 2 bars; 16 steps = 2 bars @ 8th notes)
    this.stepSec = 60 / this.bpm / 2; // 8th-note grid: 16 chars = 2 bars!
    this.globalStep = 0;
    this.stepAccum = 0;

    // Active layered comments (up to 4 simultaneous layers) + queue
    this.activeLayers = [];
    this.queue = [];
    this.lastHitNote = { ch: 'L', n: 9, freq: 440, time: 0 };

    // DROP mechanic (3/3)
    this.dropCount = 0;
    this.dropTarget = 3;
    this.dropContributors = [];
    this.dropTriggerUser = '';
    this.dropMode = 'idle'; // 'idle' | 'build' | 'drop'
    this.dropBarsLeft = 0;

    // Beat Boost (Likes)
    this.beatBoostBars = 0;
    this.beatBoostBannerT = 0;

    // Paint-drip liquid transition & NEW SOUND splash
    this.dripT = 0; // 0 = inactive, >0..1.2s animating
    this.dripToDark = true;
    this.isDark = false;
    this.newSoundSplashT = 0;
    this.newSoundSplashObj = null;

    // Visual physics & particles
    this.subBalls = [];
    this.particles = [];
    this.heartRipples = [];
    this.sideHearts = [];
    this.rainStreaks = [];
    this.envelopeSpikes = []; // { step, strength }
    this.dronePhase = 0;

    // Demo bot timer
    this.botAccum = 0;
    this.botIdx = 0;

    // Web Audio real-time studio mastering chain (compressor + stereo hall reverb + tempo delay + warm pad)
    this.audioCtx = null;
    this.masterGain = null;
    this.compressor = null;
    this.musicBus = null;
    this.reverbSend = null;
    this.delaySend = null;
    this.droneOsc = null;
    this.droneOsc2 = null;
    this.droneGain = null;
    this.onStateChange = null;
  }

  createHallImpulse(ctx, seconds = 1.9, decay = 2.6) {
    const sr = ctx.sampleRate;
    const len = Math.floor(sr * seconds);
    const buf = ctx.createBuffer(2, len, sr);
    for (let ch = 0; ch < 2; ch++) {
      const data = buf.getChannelData(ch);
      let lp = 0;
      for (let i = 0; i < len; i++) {
        const env = Math.pow(1 - i / len, decay);
        const white = Math.random() * 2 - 1;
        // Soft low-pass damping for silky warm concert-hall tail
        lp = lp * 0.65 + white * 0.35;
        data[i] = lp * env;
      }
    }
    return buf;
  }

  initAudio() {
    if (!this.audioCtx) {
      const ctx = new (window.AudioContext || window.webkitAudioContext)();
      this.audioCtx = ctx;

      // Master glue compressor -> destination
      this.compressor = ctx.createDynamicsCompressor();
      this.compressor.threshold.value = -14;
      this.compressor.knee.value = 18;
      this.compressor.ratio.value = 4;
      this.compressor.attack.value = 0.006;
      this.compressor.release.value = 0.16;

      this.masterGain = ctx.createGain();
      this.masterGain.gain.value = 0.82;
      this.masterGain.connect(this.compressor);
      this.compressor.connect(ctx.destination);

      // Music bus (melody/chords/bass -> sidechained slightly on kicks)
      this.musicBus = ctx.createGain();
      this.musicBus.gain.value = 1.0;
      this.musicBus.connect(this.masterGain);

      // Silky Stereo Hall Reverb send
      const convolver = ctx.createConvolver();
      convolver.buffer = this.createHallImpulse(ctx, 1.85, 2.7);
      const revWet = ctx.createGain();
      revWet.gain.value = 0.34;
      this.reverbSend = ctx.createGain();
      this.reverbSend.gain.value = 1.0;
      this.reverbSend.connect(convolver);
      convolver.connect(revWet);
      revWet.connect(this.musicBus);

      // Tempo-synced Dotted-8th Warm Echo Delay send
      const delay = ctx.createDelay(1.0);
      delay.delayTime.value = (60 / this.bpm) * 0.75;
      const delayFb = ctx.createGain();
      delayFb.gain.value = 0.32;
      const delayLp = ctx.createBiquadFilter();
      delayLp.type = 'lowpass';
      delayLp.frequency.value = 2100;
      const delayWet = ctx.createGain();
      delayWet.gain.value = 0.26;
      this.delaySend = ctx.createGain();
      this.delaySend.gain.value = 1.0;
      this.delaySend.connect(delay);
      delay.connect(delayLp);
      delayLp.connect(delayFb);
      delayFb.connect(delay);
      delayLp.connect(delayWet);
      delayWet.connect(this.musicBus);

      // Background hum oscillator intentionally disabled for crystal-clear studio audio
      this.droneOsc = null;
      this.droneOsc2 = null;
      this.droneGain = null;
    }
    if (this.audioCtx.state === 'suspended') {
      this.audioCtx.resume();
    }
  }

  getDroneInfo() {
    const logVal = Math.max(0, Math.floor(Math.log2(Math.max(1, this.viewers))));
    const note = DRONE_NOTES[logVal % DRONE_NOTES.length];
    const freq = 261.6256 * Math.pow(2, note.semi / 12);
    return { logVal, noteName: note.name, freq };
  }

  updateDronePitch() {
    if (!this.droneOsc || !this.audioCtx) return;
    const { freq } = this.getDroneInfo();
    const now = this.audioCtx.currentTime;
    this.droneOsc.frequency.setTargetAtTime(freq * 0.25, now, 0.25);
    if (this.droneOsc2) this.droneOsc2.frequency.setTargetAtTime(freq * 0.502, now, 0.25);
  }

  startBackgroundClock() {
    this.stopBackgroundClock();
    this.lastClockMs = performance.now();
    const tickAudio = () => {
      if (!this.isRunning) return;
      const now = performance.now();
      const dt = Math.min(0.15, Math.max(0.001, (now - this.lastClockMs) / 1000));
      this.lastClockMs = now;
      if (this.audioCtx && this.audioCtx.state === 'suspended') {
        this.audioCtx.resume().catch(() => {});
      }
      this.update(dt);
      // When tab is hidden/minimized (rAF paused), still refresh canvas at ~20fps for OBS Window Capture
      if (document.hidden) this.render();
    };

    try {
      // Inline Web Worker is NOT throttled by Chrome when window is hidden or minimized!
      const blob = new Blob(
        ['let id = setInterval(() => postMessage(1), 25); onmessage = (e) => { if (e.data === "stop") clearInterval(id); };'],
        { type: 'application/javascript' }
      );
      const url = URL.createObjectURL(blob);
      this.clockWorker = new Worker(url);
      URL.revokeObjectURL(url);
      this.clockWorker.onmessage = tickAudio;
    } catch {
      this.clockInterval = setInterval(tickAudio, 25);
    }
  }

  stopBackgroundClock() {
    if (this.clockWorker) {
      try { this.clockWorker.postMessage('stop'); } catch {}
      try { this.clockWorker.terminate(); } catch {}
      this.clockWorker = null;
    }
    if (this.clockInterval) {
      clearInterval(this.clockInterval);
      this.clockInterval = null;
    }
  }

  start() {
    if (this.isRunning) return;
    this.initAudio();
    this.isRunning = true;
    this.lastFrameMs = performance.now();
    this.startBackgroundClock();
    this.loop(this.lastFrameMs);
    this.notify();
  }

  stop() {
    this.isRunning = false;
    this.stopBackgroundClock();
    if (this.rafId) {
      cancelAnimationFrame(this.rafId);
      this.rafId = 0;
    }
    if (this.audioCtx && this.audioCtx.state === 'running') {
      this.audioCtx.suspend();
    }
    this.notify();
  }

  notify() {
    if (this.onStateChange) this.onStateChange(this);
  }

  // --- REAL-TIME WEB AUDIO PRO MATH SYNTH VOICES ---
  playMathNote(freq, layerIdx = 0, duration = 0.38) {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const sound = this.dropMode === 'drop' ? SYNTH_SOUNDS[2] : SYNTH_SOUNDS[this.soundIdx];
    const vol = (layerIdx === 0 ? 0.24 : 0.12) * (this.dropMode === 'drop' ? 1.18 : 1.0);

    // Gentle stereo panning per layer so 4 overlapping comments sound wide & lush
    const pan = ctx.createStereoPanner ? ctx.createStereoPanner() : null;
    const panVal = layerIdx === 0 ? 0 : (layerIdx % 2 === 1 ? -0.42 : 0.42);
    if (pan) pan.pan.setValueAtTime(panVal, now);

    const env = ctx.createGain();
    env.gain.setValueAtTime(0.0001, now);
    env.gain.linearRampToValueAtTime(vol, now + 0.008);
    env.gain.exponentialRampToValueAtTime(vol * 0.35, now + duration * 0.38);
    env.gain.exponentialRampToValueAtTime(0.0001, now + duration * 1.35);

    const outNode = pan || env;
    if (pan) env.connect(pan);
    outNode.connect(this.musicBus);
    outNode.connect(this.reverbSend);
    if (layerIdx === 0) outNode.connect(this.delaySend);

    if (sound.id === 'FM' || sound.id === 'BELL') {
      // Warm FM Rhodes Pluck (FM) or Crystal Glass Bell (BELL)
      const car = ctx.createOscillator();
      const mod = ctx.createOscillator();
      const modGain = ctx.createGain();
      car.type = 'sine';
      mod.type = 'sine';
      car.frequency.setValueAtTime(freq, now);
      const ratio = sound.id === 'BELL' ? 2.0 : 2.0;
      mod.frequency.setValueAtTime(freq * ratio, now);
      // Fast metallic brightness transient that melts into a warm pure sine body!
      const peakMod = freq * (sound.id === 'BELL' ? 2.4 : 1.35);
      modGain.gain.setValueAtTime(peakMod, now);
      modGain.gain.exponentialRampToValueAtTime(Math.max(4, freq * 0.08), now + duration * 0.55);
      mod.connect(modGain);
      modGain.connect(car.frequency);
      car.connect(env);
      car.start(now);
      mod.start(now);
      car.stop(now + duration * 1.4);
      mod.stop(now + duration * 1.4);
    } else if (sound.id === 'PULSE') {
      // Lush filtered analog pulse pluck with filter envelope
      const osc = ctx.createOscillator();
      osc.type = 'square';
      osc.frequency.setValueAtTime(freq, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 2.4;
      lp.frequency.setValueAtTime(Math.min(7000, freq * 6.5), now);
      lp.frequency.exponentialRampToValueAtTime(Math.max(320, freq * 1.6), now + duration * 0.8);
      osc.connect(lp);
      lp.connect(env);
      osc.start(now);
      osc.stop(now + duration * 1.4);
    } else {
      // Detuned dual-sawtooth warm supersaw pluck
      const osc1 = ctx.createOscillator();
      const osc2 = ctx.createOscillator();
      osc1.type = 'sawtooth';
      osc2.type = 'sawtooth';
      osc1.frequency.setValueAtTime(freq * 0.996, now);
      osc2.frequency.setValueAtTime(freq * 1.004, now);
      const lp = ctx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.Q.value = 1.8;
      lp.frequency.setValueAtTime(Math.min(6800, freq * 6.0), now);
      lp.frequency.exponentialRampToValueAtTime(Math.max(360, freq * 1.8), now + duration * 0.9);
      osc1.connect(lp);
      osc2.connect(lp);
      lp.connect(env);
      osc1.start(now);
      osc2.start(now);
      osc1.stop(now + duration * 1.4);
      osc2.stop(now + duration * 1.4);
    }
  }

  /**
   * Warm harmonic bass & chord bed (A minor -> F major -> C major -> G major progression)
   * so the live stream always feels like a real cohesive electronic track!
   */
  playBassPulse(barIdx, heavy = false) {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    // A1 (55Hz) -> F1 (43.65Hz) -> C2 (65.4Hz) -> G1 (49Hz)
    const roots = [55.0, 43.65, 65.41, 49.0];
    const rootHz = roots[barIdx % roots.length];
    const dur = this.stepSec * 1.85;

    const osc = ctx.createOscillator();
    const sub = ctx.createOscillator();
    osc.type = 'sawtooth';
    sub.type = 'sine';
    osc.frequency.setValueAtTime(rootHz * 2, now);
    sub.frequency.setValueAtTime(rootHz, now);

    const lp = ctx.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(heavy ? 620 : 340, now);
    lp.frequency.exponentialRampToValueAtTime(140, now + dur);

    const g = ctx.createGain();
    const amp = heavy ? 0.24 : 0.14;
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(amp, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);

    osc.connect(lp);
    sub.connect(lp);
    lp.connect(g);
    g.connect(this.musicBus);
    osc.start(now);
    sub.start(now);
    osc.stop(now + dur + 0.03);
    sub.stop(now + dur + 0.03);
  }

  playKick(heavy = false) {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const ctx = this.audioCtx;
    const now = ctx.currentTime;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(heavy ? 155 : 128, now);
    osc.frequency.exponentialRampToValueAtTime(44, now + 0.12);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(heavy ? 0.56 : 0.36, now + 0.004);
    g.gain.exponentialRampToValueAtTime(0.001, now + (heavy ? 0.28 : 0.2));
    osc.connect(g);
    g.connect(this.masterGain);
    osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
    osc.start(now);
    osc.stop(now + 0.3);

    // Smooth 6ms sidechain pump (prevents 0ms discontinuity clicks!)
    if (this.musicBus) {
      this.musicBus.gain.cancelScheduledValues(now);
      this.musicBus.gain.setValueAtTime(this.musicBus.gain.value, now);
      this.musicBus.gain.linearRampToValueAtTime(heavy ? 0.55 : 0.78, now + 0.006);
      this.musicBus.gain.linearRampToValueAtTime(1.0, now + 0.16);
    }
  }

  playNoiseBurst(highpassHz, dur, amp) {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const sr = this.audioCtx.sampleRate;
    const len = Math.floor(sr * dur);
    const buf = this.audioCtx.createBuffer(1, len, sr);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.exp(-(i / len) * 5.5);
    }
    const src = this.audioCtx.createBufferSource();
    src.buffer = buf;
    const hp = this.audioCtx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = highpassHz;
    const g = this.audioCtx.createGain();
    g.gain.value = amp;
    src.connect(hp);
    hp.connect(g);
    g.connect(this.masterGain);
    src.start();
  }

  playSubChime() {
    if (!this.audioCtx || this.audioCtx.state !== 'running') return;
    const ctx = this.audioCtx;
    const base = ctx.currentTime;
    // Hardware WebAudio clock scheduling (never throttled in background tabs!)
    [523.25, 659.25, 783.99, 1046.5].forEach((f, idx) => {
      const t0 = base + idx * 0.075;
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(f, t0);
      g.gain.setValueAtTime(0.001, t0);
      g.gain.linearRampToValueAtTime(0.22, t0 + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.32);
      osc.connect(g);
      g.connect(this.musicBus || this.masterGain);
      osc.onended = () => { try { osc.disconnect(); g.disconnect(); } catch {} };
      osc.start(t0);
      osc.stop(t0 + 0.34);
    });
  }

  // --- INTERACTIVE LIVE EVENTS ---
  handleChatMessage(username, rawText, isReal = true) {
    const cleanUser = (username || '@viewer').startsWith('@') ? username : `@${username}`;
    const text = (rawText || '').trim();
    if (!text) return;
    const lower = text.toLowerCase();
    if (BAD_WORDS.some((w) => lower.includes(w))) return; // Keep stream family-friendly
    if (isReal) this.lastRealEventSec = this.elapsedSec;

    // Check DROP command (English, French, Arabic "دروب")
    if (lower === 'drop' || lower.startsWith('drop ') || text.includes('دروب')) {
      this.triggerDropVote(cleanUser);
      return;
    }

    // Convert up to 16 grapheme clusters (preserves 🇲🇦 flags, ❤️ hearts, and Arabic harakat!)
    let chars;
    if (typeof Intl !== 'undefined' && Intl.Segmenter) {
      const seg = new Intl.Segmenter(undefined, { granularity: 'grapheme' });
      chars = Array.from(seg.segment(text), (s) => s.segment).filter((c) => !/^[\u200B-\u200F\uFE0E\uFE0F]+$/.test(c)).slice(0, 16);
    } else {
      chars = Array.from(text).filter((c) => !/^[\u200B-\u200F\uFE0E\uFE0F]+$/.test(c)).slice(0, 16);
    }
    const notes = chars.map((ch) => charToNoteInfo(ch));
    const entry = {
      user: cleanUser,
      avatarChar: cleanUser.replace('@', '').charAt(0).toUpperCase() || 'U',
      text: chars.join('').toUpperCase(),
      chars,
      notes,
      isReal,
      startStep: this.globalStep + 2,
      lengthSteps: 16,
    };

    // Real viewer comments ALWAYS get instant #1 foreground priority (slot 0) in ALL modes!
    if (isReal) {
      entry.startStep = this.globalStep + 1;
      this.activeLayers.unshift(entry);
      if (this.activeLayers.length > 4) this.activeLayers.pop();
    } else if (this.activeLayers.length < 4) {
      this.activeLayers.push(entry);
    } else {
      this.queue.push(entry);
      if (this.queue.length > 24) this.queue.shift();
    }
    this.notify();
  }

  triggerDropVote(username = '@viewer') {
    const cleanUser = username.startsWith('@') ? username : `@${username}`;
    if (this.dropMode === 'drop') return;
    if (!this.dropContributors.includes(cleanUser)) {
      this.dropContributors.push(cleanUser);
    }
    this.dropCount = Math.min(this.dropTarget, this.dropCount + 1);
    this.dropTriggerUser = cleanUser;

    if (this.dropCount >= this.dropTarget && this.dropMode === 'idle') {
      this.dropMode = 'build';
      this.dropBarsLeft = 2; // 2-bar build-up snare roll, then liquid drip into DROP!
    }
    this.notify();
  }

  triggerLike(count = 1) {
    this.likes += count;
    this.beatBoostBars = Math.min(16, this.beatBoostBars + 4 * count);
    this.beatBoostBannerT = 2.8;
    // Spawn pulsing center heart ripples + rising side hearts
    this.heartRipples.push({ r: 24, alpha: 1.0 });
    for (let i = 0; i < 10; i++) {
      const isLeft = i % 2 === 0;
      this.sideHearts.push({
        x: isLeft ? 50 + Math.random() * 110 : this.W - 160 + Math.random() * 110,
        y: this.H * 0.65 + Math.random() * 250,
        vy: -(160 + Math.random() * 180),
        size: 16 + Math.random() * 18,
        alpha: 0.9,
      });
    }
    this.playNoiseBurst(1600, 0.09, 0.22);
    this.notify();
  }

  triggerSubscribe(username = '@new_sub') {
    this.subscribers += 1;
    this.subProgress += 1;
    this.playSubChime();

    // Spawn bouncing "+1 THANK YOU FOR SUBSCRIBING!" circular physics ball
    this.subBalls.push({
      x: this.W * (0.28 + Math.random() * 0.44),
      y: -140,
      vx: (Math.random() - 0.5) * 260,
      vy: 140,
      rot: (Math.random() - 0.5) * 0.4,
      vrot: (Math.random() - 0.5) * 2.2,
      r: 122,
      life: 5.5,
      user: username,
    });

    // When 12-segment unlock bar fills -> unlock next math sound + liquid paint drip!
    if (this.subProgress >= 12) {
      this.subProgress = 0;
      this.soundIdx = (this.soundIdx + 1) % SYNTH_SOUNDS.length;
      this.newSoundSplashObj = SYNTH_SOUNDS[this.soundIdx];
      this.newSoundSplashT = 2.6;
      this.startPaintDrip(this.isDark);
    }
    this.notify();
  }

  setInteractionMode(mode) {
    this.interactionMode = ['real', 'hybrid', 'fictive'].includes(mode) ? mode : 'real';
    this.demoBotEnabled = this.interactionMode === 'fictive' || this.interactionMode === 'hybrid';
    this.notify();
  }

  setAspect(aspect) {
    this.aspect = aspect === '16:9' ? '16:9' : '9:16';
    this.W = this.aspect === '16:9' ? 1920 : 1080;
    this.H = this.aspect === '16:9' ? 1080 : 1920;
    if (this.canvas) {
      this.canvas.width = this.W;
      this.canvas.height = this.H;
    }
    this.render();
    this.notify();
  }

  setLanguage(lang) {
    this.lang = LIVE_I18N[lang] ? lang : 'en';
    this.render();
    this.notify();
  }

  setPlatform(platform) {
    this.platform = platform === 'youtube' ? 'youtube' : 'tiktok';
    this.render();
    this.notify();
  }

  triggerGift(username = '@gifter', giftName = 'Rose', repeatCount = 1) {
    const cleanUser = username.startsWith('@') ? username : `@${username}`;
    const tr = LIVE_I18N[this.lang] || LIVE_I18N.en;
    const label = repeatCount > 1 ? `${repeatCount}× ${giftName}` : giftName;
    this.giftBannerText = tr.giftBanner(cleanUser, label);
    this.giftBannerT = 3.8;
    this.playSubChime();
    this.triggerLike(2);
    // TikTok Gift instantly fills the DROP bar and triggers the DROP!
    this.dropCount = this.dropTarget;
    this.dropTriggerUser = cleanUser;
    if (!this.dropContributors.includes(cleanUser)) this.dropContributors.push(cleanUser);
    if (this.dropMode === 'idle') {
      this.dropMode = 'build';
      this.dropBarsLeft = 2;
    }
    this.notify();
  }

  setViewers(v) {
    this.viewers = Math.max(1, Math.round(v));
    this.updateDronePitch();
    this.notify();
  }

  startPaintDrip(targetDark) {
    this.dripT = 0.001;
    this.dripToDark = targetDark;
  }

  // --- SEQUENCER STEP TICK (8th-note musical grid) ---
  onMusicalStep() {
    this.globalStep++;
    const stepInBar = this.globalStep % 8;

    // 1. Kick, Warm Bassline & Beat engine
    const barIdx = Math.floor(this.globalStep / 8);
    if (this.dropMode === 'drop') {
      if (stepInBar % 2 === 0) {
        this.playKick(true);
        this.envelopeSpikes.push({ step: this.globalStep, strength: 1.0 });
      } else {
        this.playBassPulse(barIdx, true);
        this.playNoiseBurst(6200, 0.042, 0.14);
      }
      if (stepInBar === 2 || stepInBar === 6) {
        this.playNoiseBurst(1800, 0.085, 0.20);
      }
      // Spawn rain streaks during DROP
      for (let i = 0; i < 3; i++) {
        this.rainStreaks.push({
          x: Math.random() * this.W,
          y: -80,
          vy: 1100 + Math.random() * 500,
          len: 55 + Math.random() * 65,
          alpha: 0.28 + Math.random() * 0.32,
        });
      }
    } else if (this.dropMode === 'build') {
      // Accelerating build-up snare roll!
      this.playNoiseBurst(1700, 0.055, 0.18);
      this.envelopeSpikes.push({ step: this.globalStep, strength: 0.78 });
    } else {
      // Silky electronic groove: kick on 1 & 3, rolling bass on offbeats, soft hi-hat shimmer
      if (stepInBar === 0 || stepInBar === 4) {
        this.playKick(false);
        this.envelopeSpikes.push({ step: this.globalStep, strength: 0.85 });
      }
      if (stepInBar === 1 || stepInBar === 5) {
        this.playBassPulse(barIdx, false);
      }
      if (stepInBar % 2 === 1) {
        this.playNoiseBurst(7400, 0.025, 0.055);
      }
      if (this.beatBoostBars > 0) {
        // Beat Boost adds crisp claps on 2 & 4 + sparkling shakers!
        if (stepInBar === 2 || stepInBar === 6) this.playNoiseBurst(1850, 0.08, 0.20);
        this.playNoiseBurst(6800, 0.03, 0.11);
      }
    }

    // 2. Bar transitions for DROP & Beat Boost
    if (stepInBar === 0) {
      if (this.beatBoostBars > 0) this.beatBoostBars--;
      if (this.dropMode === 'build') {
        this.dropBarsLeft--;
        if (this.dropBarsLeft <= 0) {
          this.dropMode = 'drop';
          this.dropBarsLeft = 8;
          this.startPaintDrip(true);
          // Confetti burst centered on active stage playhead (609 in 16:9, W*0.5 in 9:16)
          const stageCx = this.aspect === '16:9' ? 609 : this.W * 0.5;
          for (let i = 0; i < 45; i++) {
            this.particles.push({
              x: stageCx,
              y: this.H * 0.34,
              vx: (Math.random() - 0.5) * 900,
              vy: (Math.random() - 0.6) * 850,
              size: 8 + Math.random() * 12,
              rot: Math.random() * Math.PI * 2,
              vrot: (Math.random() - 0.5) * 10,
              life: 1.8 + Math.random() * 1.2,
            });
          }
        }
      } else if (this.dropMode === 'drop') {
        this.dropBarsLeft--;
        if (this.dropBarsLeft <= 0) {
          this.dropMode = 'idle';
          this.dropCount = 0;
          this.dropContributors = [];
          this.startPaintDrip(false);
        }
      }
    }

    // 3. Play active layered comment notes at this step
    for (let lIdx = 0; lIdx < this.activeLayers.length; lIdx++) {
      const layer = this.activeLayers[lIdx];
      const localStep = this.globalStep - layer.startStep;
      if (localStep >= 0 && localStep < layer.notes.length) {
        const note = layer.notes[localStep];
        if (note) {
          this.playMathNote(note.freq, lIdx, this.stepSec * 1.15);
          if (lIdx === 0) {
            this.lastHitNote = { ...note, time: this.elapsedSec };
            this.envelopeSpikes.push({ step: this.globalStep, strength: 0.92 });
            // Spawn spark confetti from actual playhead reticle
            const noteY = this.noteToY(note.n);
            const playheadX = this.aspect === '16:9' ? 609 : this.W * 0.5;
            for (let p = 0; p < 5; p++) {
              this.particles.push({
                x: playheadX,
                y: noteY,
                vx: (Math.random() - 0.5) * 320,
                vy: (Math.random() - 0.65) * 320,
                size: 5 + Math.random() * 6,
                rot: Math.random() * 6,
                vrot: (Math.random() - 0.5) * 8,
                life: 0.75,
              });
            }
          }
        }
      }
    }

    // Remove finished layers & pull from queue
    this.activeLayers = this.activeLayers.filter((l) => this.globalStep < l.startStep + l.lengthSteps + 6);
    while (this.activeLayers.length < 4 && this.queue.length > 0) {
      const next = this.queue.shift();
      next.startStep = this.globalStep + 2;
      this.activeLayers.push(next);
    }

    // Keep spike buffer bounded
    this.envelopeSpikes = this.envelopeSpikes.filter((s) => this.globalStep - s.step < 14);
  }

  noteToY(n) {
    const rollTop = this.aspect === '16:9' ? 305 : 445;
    const rollBot = this.aspect === '16:9' ? 565 : 745;
    const norm = Math.max(0, Math.min(1, n / 25));
    return rollBot - norm * (rollBot - rollTop);
  }

  // --- MAIN 60FPS VISUAL RENDER LOOP (audio & sequencer run on unthrottled Web Worker clock!) ---
  loop(nowMs) {
    if (!this.isRunning) return;
    this.lastFrameMs = nowMs;
    this.render();
    this.rafId = requestAnimationFrame((t) => this.loop(t));
  }

  update(dt) {
    this.elapsedSec += dt;
    this.stepSec = 60 / this.bpm / 2;
    this.stepAccum += dt;
    while (this.stepAccum >= this.stepSec) {
      this.stepAccum -= this.stepSec;
      this.onMusicalStep();
    }

    this.dronePhase += dt * 4.5;

    // Interaction mode bot:
    // - 'fictive': continuous simulated chat, likes, follows, and viewer drift
    // - 'hybrid': waits for real viewers first; smoothly fills quiet gaps (>4.5s idle) without overwriting real TikTok stats!
    if (this.interactionMode === 'fictive' || this.interactionMode === 'hybrid') {
      const isHybrid = this.interactionMode === 'hybrid';
      const quietSec = this.elapsedSec - this.lastRealEventSec;
      const interval = isHybrid ? 4.2 : 2.2;
      this.botAccum += dt;
      if (this.botAccum >= interval) {
        const shouldInject = !isHybrid || (quietSec > 4.5 && this.activeLayers.length < 2);
        if (shouldInject) {
          this.botAccum = 0;
          const list = DEMO_CHATTERS_BY_LANG[this.lang] || DEMO_CHATTERS_BY_LANG.en;
          const item = list[this.botIdx % list.length];
          this.botIdx++;
          this.handleChatMessage(item.user, item.msg, false);
          if (!isHybrid || !this.isLiveConnected) {
            if (this.botIdx % 4 === 0) this.triggerLike(1);
            if (this.botIdx % 6 === 0) this.triggerSubscribe(item.user);
            this.setViewers(Math.max(12, this.viewers + Math.floor((Math.random() - 0.45) * 6)));
          } else if (this.botIdx % 5 === 0) {
            // In Hybrid + Connected live: trigger visual Beat Boost shimmer without inflating real TikTok like count
            this.beatBoostBars = Math.min(8, this.beatBoostBars + 2);
            this.beatBoostBannerT = 2.0;
          }
        }
      }
    }

    // Paint drip animation
    if (this.dripT > 0) {
      this.dripT += dt * 1.35;
      if (this.dripT >= 0.55) this.isDark = this.dripToDark;
      if (this.dripT >= 1.15) this.dripT = 0;
    }

    if (this.newSoundSplashT > 0) this.newSoundSplashT = Math.max(0, this.newSoundSplashT - dt);
    if (this.beatBoostBannerT > 0) this.beatBoostBannerT = Math.max(0, this.beatBoostBannerT - dt);
    if (this.giftBannerT > 0) this.giftBannerT = Math.max(0, this.giftBannerT - dt);

    // Physics for "+1 THANK YOU" subscriber balls
    for (const b of this.subBalls) {
      b.vy += 1200 * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.rot += b.vrot * dt;
      if (b.x - b.r < 24) { b.x = 24 + b.r; b.vx = Math.abs(b.vx) * 0.78; }
      if (b.x + b.r > this.W - 24) { b.x = this.W - 24 - b.r; b.vx = -Math.abs(b.vx) * 0.78; }
      if (b.y + b.r > this.H * 0.76) {
        b.y = this.H * 0.76 - b.r;
        b.vy = -Math.abs(b.vy) * 0.62;
        b.vrot *= 0.85;
      }
      b.life -= dt;
    }
    this.subBalls = this.subBalls.filter((b) => b.life > 0);

    // Particles
    for (const p of this.particles) {
      p.vy += 620 * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.vrot * dt;
      p.life -= dt;
    }
    this.particles = this.particles.filter((p) => p.life > 0);

    // Heart ripples & side hearts
    for (const r of this.heartRipples) {
      r.r += 420 * dt;
      r.alpha -= 1.25 * dt;
    }
    this.heartRipples = this.heartRipples.filter((r) => r.alpha > 0);

    for (const h of this.sideHearts) {
      h.y += h.vy * dt;
      h.alpha -= 0.45 * dt;
    }
    this.sideHearts = this.sideHearts.filter((h) => h.alpha > 0);

    for (const rs of this.rainStreaks) {
      rs.y += rs.vy * dt;
    }
    this.rainStreaks = this.rainStreaks.filter((rs) => rs.y < this.H + 100);
  }

    // --- CANVAS RENDERER (Supports BOTH 9:16 Vertical 1080x1920 AND 16:9 Landscape 1920x1080) ---
  render() {
    const ctx = this.ctx;
    const W = this.W;
    const H = this.H;
    const isWide = this.aspect === '16:9';
    if (this.canvas.width !== W || this.canvas.height !== H) {
      this.canvas.width = W;
      this.canvas.height = H;
    }

    const dark = this.isDark;
    const bg = dark ? '#000000' : '#EEEEEE';
    const fg = dark ? '#FFFFFF' : '#111111';
    const mid = dark ? '#999999' : '#666666';
    const faint = dark ? '#444444' : '#CCCCCC';

    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    if (dark && this.rainStreaks.length) {
      ctx.save();
      ctx.strokeStyle = 'rgba(255,255,255,0.22)';
      ctx.lineWidth = 3;
      for (const rs of this.rainStreaks) {
        ctx.beginPath();
        ctx.moveTo(rs.x, rs.y);
        ctx.lineTo(rs.x, rs.y + rs.len);
        ctx.stroke();
      }
      ctx.restore();
    }

    const tr = LIVE_I18N[this.lang] || LIVE_I18N.en;
    const isAr = this.lang === 'ar';
    const uiFont = isAr
      ? '"Cairo", "Segoe UI", "Tahoma", sans-serif'
      : '"Space Grotesk", system-ui, -apple-system, sans-serif';

    const hitAge = Math.max(0, this.elapsedSec - (this.lastHitNote?.time || 0));
    if (dark && hitAge < 0.14) {
      ctx.fillStyle = `rgba(255,255,255,${(0.14 - hitAge) * 0.28})`;
      ctx.fillRect(0, 0, W, H);
    }

    // Top-center pulsing ● LIVE pill
    ctx.save();
    ctx.direction = 'ltr';
    const pulse = 0.65 + 0.35 * Math.sin(this.elapsedSec * 5.5);
    const livePillY = isWide ? 24 : 44;
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.12)' : 'rgba(17,17,17,0.08)';
    ctx.beginPath();
    ctx.roundRect(W * 0.5 - 68, livePillY, 136, 36, 18);
    ctx.fill();
    ctx.fillStyle = `rgba(239, 68, 68, ${pulse.toFixed(2)})`;
    ctx.beginPath();
    ctx.arc(W * 0.5 - 38, livePillY + 18, 7, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = fg;
    ctx.font = '800 20px "Space Grotesk", system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    ctx.fillText('LIVE', W * 0.5 - 20, livePillY + 19);
    ctx.restore();

    // 1. TOP HUD: Followers (left) | Center Headline (in 16:9) | Likes & Beat Boost (right)
    ctx.save();
    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    const subCx = isWide ? 240 : W * 0.27;
    const likeCx = isWide ? W - 240 : W * 0.73;
    const hudY = isWide ? 72 : 136;

    ctx.fillStyle = fg;
    ctx.font = `800 ${isWide ? 48 : 58}px ${uiFont}`;
    ctx.fillText(this.subscribers.toLocaleString('en-US'), subCx, hudY);
    ctx.fillStyle = mid;
    ctx.font = `700 ${isWide ? 20 : 24}px ${uiFont}`;
    ctx.fillText(this.platform === 'tiktok' ? tr.followers : tr.subscribers, subCx, hudY + 38);

    // 12-segment sound unlock bar
    const nextSound = SYNTH_SOUNDS[(this.soundIdx + 1) % SYNTH_SOUNDS.length];
    const segW = 14;
    const segGap = 4;
    const barStartX = isWide ? 70 : W * 0.08;
    const barY = isWide ? 136 : 208;
    for (let i = 0; i < 12; i++) {
      ctx.fillStyle = i < this.subProgress ? fg : faint;
      ctx.fillRect(barStartX + i * (segW + segGap), barY, segW, 13);
    }
    ctx.direction = 'ltr';
    ctx.textAlign = 'left';
    ctx.fillStyle = mid;
    ctx.font = '700 18px "Space Grotesk", system-ui, sans-serif';
    ctx.fillText(`→ ${nextSound.label}`, barStartX + 12 * (segW + segGap) + 10, barY + 6);
    ctx.direction = isAr ? 'rtl' : 'ltr';

    if (!isWide) {
      ctx.strokeStyle = faint;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(W * 0.5, 106);
      ctx.lineTo(W * 0.5, 224);
      ctx.stroke();
    }

    // Likes & Beat Boost
    ctx.textAlign = 'center';
    ctx.fillStyle = fg;
    ctx.font = `800 ${isWide ? 48 : 56}px ${uiFont}`;
    ctx.direction = 'ltr';
    ctx.fillText(`♥ ${this.likes.toLocaleString('en-US')}`, likeCx, hudY);
    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.fillStyle = this.beatBoostBars > 0 ? fg : mid;
    ctx.font = `${this.beatBoostBars > 0 ? '900' : '700'} ${isWide ? 21 : 25}px ${uiFont}`;
    ctx.fillText(this.beatBoostBars > 0 ? tr.beatBoost : tr.likePrompt, likeCx, hudY + 40);

    // 2. HEADLINE BANNER
    ctx.fillStyle = fg;
    ctx.font = `900 ${isWide ? 42 : this.lang === 'fr' ? 42 : isAr ? 48 : 44}px ${uiFont}`;
    ctx.fillText(tr.headline, W * 0.5, isWide ? 108 : 274);

    // 3. VIEWER / DRONE MATH BAR
    const drone = this.getDroneInfo();
    const viewerY = isWide ? 186 : 328;
    const droneY = isWide ? 218 : 362;
    ctx.font = `700 ${isWide ? 22 : 26}px ${uiFont}`;
    if (isAr) {
      ctx.direction = 'rtl';
      ctx.textAlign = 'right';
      ctx.fillStyle = fg;
      ctx.fillText(tr.watching(this.viewers), W - 58, viewerY);
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = mid;
      ctx.fillText(tr.drone(drone.logVal, drone.noteName), 58, viewerY);
    } else {
      ctx.direction = 'ltr';
      ctx.textAlign = 'left';
      ctx.fillStyle = fg;
      ctx.fillText(tr.watching(this.viewers), 58, viewerY);
      ctx.textAlign = 'right';
      ctx.fillStyle = mid;
      ctx.fillText(tr.drone(drone.logVal, drone.noteName), W - 58, viewerY);
    }

    // Continuous horizontal drone waveform strip
    ctx.strokeStyle = fg;
    ctx.lineWidth = 3;
    ctx.beginPath();
    for (let x = 58; x <= W - 58; x += 6) {
      const u = (x - 58) / (W - 116);
      const amp = this.beatBoostBars > 0 ? 10 : 5.5;
      const y = droneY + Math.sin(u * Math.PI * (isWide ? 16 : 10) - this.dronePhase) * amp;
      if (x === 58) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.stroke();
    ctx.fillStyle = fg;
    ctx.beginPath();
    ctx.arc(W - 58, droneY, 7, 0, Math.PI * 2);
    ctx.fill();
    if (this.beatBoostBars > 0) {
      ctx.strokeStyle = fg;
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(W - 58, droneY, 16 + Math.sin(this.elapsedSec * 14) * 4, 0, Math.PI * 2);
      ctx.stroke();
    }
    ctx.restore();

    // 4. SCROLLING PIANO ROLL + PLAYHEAD + ENVELOPE ROW
    const rollLeft = 58;
    const rollRight = isWide ? 1160 : W - 58;
    const rollTop = isWide ? 275 : 415;
    const rollBot = isWide ? 585 : 775;
    const playheadX = (rollLeft + rollRight) * 0.5;
    const pxPerStep = isWide ? 62 : 58;
    const smoothStep = this.globalStep + this.stepAccum / Math.max(0.01, this.stepSec);

    ctx.save();
    const curSound = this.dropMode === 'drop' ? SYNTH_SOUNDS[2] : SYNTH_SOUNDS[this.soundIdx];
    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.fillStyle = mid;
    ctx.font = `700 22px ${uiFont}`;
    ctx.textAlign = isAr ? 'right' : 'left';
    ctx.fillText(tr.sound(curSound.label), isAr ? rollRight : rollLeft, rollTop + 14);
    ctx.direction = 'ltr';

    ctx.strokeStyle = faint;
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(playheadX, rollTop);
    ctx.lineTo(playheadX, rollBot + 72);
    ctx.stroke();

    ctx.save();
    ctx.beginPath();
    ctx.rect(rollLeft, rollTop, rollRight - rollLeft, rollBot - rollTop + 86);
    ctx.clip();

    let reticleY = null;
    for (let lIdx = this.activeLayers.length - 1; lIdx >= 0; lIdx--) {
      const layer = this.activeLayers[lIdx];
      const isPrimary = lIdx === 0;
      for (let i = 0; i < layer.notes.length; i++) {
        const note = layer.notes[i];
        if (!note) continue;
        const noteStep = layer.startStep + i;
        const dx = (noteStep - smoothStep) * pxPerStep;
        const x = playheadX + dx;
        const barW = pxPerStep * 0.86;
        if (x + barW < rollLeft - 20 || x > rollRight + 20) continue;

        const y = this.noteToY(note.n);
        const isPassed = noteStep <= smoothStep;
        const isHitting = Math.abs(noteStep - smoothStep) < 0.65;

        ctx.fillStyle = isPrimary ? (isPassed ? fg : faint) : isPassed ? mid : faint;
        ctx.beginPath();
        ctx.roundRect(x, y - 8, barW, 16, 8);
        ctx.fill();

        ctx.font = `${isPrimary ? '800' : '600'} 26px system-ui, -apple-system, sans-serif`;
        ctx.textAlign = 'center';
        ctx.fillText(note.ch, x + barW * 0.5, y - 16);

        if (isPrimary && isHitting) reticleY = y;
      }
    }

    if (reticleY !== null) {
      ctx.strokeStyle = fg;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(playheadX, reticleY, 24, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(playheadX, reticleY, 9, 0, Math.PI * 2);
      ctx.fill();
    }

    const envBaseY = rollBot + 60;
    ctx.strokeStyle = faint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rollLeft, envBaseY);
    ctx.lineTo(rollRight, envBaseY);
    ctx.stroke();

    for (const sp of this.envelopeSpikes) {
      const sx = playheadX + (sp.step - smoothStep) * pxPerStep;
      if (sx < rollLeft - 40 || sx > rollRight + 40) continue;
      const spikeH = 50 * sp.strength;
      ctx.strokeStyle = sp.step <= smoothStep ? fg : faint;
      ctx.lineWidth = 3.5;
      ctx.beginPath();
      ctx.moveTo(sx, envBaseY);
      ctx.lineTo(sx + 3, envBaseY - spikeH);
      for (let k = 1; k <= 16; k++) {
        const u = k / 16;
        ctx.lineTo(sx + 3 + u * 44, envBaseY - spikeH * Math.exp(-u * 4.2));
      }
      ctx.stroke();
    }
    ctx.restore();

    // 5. PLAYHEAD PITCH PILL + BIG LIVE MATH CARD (Right column in 16:9, Bottom card in 9:16!)
    const hit = this.lastHitNote;
    const f0 = Math.round(hit.freq);
    const activeFreqs = [f0];
    for (let lIdx = 1; lIdx < this.activeLayers.length; lIdx++) {
      const layer = this.activeLayers[lIdx];
      const idx = Math.floor(smoothStep - layer.startStep);
      const ln = idx >= 0 && idx < layer.notes.length ? layer.notes[idx] : null;
      if (ln) {
        const lf = Math.round(ln.freq);
        if (!activeFreqs.includes(lf)) activeFreqs.push(lf);
      }
    }

    let simpleWaveEq = '';
    if (activeFreqs.length > 1) {
      simpleWaveEq =
        'y(t) = ' +
        activeFreqs
          .slice(0, 2)
          .map((fq, i) => (i === 0 ? `sin(2π·${fq}·t)` : `0.5·sin(2π·${fq}·t)`))
          .join(' + ');
    } else if (curSound.id === 'FM') {
      simpleWaveEq = `y(t) = sin(2π·${f0}·t + sin(2π·${f0 * 2}·t))`;
    } else if (curSound.id === 'BELL') {
      simpleWaveEq = `y(t) = e⁻⁴ᵗ · sin(2π·${f0}·t)`;
    } else if (curSound.id === 'PULSE') {
      simpleWaveEq = `y(t) = sgn(sin(2π·${f0}·t))`;
    } else {
      simpleWaveEq = `y(t) = Σ sin(2π·k·${f0}·t) / k`;
    }

    if (!isWide) {
      ctx.direction = 'ltr';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = fg;
      ctx.font = '800 34px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(`"${hit.ch}"  =  ${f0} Hz`, W * 0.5, 895);
    }

    const cardX = isWide ? 1205 : 64;
    const cardY = isWide ? 275 : 1288;
    const cardW = isWide ? 657 : W - 128;
    const cardH = isWide ? 725 : 340;
    const cardCx = cardX + cardW * 0.5;

    ctx.save();
    ctx.fillStyle = dark ? 'rgba(255,255,255,0.06)' : 'rgba(255,255,255,0.72)';
    ctx.strokeStyle = dark ? 'rgba(255,255,255,0.22)' : 'rgba(17,17,17,0.18)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.roundRect(cardX, cardY, cardW, cardH, 24);
    ctx.fill();
    ctx.stroke();

    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = fg;
    ctx.font = `900 ${isWide ? 32 : 28}px ${uiFont}`;
    ctx.fillText(tr.mathCardTitle, cardCx, cardY + (isWide ? 48 : 34));
    ctx.fillStyle = mid;
    ctx.font = `700 ${isWide ? 22 : 22}px ${uiFont}`;
    ctx.fillText(tr.mathStep1, cardCx, cardY + (isWide ? 88 : 68));

    if (isWide) {
      ctx.direction = 'ltr';
      ctx.fillStyle = fg;
      ctx.font = '900 54px "Space Grotesk", system-ui, sans-serif';
      ctx.fillText(`"${hit.ch}"  =  ${f0} Hz`, cardCx, cardY + 162);
    }

    ctx.direction = 'ltr';
    ctx.fillStyle = fg;
    ctx.font = `800 ${isWide ? 32 : 36}px Georgia, "Times New Roman", serif`;
    ctx.fillText(`f = 261.6 × 2^(${hit.n}/12) = ${f0} Hz`, cardCx, cardY + (isWide ? 236 : 116));

    ctx.fillStyle = dark ? '#38bdf8' : '#b91c1c';
    ctx.font = `italic 700 ${isWide ? 28 : 34}px Georgia, "Times New Roman", serif`;
    ctx.fillText(simpleWaveEq, cardCx, cardY + (isWide ? 294 : 166));

    const oscLeft = cardX + 46;
    const oscRight = cardX + cardW - 46;
    const oscW = oscRight - oscLeft;
    const oscY = isWide ? cardY + 515 : cardY + 258;
    const oscHalfH = isWide ? 140 : 56;

    ctx.strokeStyle = faint;
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(oscLeft, oscY);
    ctx.lineTo(oscRight, oscY);
    ctx.moveTo(oscLeft, oscY - oscHalfH);
    ctx.lineTo(oscLeft, oscY + oscHalfH);
    ctx.stroke();

    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.fillStyle = mid;
    ctx.font = `700 18px ${uiFont}`;
    ctx.textAlign = 'left';
    ctx.fillText(tr.mathAxisY, oscLeft + 10, oscY - oscHalfH + 14);
    ctx.textAlign = 'right';
    ctx.fillText(tr.mathAxisT, oscRight, oscY + 34);

    const envAge = Math.max(0, this.elapsedSec - (hit.time || 0));
    const oscAmp = (isWide ? 105 : 44) * Math.exp(-envAge * 1.8) + (isWide ? 24 : 12);
    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    const cycles = Math.max(2, Math.min(11, (f0 / 261.6) * 3.2));
    let tipY = oscY;
    for (let i = 0; i <= 200; i++) {
      const u = i / 200;
      const x = oscLeft + u * oscW;
      const ph = u * Math.PI * 2 * cycles - this.elapsedSec * 10;
      let s = 0;
      if (activeFreqs.length > 1) {
        s = Math.sin(ph) * 0.65 + Math.sin(ph * (activeFreqs[1] / f0)) * 0.35;
      } else if (curSound.id === 'FM' || curSound.id === 'BELL') {
        s = Math.sin(ph + 1.1 * Math.sin(ph * 2));
      } else if (curSound.id === 'PULSE') {
        s = Math.sin(ph) >= 0 ? 0.85 : -0.85;
      } else {
        s = Math.sin(ph) * 0.68 - Math.sin(ph * 2) * 0.30 + Math.sin(ph * 3) * 0.18;
      }
      const win = Math.sin(u * Math.PI);
      const y = oscY - s * oscAmp * win;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
      if (i === 100) tipY = y;
    }
    ctx.stroke();

    ctx.fillStyle = dark ? '#38bdf8' : '#b91c1c';
    ctx.beginPath();
    ctx.arc(oscLeft + oscW * 0.5, tipY, 9, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // 6. ACTIVE KARAOKE COMMENT DISPLAY + SPOTLIGHT POP + QUEUE
    const stageCx = isWide ? (rollLeft + rollRight) * 0.5 : W * 0.5;
    const nameY = isWide ? 720 : 985;
    ctx.direction = isAr ? 'rtl' : 'ltr';
    const primary = this.activeLayers[0];
    if (primary) {
      const curIdx = Math.floor(smoothStep - primary.startStep);
      const hasArabicText = /[\u0600-\u06FF]/.test(primary.text);
      const popAge = Math.max(0, smoothStep - primary.startStep);
      const popScale = popAge < 1.2 ? 1 + 0.08 * Math.exp(-popAge * 4.5) : 1;

      ctx.save();
      ctx.translate(stageCx, nameY);
      ctx.scale(popScale, popScale);
      ctx.font = `900 ${isWide ? 64 : hasArabicText ? 72 : 74}px ${uiFont}`;

      if (hasArabicText) {
        ctx.direction = 'rtl';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        const tw = ctx.measureText(primary.text).width;
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(17,17,17,0.06)';
        ctx.beginPath();
        ctx.roundRect(-tw * 0.5 - 32, -46, tw + 64, 92, 22);
        ctx.fill();
        ctx.fillStyle = fg;
        ctx.fillText(primary.text, 0, -2);
        const frac = Math.max(0, Math.min(1, (curIdx + 0.5) / Math.max(1, primary.chars.length)));
        const barW = Math.max(42, tw / Math.max(1, primary.chars.length));
        ctx.fillRect(tw * 0.5 - frac * tw - barW * 0.5, 32, barW, 6);
      } else {
        ctx.direction = 'ltr';
        ctx.textBaseline = 'middle';
        const totalW = primary.chars.reduce((acc, c) => acc + ctx.measureText(c.toUpperCase()).width, 0);
        ctx.fillStyle = dark ? 'rgba(255,255,255,0.08)' : 'rgba(17,17,17,0.06)';
        ctx.beginPath();
        ctx.roundRect(-totalW * 0.5 - 32, -46, totalW + 64, 92, 22);
        ctx.fill();
        let cx = -totalW * 0.5;
        ctx.textAlign = 'left';
        primary.chars.forEach((c, i) => {
          const up = c.toUpperCase();
          ctx.fillStyle = i === curIdx ? fg : faint;
          ctx.fillText(up, cx, 0);
          cx += ctx.measureText(up).width;
        });
      }
      ctx.restore();

      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.textAlign = 'center';
      ctx.fillStyle = mid;
      ctx.font = `700 26px ${uiFont}`;
      ctx.fillText(tr.byUser(primary.user), stageCx, nameY + 64);

      const nextPreview = this.activeLayers[1]?.text || this.queue[0]?.text || tr.nextYou;
      ctx.font = `600 24px ${uiFont}`;
      ctx.fillText(tr.next(nextPreview), stageCx, nameY + 100);
    } else {
      ctx.textAlign = 'center';
      ctx.fillStyle = fg;
      ctx.font = `900 ${isWide ? 56 : this.lang === 'fr' ? 60 : 72}px ${uiFont}`;
      ctx.fillText(tr.idleTitle, stageCx, nameY);
      ctx.fillStyle = mid;
      ctx.font = `600 ${isWide ? 24 : 27}px ${uiFont}`;
      ctx.fillText(tr.idleSub, stageCx, nameY + 56);
      ctx.fillText(tr.next(tr.nextYou), stageCx, nameY + 94);
    }

    // 7. INTERACTIVE DROP BAR
    const dropLabelY = isWide ? 892 : 1152;
    const dropBarY = isWide ? 918 : 1178;
    const dropBarW = isWide ? rollRight - rollLeft - 40 : W * 0.84;
    const dropBarH = 44;
    const dropBarX = stageCx - dropBarW * 0.5;

    ctx.direction = isAr ? 'rtl' : 'ltr';
    ctx.textAlign = 'center';
    ctx.fillStyle = fg;
    ctx.font = `800 ${isWide ? 28 : 32}px ${uiFont}`;
    const dropTitle =
      this.dropMode === 'drop' || this.dropCount >= this.dropTarget
        ? tr.dropFull(this.dropTriggerUser || '@viewer')
        : tr.dropPrompt;
    ctx.fillText(dropTitle, stageCx, dropLabelY);

    ctx.strokeStyle = fg;
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.roundRect(dropBarX, dropBarY, dropBarW, dropBarH, 8);
    ctx.stroke();

    const fillRatio = this.dropMode === 'drop' ? 1 : this.dropCount / this.dropTarget;
    const blocks = 24;
    const filledBlocks = Math.round(blocks * fillRatio);
    const innerPad = 6;
    const blkW = (dropBarW - innerPad * 2 - (blocks - 1) * 4) / blocks;
    for (let i = 0; i < filledBlocks; i++) {
      ctx.fillStyle = fg;
      ctx.fillRect(dropBarX + innerPad + i * (blkW + 4), dropBarY + innerPad, blkW, dropBarH - innerPad * 2);
    }

    ctx.fillStyle = mid;
    ctx.font = `700 24px ${uiFont}`;
    const hasContrib = this.dropContributors.length > 0 && this.dropCount >= this.dropTarget;
    ctx.direction = hasContrib && isAr ? 'rtl' : 'ltr';
    const subDropText = hasContrib
      ? tr.dropWith(this.dropContributors.slice(0, 3).join(' · '))
      : `${this.dropCount} / ${this.dropTarget}`;
    ctx.fillText(subDropText, stageCx, dropBarY + dropBarH + 28);
    ctx.restore();

    // 8. BEAT BOOST HEART RIPPLES, SIDE HEARTS & SLIDE-IN BANNER
    if (this.heartRipples.length) {
      ctx.save();
      for (const r of this.heartRipples) {
        ctx.strokeStyle = dark ? `rgba(255,255,255,${r.alpha})` : `rgba(17,17,17,${r.alpha})`;
        ctx.lineWidth = 5;
        ctx.beginPath();
        ctx.arc(isWide ? 609 : W * 0.5, H * 0.42, r.r, 0, Math.PI * 2);
        ctx.stroke();
      }
      ctx.restore();
    }
    if (this.sideHearts.length) {
      ctx.save();
      ctx.textAlign = 'center';
      for (const h of this.sideHearts) {
        ctx.fillStyle = dark ? `rgba(255,255,255,${h.alpha})` : `rgba(17,17,17,${h.alpha})`;
        ctx.font = `700 ${Math.round(h.size)}px system-ui, sans-serif`;
        ctx.fillText('♥', h.x, h.y);
      }
      ctx.restore();
    }
    if (this.beatBoostBannerT > 0) {
      const slide = Math.min(1, this.beatBoostBannerT * 2.5);
      const bx = isWide ? 1160 - 340 * slide : W - 360 * slide;
      ctx.save();
      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.fillStyle = fg;
      const bannerY = isWide ? 216 : 464;
      ctx.beginPath();
      ctx.roundRect(bx, bannerY, 340, 48, [24, 0, 0, 24]);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.font = `800 22px ${uiFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(tr.beatBanner, bx + 170, bannerY + 24);
      ctx.restore();
    }

    if (this.giftBannerT > 0 && this.giftBannerText) {
      const a = Math.min(1, this.giftBannerT);
      ctx.save();
      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.globalAlpha = a;
      ctx.fillStyle = fg;
      const gX = isWide ? 58 : W * 0.08;
      const gW = isWide ? 1102 : W * 0.84;
      const gY = isWide ? 286 : 1198;
      ctx.beginPath();
      ctx.roundRect(gX, gY, gW, 64, 32);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.font = `900 28px ${uiFont}`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.giftBannerText, gX + gW * 0.5, gY + 32, gW - 36);
      ctx.restore();
    }

    // 9. BOUNCING "+1 THANK YOU" PHYSICS BALLS
    for (const b of this.subBalls) {
      const alpha = Math.min(1, b.life);
      ctx.save();
      ctx.direction = isAr ? 'rtl' : 'ltr';
      ctx.globalAlpha = alpha;
      ctx.translate(b.x, b.y);
      ctx.rotate(b.rot);
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.arc(0, 0, b.r, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = bg;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.arc(0, 0, b.r - 12, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = bg;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = `900 44px ${uiFont}`;
      ctx.fillText('+1', 0, -34);
      ctx.font = `800 24px ${uiFont}`;
      ctx.fillText(tr.subLine1, 0, 10);
      ctx.font = `700 18px ${uiFont}`;
      ctx.fillText(this.platform === 'tiktok' ? tr.subLine2Follow : tr.subLine2Sub, 0, 42);
      ctx.restore();
    }

    // 10. CONFETTI / SPARK PARTICLES
    if (this.particles.length) {
      ctx.save();
      ctx.fillStyle = fg;
      for (const p of this.particles) {
        ctx.save();
        ctx.globalAlpha = Math.max(0, Math.min(1, p.life));
        ctx.translate(p.x, p.y);
        ctx.rotate(p.rot);
        ctx.fillRect(-p.size * 0.5, -p.size * 0.5, p.size, p.size * 0.6);
        ctx.restore();
      }
      ctx.restore();
    }

    // 11. NEW SOUND UNLOCK FORMULA SPLASH
    if (this.newSoundSplashT > 0 && this.newSoundSplashObj) {
      const a = Math.min(1, this.newSoundSplashT);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = fg;
      ctx.beginPath();
      ctx.roundRect(W * 0.12, H * 0.36, W * 0.76, 220, 20);
      ctx.fill();
      ctx.fillStyle = bg;
      ctx.textAlign = 'center';
      ctx.font = '900 52px system-ui, sans-serif';
      ctx.fillText(tr.newSound(this.newSoundSplashObj.label), W * 0.5, H * 0.36 + 76);
      ctx.font = 'italic 400 32px Georgia, serif';
      ctx.fillText(this.newSoundSplashObj.formula, W * 0.5, H * 0.36 + 150);
      ctx.restore();
    }

    // 12. LIQUID INK PAINT-DRIP CURTAIN TRANSITION
    if (this.dripT > 0) {
      const p = Math.min(1, this.dripT / 1.15);
      const curtainY = p < 0.5 ? (p * 2) * H : (1 - (p - 0.5) * 2) * H;
      ctx.save();
      ctx.fillStyle = this.dripToDark ? '#000000' : '#EEEEEE';
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(W, 0);
      ctx.lineTo(W, curtainY);
      for (let x = W; x >= 0; x -= 45) {
        const drip = Math.sin(x * 0.025 + this.dripT * 5) * 85 + Math.cos(x * 0.06) * 45;
        ctx.lineTo(x, curtainY + drip);
      }
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
  }
}

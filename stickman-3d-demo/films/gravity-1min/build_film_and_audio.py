"""
Builds BOTH:
  1) films/gravity-1min/film.json (60.0s, 1800 frames @ 30 fps, 24 dynamic shots, word-synced captions)
  2) audio/gravity_mix.wav (60.0s stereo WAV: Windows SAPI VO + SFX + curious underscore)
"""
import os, json, math, wave, struct, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FILM_DIR = os.path.join(ROOT, "films", "gravity-1min")
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(FILM_DIR, exist_ok=True)
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
DURATION = 60.0
N = int(SR * DURATION)

# 24 rapid shots (~2.5s each = 60.0s total) matching the Rick's Clips formula!
BEATS = [
    # (t0, t1, sentence, emphasis_word, shot_spec)
    (0.0, 2.6, "Drop a bowling ball and a feather in space.", "space.", {
        "id": "s01_hook_a", "set": "apple-orchard", "setOpts": {"dropApple": True, "dropAt": 0.6},
        "lighting": "exterior-sunny", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.0, 1.45, 3.6], "to": [0.1, 1.40, 3.0], "lookAt": [0.05, 1.25, -0.3], "lens": 34},
        "actors": [{"id": "sam", "pos": [-0.55, 0, -0.2], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "grin-teeth", "extras": []}]}]
    }),
    (2.6, 5.2, "They hit the floor at the exact same time.", "SAME", {
        "id": "s02_hook_b", "set": "apple-orchard", "setOpts": {"dropApple": True, "dropAt": 0.0},
        "lighting": "exterior-sunny", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.3, 1.35, 3.3], "to": [0.35, 1.42, 3.1], "lookAt": [0.0, 1.2, -0.3], "lens": 36},
        "actors": [{"id": "sam", "pos": [-0.55, 0, -0.2], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "o", "extras": ["stress-lines"]}]}]
    }),
    (5.2, 7.8, "Even though one weighs a hundred times more.", None, {
        "id": "s03_rule_a", "set": "apple-orchard", "setOpts": {"showRope": True},
        "lighting": "exterior-sunny", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.1, 1.48, 3.5], "to": [-0.1, 1.42, 2.95], "lookAt": [0.0, 1.3, -0.3], "lens": 36},
        "actors": [{"id": "prof", "pos": [-0.45, 0, -0.2], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "smug", "brows": "one-up", "mouth": "smirk", "extras": []}]}]
    }),
    (7.8, 10.4, "For centuries, people thought gravity was a giant rope.", None, {
        "id": "s04_rule_b", "set": "apple-orchard", "setOpts": {"showRope": True},
        "lighting": "exterior-sunny", "transitionIn": "cut",
        "camera": {"move": "craneUp", "from": [-0.2, 1.15, 3.4], "to": [0.15, 1.75, 3.2], "lookAt": [0.1, 1.3, -0.3], "lens": 34},
        "actors": [{"id": "prof", "pos": [-0.55, 0, -0.2], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "dot", "brows": "raised", "mouth": "talk-a", "extras": []}]}]
    }),
    (10.4, 13.0, "Sam laughs: No way, heavy stuff always falls faster.", None, {
        "id": "s05_skeptic_a", "set": "drop-tower", "setOpts": {"dropPhase": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.4, 1.45, 3.85], "to": [-0.05, 1.45, 3.50], "lookAt": [-0.2, 1.35, -0.4], "lens": 34},
        "actors": [
            {"id": "sam", "pos": [-0.85, 0, -0.1], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "smug", "brows": "raised", "mouth": "grin-teeth", "extras": []}]},
            {"id": "prof", "pos": [-0.15, 0, -0.4], "poses": [{"at": 0, "pose": "arms-crossed"}], "faces": [{"at": 0, "eyes": "side", "brows": "one-up", "mouth": "line", "extras": []}]}
        ]
    }),
    (13.0, 15.6, "A bowling ball should crush a feather every time.", None, {
        "id": "s06_skeptic_b", "set": "drop-tower", "setOpts": {"dropPhase": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.1, 1.85, 3.5], "to": [0.3, 2.05, 2.8], "lookAt": [0.45, 2.2, -0.55], "lens": 38},
        "actors": [{"id": "sam", "pos": [-0.85, 0, -0.1], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "open-shout", "extras": []}]}]
    }),
    (15.6, 18.0, "So they pump every bit of air out of the chamber.", None, {
        "id": "s07_action_a", "set": "drop-tower", "setOpts": {"dropPhase": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [-0.6, 1.4, 3.1], "to": [-0.1, 1.5, 3.9], "lookAt": [0.1, 1.45, -0.5], "lens": 34},
        "actors": [{"id": "prof", "pos": [-0.85, 0, -0.2], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "dot", "brows": "angry", "mouth": "talk-e", "extras": []}]}]
    }),
    (18.0, 20.5, "Then they flip the switch and let go.", None, {
        "id": "s08_action_b", "set": "drop-tower", "setOpts": {"dropPhase": True, "dropAt": 18.3},
        "lighting": "fluorescent-institutional", "transitionIn": "flashCut", "flashColor": "#ffffff",
        "camera": {"move": "craneUp", "from": [0.25, 2.2, 3.4], "to": [0.35, 1.2, 3.2], "lookAt": [0.45, 1.5, -0.55], "lens": 36},
        "actors": [{"id": "sam", "pos": [-0.82, 0, -0.15], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "o", "extras": ["sweat-drop"]}]}]
    }),
    (20.5, 23.2, "Both drop side by side, dead even.", None, {
        "id": "s09_conseq_a", "set": "drop-tower", "setOpts": {"dropPhase": True, "dropAt": 18.3},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.35, 1.15, 3.2], "to": [0.42, 0.95, 2.55], "lookAt": [0.45, 0.9, -0.55], "lens": 40},
        "actors": [{"id": "sam", "pos": [-0.82, 0, -0.15], "poses": [{"at": 0, "pose": "jump-back"}], "faces": [{"at": 0, "eyes": "wide", "brows": "worried", "mouth": "open-shout", "extras": ["sweat-drop", "stress-lines"]}]}]
    }),
    (23.2, 26.0, "And smash the floor on the exact same millisecond!", "MILLISECOND!", {
        "id": "s10_conseq_b", "set": "drop-tower", "setOpts": {"dropPhase": True, "dropAt": 18.3},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "snapZoom", "from": [-0.3, 1.4, 3.6], "to": [-0.2, 1.38, 2.8], "lookAt": [-0.2, 1.25, -0.3], "lens": 38, "shake": 0.02},
        "actors": [
            {"id": "sam", "pos": [-0.75, 0, -0.15], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "o", "extras": ["stress-lines"]}]},
            {"id": "prof", "pos": [0.15, 0, -0.25], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "grin-teeth", "extras": []}]}
        ]
    }),
    (26.0, 28.5, "Wait, how can gravity ignore weight?", None, {
        "id": "s11_pivot_a", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "revealPullback", "from": [0.0, 2.6, 3.2], "to": [0.0, 3.1, 4.6], "lookAt": [0.0, 1.1, 0.0], "lens": 34},
        "actors": []
    }),
    (28.5, 31.2, "You see, Einstein proved gravity isn't even a force.", "FORCE.", {
        "id": "s12_pivot_b", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-1.2, 3.0, 4.5], "to": [1.0, 2.8, 4.4], "lookAt": [0.0, 1.1, 0.0], "lens": 34},
        "actors": []
    }),
    (31.2, 34.0, "Imagine space like a giant stretched trampoline.", None, {
        "id": "s13_mech1_a", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [1.0, 2.9, 4.4], "to": [0.4, 2.3, 3.3], "lookAt": [0.0, 1.0, 0.0], "lens": 36},
        "actors": []
    }),
    (34.0, 36.6, "Drop a heavy sun in the middle, and space bends.", None, {
        "id": "s14_mech1_b", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [0.4, 2.2, 3.3], "to": [-0.8, 2.0, 3.4], "lookAt": [0.0, 0.9, 0.0], "lens": 38},
        "actors": []
    }),
    (36.6, 39.2, "Planets aren't pulled. They just roll around the curve.", None, {
        "id": "s15_mech1_c", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [-0.8, 2.0, 3.4], "to": [0.0, 2.8, 4.9], "lookAt": [0.0, 1.1, 0.0], "lens": 32},
        "actors": []
    }),
    (39.2, 41.8, "Even astronauts still feel ninety percent of Earth's gravity.", None, {
        "id": "s16_mech2_a", "set": "orbit-space", "setOpts": {},
        "lighting": "ocean-exterior", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.2, 1.5, 5.2], "to": [0.0, 1.4, 4.2], "lookAt": [0.0, 0.8, -1.2], "lens": 34},
        "actors": []
    }),
    (41.8, 44.2, "Wait, then why are they floating up there?", None, {
        "id": "s17_mech2_b", "set": "orbit-space", "setOpts": {},
        "lighting": "ocean-exterior", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.8, 1.6, 4.5], "to": [0.8, 1.5, 4.5], "lookAt": [0.0, 0.9, -1.2], "lens": 36},
        "actors": [{"id": "sam", "pos": [-0.8, 0.5, 0.8], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "worried", "mouth": "o", "extras": []}]}]
    }),
    (44.2, 46.8, "Because they fall sideways so fast, they keep missing Earth.", None, {
        "id": "s18_mech2_c", "set": "orbit-space", "setOpts": {},
        "lighting": "ocean-exterior", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.6, 1.4, 4.2], "to": [0.0, 1.8, 5.6], "lookAt": [0.0, 0.8, -1.2], "lens": 32},
        "actors": []
    }),
    (46.8, 49.2, "And the deeper the curve gets, the slower time ticks.", None, {
        "id": "s19_mech3_a", "set": "blackhole-edge", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "flashCut", "flashColor": "#ffb703",
        "camera": {"move": "pushIn", "from": [0.0, 1.8, 4.8], "to": [0.2, 1.9, 3.8], "lookAt": [0.1, 1.7, -1.0], "lens": 34},
        "actors": []
    }),
    (49.2, 51.5, "Near a black hole, one hour for you...", None, {
        "id": "s20_mech3_b", "set": "blackhole-edge", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [0.3, 2.0, 3.8], "to": [0.8, 2.3, 3.2], "lookAt": [0.4, 2.1, -0.5], "lens": 38},
        "actors": []
    }),
    (51.5, 53.8, "...could be seven whole years back home.", None, {
        "id": "s21_mech3_c", "set": "blackhole-edge", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.5, 2.1, 3.4], "to": [-0.2, 1.8, 4.9], "lookAt": [0.0, 1.7, -1.0], "lens": 32},
        "actors": [{"id": "sam", "pos": [-0.85, 0.1, 0.6], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "open-shout", "extras": ["stress-lines"]}]}]
    }),
    (53.8, 56.2, "So next time you drop your phone, don't blame a pull.", None, {
        "id": "s22_button_a", "set": "apple-orchard", "setOpts": {"dropApple": True, "dropAt": 54.4},
        "lighting": "golden-sunrise", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [-0.2, 1.45, 3.6], "to": [0.1, 1.42, 3.0], "lookAt": [0.0, 1.28, -0.3], "lens": 36},
        "actors": [
            {"id": "sam", "pos": [-0.65, 0, -0.15], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "grin-teeth", "extras": ["blush"]}]},
            {"id": "prof", "pos": [0.55, 0, -0.35], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "smirk", "extras": []}]}
        ]
    }),
    (56.2, 58.2, "You're just watching it slide down a dent...", None, {
        "id": "s23_button_b", "set": "trampoline-spacetime", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.2, 2.2, 3.6], "to": [-0.3, 2.8, 4.9], "lookAt": [0.0, 1.1, 0.0], "lens": 32},
        "actors": []
    }),
    (58.2, 60.0, "...in space itself.", "SPACE", {
        "id": "s24_button_wide", "set": "orbit-space", "setOpts": {},
        "lighting": "ocean-exterior", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.2, 1.6, 4.6], "to": [-0.3, 2.1, 6.4], "lookAt": [0.0, 0.8, -1.2], "lens": 30},
        "actors": []
    }),
]

# 1. Synthesize VO clips via Windows SAPI
ps_lines = [
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    "$s.Rate = 2",
    "$s.Volume = 100",
    "$voices = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' }",
    "if ($voices.Count -gt 0) { $s.SelectVoice($voices[0].VoiceInfo.Name) }",
]
clip_paths = []
for idx, (t0, t1, text, emph, shot) in enumerate(BEATS):
    out_wav = os.path.join(AUDIO_DIR, f"grav_vo_{idx:02d}.wav")
    clip_paths.append((t0, t1, text, emph, out_wav))
    safe = text.replace("'", "''")
    ps_lines.append(f"$s.SetOutputToWaveFile('{out_wav}')")
    ps_lines.append(f"$s.Speak('{safe}')")
ps_lines.append("$s.Dispose()")
subprocess.run(["powershell", "-NoProfile", "-Command", "\n".join(ps_lines)], check=True)

def load_wav_mono(path):
    with wave.open(path, "rb") as wf:
        ch, sw, fr = wf.getnchannels(), wf.getsampwidth(), wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    fmt = f"<{len(raw)//sw}{'h' if sw == 2 else 'b'}"
    samples = struct.unpack(fmt, raw)
    scale = 32768.0 if sw == 2 else 128.0
    mono = [samples[i] / scale for i in range(0, len(samples), ch)]
    if fr != SR:
        out_len = int(len(mono) * SR / fr)
        mono = [mono[min(int(i * fr / SR), len(mono) - 1)] for i in range(out_len)]
    return mono

buf_l = [0.0] * N
buf_r = [0.0] * N
vo_env = [0.0] * N
words_json = []
shots_json = []

for idx, (t0, t1, text, emph, path) in enumerate(clip_paths):
    samples = load_wav_mono(path)
    actual_dur = min(t1 - t0 - 0.05, len(samples) / SR)
    start = int(t0 * SR)
    for i, s in enumerate(samples):
        if i >= int((t1 - t0) * SR):
            break
        idx_s = start + i
        if 0 <= idx_s < N:
            v = s * 0.85
            buf_l[idx_s] += v; buf_r[idx_s] += v
            vo_env[idx_s] = max(vo_env[idx_s], abs(v))

    # Build evenly-weighted word timings inside [t0, t0 + actual_dur]
    toks = text.split()
    weights = [max(2, len(w)) for w in toks]
    tot_w = sum(weights)
    cur = t0
    for w, wt in zip(toks, weights):
        wdur = actual_dur * (wt / tot_w)
        entry = {"w": w, "t0": round(cur, 3), "t1": round(cur + wdur, 3)}
        if emph and emph.lower().strip(".!") == w.lower().strip(".!"):
            entry["emphasis"] = True
        words_json.append(entry)
        cur += wdur

    shot = dict(BEATS[idx][4])
    shot["t0"] = t0
    shot["t1"] = t1
    shots_json.append(shot)

# 2. Procedural SFX + Curious Underscore
def add_tone(t0, dur, f0, f1, amp):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx < 0 or idx >= N: continue
        p = i / max(1, cnt)
        env = math.sin(math.pi * p) * math.exp(-2.2 * p)
        phase += 2 * math.pi * (f0 + (f1 - f0) * p) / SR
        v = math.sin(phase) * env * amp
        buf_l[idx] += v; buf_r[idx] += v

# Subtle cut whooshes on major scene shifts
for wt in [5.18, 10.38, 18.0, 25.98, 39.18, 46.78, 53.78, 58.18]:
    add_tone(wt, 0.22, 180, 620, 0.13)
# Apple/ball drop thuds
add_tone(1.25, 0.18, 150, 50, 0.25)
add_tone(20.0, 0.22, 140, 44, 0.30)
# Cosmic shimmer on Einstein reveal + Black Hole rumble
add_tone(26.1, 1.6, 520, 1040, 0.10)
add_tone(46.9, 3.2, 72, 42, 0.22)
# Slow clock ticks in black hole section
for ct in [47.5, 48.9, 50.3, 51.7, 53.1]:
    add_tone(ct, 0.05, 1600, 1200, 0.12)

# Curious pizzicato underscore across all 60 seconds
notes = [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 392.00]
beat_dur = 0.375
t = 0.0
ni = 0
while t < DURATION - 0.1:
    f = notes[ni % len(notes)]
    s0 = int(t * SR)
    cnt = int(0.26 * SR)
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        duck = 0.42 if vo_env[idx] > 0.04 else 1.0
        val = (math.sin(2 * math.pi * f * p) + 0.2 * math.sin(4 * math.pi * f * p)) * math.exp(-11.0 * p) * 0.07 * duck
        buf_l[idx] += val; buf_r[idx] += val
    t += beat_dur
    ni += 1

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

wav_path = os.path.join(AUDIO_DIR, "gravity_mix.wav")
with wave.open(wav_path, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        l = max(-32767, min(32767, int(buf_l[i] * gain * 32767)))
        r = max(-32767, min(32767, int(buf_r[i] * gain * 32767)))
        frames += struct.pack("<hh", l, r)
    wf.writeframes(frames)

film = {
    "slug": "gravity-1min",
    "title": "Gravity Explained in 1 Minute",
    "fps": 30,
    "width": 1080,
    "height": 1920,
    "duration": DURATION,
    "vo": "audio/gravity_mix.wav",
    "cast": {
        "sam": {"body": "bean", "bodyH": 0.98, "color": "#2fb5a6", "hair": "tuft-brown", "nametag": "SAM"},
        "prof": {"body": "capsule-tall", "bodyH": 1.15, "color": "#d9342b", "hair": "side-part-black", "nametag": "PROF"},
    },
    "words": words_json,
    "shots": shots_json,
}
film_path = os.path.join(FILM_DIR, "film.json")
with open(film_path, "w", encoding="utf-8") as fp:
    json.dump(film, fp, indent=2)

print(f"Built {film_path} ({len(words_json)} words, {len(shots_json)} shots) & {wav_path} ({DURATION}s)")

"""
Builds BOTH:
  1) films/fire-arabic-1min/film.json (60.0s, 1800 frames @ 30 fps, 24 shots, perfect Arabic RTL captions)
  2) audio/fire_ar_mix.wav (60.0s stereo WAV: Microsoft Neural Arabic VO ar-SA-HamedNeural + SFX + underscore)
"""
import os, json, math, wave, struct, asyncio, subprocess
import edge_tts

ROOT = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
FILM_DIR = os.path.join(ROOT, "films", "fire-arabic-1min")
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(FILM_DIR, exist_ok=True)
os.makedirs(AUDIO_DIR, exist_ok=True)

FFMPEG = os.path.join(ROOT, "node_modules", "ffmpeg-static", "ffmpeg.exe")
SR = 44100
DURATION = 60.0
N = int(SR * DURATION)

# 24 rapid shots (~2.5s each = 60.0s) in crystal-clear, natural Modern Standard Arabic (الفصحى)
BEATS = [
    (0.0, 2.6, "هل تعلم أن النار ليست مادةً صلبةً ولا غازاً؟", "ليست", {
        "id": "s01_hook_a", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.0, 1.42, 3.65], "to": [0.10, 1.38, 3.00], "lookAt": [0.10, 1.25, -0.35], "lens": 34},
        "actors": [{"id": "rami", "pos": [-0.65, 0, -0.2], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "o", "extras": []}]}]
    }),
    (2.6, 5.2, "لا يمكنك الإمساك بها، ولا حتى وزنها على ميزان.", None, {
        "id": "s02_hook_b", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.35, 1.38, 3.35], "to": [0.35, 1.42, 3.10], "lookAt": [0.05, 1.20, -0.35], "lens": 36},
        "actors": [{"id": "rami", "pos": [-0.65, 0, -0.2], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "side", "brows": "worried", "mouth": "line", "extras": ["sweat-drop"]}]}]
    }),
    (5.2, 7.8, "ومع ذلك، لها ظلٌ غريبٌ وتأكل كل شيءٍ أمامها.", None, {
        "id": "s03_rule_a", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.20, 1.35, 3.15], "to": [0.30, 1.25, 2.55], "lookAt": [0.35, 1.05, -0.35], "lens": 38},
        "actors": [{"id": "rami", "pos": [-0.72, 0, -0.2], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "open-shout", "extras": ["stress-lines"]}]}]
    }),
    (7.8, 10.4, "رامي يضحك ويقول: النار مجرد دخانٍ ساخنٍ ومضيء!", None, {
        "id": "s04_skeptic_a", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.45, 1.45, 3.80], "to": [-0.10, 1.45, 3.45], "lookAt": [-0.20, 1.28, -0.25], "lens": 34},
        "actors": [
            {"id": "rami", "pos": [-0.85, 0, -0.15], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "smug", "brows": "raised", "mouth": "grin-teeth", "extras": []}]},
            {"id": "dr", "pos": [0.75, 0, -0.35], "poses": [{"at": 0, "pose": "arms-crossed"}], "faces": [{"at": 0, "eyes": "side", "brows": "one-up", "mouth": "line", "extras": []}]}
        ]
    }),
    (10.4, 13.0, "لكن الدكتور كريم يهز رأسه: خطأٌ تماماً يا رامي!", None, {
        "id": "s05_skeptic_b", "set": "lab-candle", "setOpts": {"coverJar": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [-0.30, 1.45, 3.65], "to": [-0.15, 1.45, 3.10], "lookAt": [-0.10, 1.35, -0.45], "lens": 36},
        "actors": [
            {"id": "dr", "pos": [-0.75, 0, -0.25], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "dot", "brows": "angry", "mouth": "talk-a", "extras": []}]}
        ]
    }),
    (13.0, 15.6, "النار ليست شيئاً تلمسه، بل هي حدثٌ كيميائيٌ سريع.", "حدثٌ", {
        "id": "s06_pivot_a", "set": "lab-candle", "setOpts": {"coverJar": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.25, 1.48, 3.45], "to": [0.25, 1.50, 3.10], "lookAt": [0.20, 1.45, -0.55], "lens": 36},
        "actors": [
            {"id": "dr", "pos": [-0.80, 0, -0.25], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "smirk", "extras": []}]}
        ]
    }),
    (15.6, 18.2, "لتشتعل النار، تحتاج ثلاثة أشياء: حرارة، ووقود، وأكسجين.", None, {
        "id": "s07_tri_a", "set": "lab-candle", "setOpts": {"coverJar": False},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "craneUp", "from": [0.10, 1.35, 3.55], "to": [0.25, 2.05, 3.30], "lookAt": [0.30, 2.05, -0.85], "lens": 34},
        "actors": []
    }),
    (18.2, 20.8, "جرّب أن تضع كوباً زجاجياً فوق شمعةٍ مشتعلة.", None, {
        "id": "s08_jar_a", "set": "lab-candle", "setOpts": {"coverJar": True, "coverAt": 18.4},
        "lighting": "fluorescent-institutional", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.10, 1.55, 3.35], "to": [0.25, 1.50, 2.65], "lookAt": [0.35, 1.45, -0.55], "lens": 38},
        "actors": [{"id": "rami", "pos": [-0.82, 0, -0.20], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "dot", "brows": "raised", "mouth": "o", "extras": []}]}]
    }),
    (20.8, 23.4, "في ثوانٍ قليلة، يختفي الأكسجين، فتموت النار فوراً!", "فوراً!", {
        "id": "s09_jar_b", "set": "lab-candle", "setOpts": {"coverJar": True, "coverAt": 18.4},
        "lighting": "fluorescent-institutional", "transitionIn": "flashCut", "flashColor": "#ffffff",
        "camera": {"move": "snapZoom", "from": [0.20, 1.50, 2.85], "to": [0.30, 1.45, 2.25], "lookAt": [0.35, 1.40, -0.55], "lens": 42, "shake": 0.015},
        "actors": [{"id": "rami", "pos": [-0.82, 0, -0.20], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "worried", "mouth": "open-shout", "extras": ["sweat-drop"]}]}]
    }),
    (23.4, 26.0, "لكن ماذا يحدث بالضبط داخل الشعلة المضيئة؟", None, {
        "id": "s10_mol_intro", "set": "molecule-macro", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "revealPullback", "from": [0.0, 1.5, 3.0], "to": [0.0, 1.6, 4.3], "lookAt": [0.0, 1.5, 0.0], "lens": 34},
        "actors": []
    }),
    (26.0, 28.6, "الحرارة تُحطم جزيئات الوقود وتُحولها إلى غازاتٍ متطايرة.", None, {
        "id": "s11_mol_a", "set": "molecule-macro", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.8, 1.5, 4.1], "to": [0.7, 1.6, 3.9], "lookAt": [0.0, 1.4, 0.0], "lens": 36},
        "actors": []
    }),
    (28.6, 31.2, "فتصطدم ذرات الأكسجين بها بسرعةٍ جنونية.", None, {
        "id": "s12_mol_b", "set": "molecule-macro", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.6, 1.6, 3.8], "to": [0.1, 1.45, 2.9], "lookAt": [0.0, 1.4, 0.1], "lens": 38},
        "actors": []
    }),
    (31.2, 33.8, "هذا التصادم يُطلق كميةً هائلةً من الحرارة والضوء.", "والضوء.", {
        "id": "s13_mol_c", "set": "molecule-macro", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "flashCut", "flashColor": "#ffd166",
        "camera": {"move": "pullOut", "from": [0.1, 1.45, 2.9], "to": [-0.2, 1.65, 4.4], "lookAt": [0.0, 1.5, 0.0], "lens": 34},
        "actors": []
    }),
    (33.8, 36.4, "وهذا الضوء المتوهج هو ما تراه عينك وتُسميه ناراً!", None, {
        "id": "s14_zones_a", "set": "flame-zones", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.0, 1.55, 4.4], "to": [0.0, 1.50, 3.6], "lookAt": [0.0, 1.45, -0.2], "lens": 34},
        "actors": []
    }),
    (36.4, 39.0, "لاحظ الألوان: القاعدة الزرقاء هي الأسخن على الإطلاق.", "الزرقاء", {
        "id": "s15_zones_b", "set": "flame-zones", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.5, 1.05, 3.5], "to": [0.2, 1.00, 3.1], "lookAt": [-0.2, 0.90, 0.0], "lens": 38},
        "actors": []
    }),
    (39.0, 41.6, "لأن الاحتراق هناك كاملٌ وتصل حرارتها لألفٍ وأربعمائة درجة!", None, {
        "id": "s16_zones_c", "set": "flame-zones", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "craneUp", "from": [0.1, 1.0, 3.3], "to": [0.2, 2.15, 3.4], "lookAt": [0.1, 1.85, 0.0], "lens": 36},
        "actors": []
    }),
    (41.6, 44.2, "أما الجزء الأصفر، فهو ملايين ذرات الكربون المتوهجة.", None, {
        "id": "s17_zones_d", "set": "flame-zones", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.2, 2.1, 3.4], "to": [0.0, 1.7, 4.6], "lookAt": [0.0, 1.5, -0.2], "lens": 32},
        "actors": []
    }),
    (44.2, 46.8, "ولماذا تتجه النار دائماً للأعلى مثل الدمعة؟", None, {
        "id": "s18_grav_q", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [-0.2, 1.35, 3.5], "to": [0.1, 1.40, 2.9], "lookAt": [0.15, 1.25, -0.3], "lens": 36},
        "actors": [{"id": "rami", "pos": [-0.65, 0, -0.2], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "o", "extras": []}]}]
    }),
    (46.8, 49.4, "بسبب الجاذبية! الهواء الساخن أخف فيرتفع للأعلى.", None, {
        "id": "s19_space_a", "set": "space-flame", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.0, 1.65, 4.3], "to": [0.0, 1.60, 3.4], "lookAt": [0.0, 1.55, -0.5], "lens": 34},
        "actors": []
    }),
    (49.4, 52.0, "لكن في الفضاء، حيث تنعدم الجاذبية، يحدث العجب!", "العجب!", {
        "id": "s20_space_b", "set": "space-flame", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "flashCut", "flashColor": "#38bdf8",
        "camera": {"move": "arcRight", "from": [-0.7, 1.6, 3.5], "to": [0.7, 1.6, 3.5], "lookAt": [0.0, 1.55, -0.5], "lens": 36},
        "actors": [{"id": "rami", "pos": [-0.85, 0.25, 0.5], "poses": [{"at": 0, "pose": "shock"}], "faces": [{"at": 0, "eyes": "wide", "brows": "raised", "mouth": "open-shout", "extras": ["stress-lines"]}]}]
    }),
    (52.0, 54.6, "تتحول الشعلة إلى كرةٍ زرقاءَ مثاليةٍ تطفو في الهواء!", "كرةٍ", {
        "id": "s21_space_c", "set": "space-flame", "setOpts": {},
        "lighting": "control-room-blue", "transitionIn": "cut",
        "camera": {"move": "pushIn", "from": [0.4, 1.6, 3.3], "to": [0.0, 1.58, 2.55], "lookAt": [0.0, 1.55, -0.5], "lens": 40},
        "actors": []
    }),
    (54.6, 57.2, "إذاً في المرة القادمة التي ترى فيها لهباً يرقص أمامك...", None, {
        "id": "s22_btn_a", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "arcRight", "from": [-0.3, 1.45, 3.7], "to": [0.2, 1.45, 3.3], "lookAt": [0.0, 1.25, -0.3], "lens": 34},
        "actors": [
            {"id": "rami", "pos": [-0.72, 0, -0.15], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "grin-teeth", "extras": ["blush"]}]},
            {"id": "dr", "pos": [0.85, 0, -0.30], "poses": [{"at": 0, "pose": "point"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "smirk", "extras": []}]}
        ]
    }),
    (57.2, 60.0, "...تذكر أنك تشاهد طاقةً نقيةً تتحرر أمام عينيك!", "طاقةً", {
        "id": "s23_btn_wide", "set": "campfire-night", "setOpts": {},
        "lighting": "night-cell-moon", "transitionIn": "cut",
        "camera": {"move": "pullOut", "from": [0.1, 1.45, 3.3], "to": [-0.2, 1.95, 5.2], "lookAt": [0.15, 1.20, -0.35], "lens": 30},
        "actors": [
            {"id": "rami", "pos": [-0.72, 0, -0.15], "poses": [{"at": 0, "pose": "hand-on-hip"}], "faces": [{"at": 0, "eyes": "happy", "brows": "raised", "mouth": "grin-teeth", "extras": ["blush"]}]}
        ]
    }),
]

async def gen_all_arabic_vo():
    voice = "ar-SA-HamedNeural"
    paths = []
    for idx, (t0, t1, text, emph, shot) in enumerate(BEATS):
        mp3_p = os.path.join(AUDIO_DIR, f"fire_ar_{idx:02d}.mp3")
        wav_p = os.path.join(AUDIO_DIR, f"fire_ar_{idx:02d}.wav")
        comm = edge_tts.Communicate(text, voice, rate="+12%")
        await comm.save(mp3_p)
        subprocess.run([FFMPEG, "-y", "-loglevel", "error", "-i", mp3_p, "-ac", "1", "-ar", str(SR), wav_p], check=True)
        paths.append((t0, t1, text, emph, wav_p))
    return paths

clip_paths = asyncio.run(gen_all_arabic_vo())

def load_wav_mono(path):
    with wave.open(path, "rb") as wf:
        raw = wf.readframes(wf.getnframes())
    samples = struct.unpack(f"<{len(raw)//2}h", raw)
    return [s / 32768.0 for s in samples]

buf_l = [0.0] * N
buf_r = [0.0] * N
vo_env = [0.0] * N
words_json = []
shots_json = []

for idx, (t0, t1, text, emph, path) in enumerate(clip_paths):
    samples = load_wav_mono(path)
    slot_len = t1 - t0
    actual_dur = min(slot_len - 0.04, len(samples) / SR)
    start = int(t0 * SR)
    max_samp = int(slot_len * SR)
    for i, s in enumerate(samples[:max_samp]):
        idx_s = start + i
        if 0 <= idx_s < N:
            v = s * 0.88
            buf_l[idx_s] += v; buf_r[idx_s] += v
            vo_env[idx_s] = max(vo_env[idx_s], abs(v))

    toks = text.split()
    weights = [max(2, len(w)) for w in toks]
    tot_w = sum(weights)
    cur = t0
    for w, wt in zip(toks, weights):
        wdur = actual_dur * (wt / tot_w)
        entry = {"w": w, "t0": round(cur, 3), "t1": round(cur + wdur, 3)}
        if emph and emph == w:
            entry["emphasis"] = True
        words_json.append(entry)
        cur += wdur

    shot = dict(BEATS[idx][4])
    shot["t0"] = t0
    shot["t1"] = t1
    shots_json.append(shot)

# Procedural Fire Crackle + Whooshes + Sparkles + Curious Underscore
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

for wt in [5.18, 10.38, 18.18, 23.38, 33.78, 44.18, 49.38, 54.58]:
    add_tone(wt, 0.22, 180, 620, 0.13)
# Glass jar cover thud + flame out whoosh
add_tone(19.5, 0.20, 140, 50, 0.24)
# Molecular energy burst shimmer
add_tone(31.2, 1.2, 620, 1280, 0.12)
# Zero-gravity space blue sphere shimmer
add_tone(49.4, 1.8, 440, 980, 0.11)

# Subtle warm campfire crackle in campfire scenes
seed = 1337
for sec in [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 44, 45, 55, 56, 57, 58, 59]:
    for sub in [0.12, 0.45, 0.78]:
        s0 = int((sec + sub) * SR)
        for i in range(int(0.015 * SR)):
            idx = s0 + i
            if idx < N:
                seed = (seed * 1664525 + 1013904223) & 0xffffffff
                n = ((seed / 4294967296.0) * 2 - 1) * 0.06 * math.exp(-i / 180.0)
                buf_l[idx] += n; buf_r[idx] += n

# Curious pizzicato underscore across all 60 seconds
notes = [293.66, 349.23, 440.00, 349.23, 261.63, 329.63, 392.00, 329.63]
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
        duck = 0.38 if vo_env[idx] > 0.04 else 1.0
        val = (math.sin(2 * math.pi * f * p) + 0.2 * math.sin(4 * math.pi * f * p)) * math.exp(-11.0 * p) * 0.068 * duck
        buf_l[idx] += val; buf_r[idx] += val
    t += beat_dur
    ni += 1

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

wav_path = os.path.join(AUDIO_DIR, "fire_ar_mix.wav")
with wave.open(wav_path, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        l = max(-32767, min(32767, int(buf_l[i] * gain * 32767)))
        r = max(-32767, min(32767, int(buf_r[i] * gain * 32767)))
        frames += struct.pack("<hh", l, r)
    wf.writeframes(frames)

film = {
    "slug": "fire-arabic-1min",
    "title": "ما هي النار في دقيقة؟",
    "fps": 30,
    "width": 1080,
    "height": 1920,
    "duration": DURATION,
    "vo": "audio/fire_ar_mix.wav",
    "cast": {
        "rami": {"body": "bean", "bodyH": 0.98, "color": "#2fb5a6", "hair": "tuft-brown", "nametag": "رامي"},
        "dr": {"body": "capsule-tall", "bodyH": 1.15, "color": "#d9342b", "hair": "side-part-black", "nametag": "كريم"},
    },
    "words": words_json,
    "shots": shots_json,
}
film_path = os.path.join(FILM_DIR, "film.json")
with open(film_path, "w", encoding="utf-8") as fp:
    json.dump(film, fp, indent=2, ensure_ascii=False)

print(f"Built {film_path} ({len(words_json)} Arabic words, {len(shots_json)} shots) & {wav_path} ({DURATION}s)")

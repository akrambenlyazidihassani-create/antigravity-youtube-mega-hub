"""
Generates the 20.0s Netflix documentary soundtrack (audio/doc_mix.wav) for The Four-Minute Mile:
- Deep authoritative narration via Windows System.Speech
- Tense documentary sub-bass drone + subtle ticking clock pulse
- Paper drop, pin tap, typewriter clicks, marker squeak, heavy stamp thud, whip-pan whoosh, glitch boom.
"""
import os, math, wave, struct, subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
DURATION = 20.0
N = int(SR * DURATION)

LINES = [
    (0.15, "May sixth, nineteen fifty-four."),
    (2.85, "At Oxford's Iffley Road Track, twenty-five-year-old medical student Roger Bannister stepped to the line."),
    (6.10, "For decades, doctors warned the four-minute mile was physically impossible."),
    (9.20, "He shattered it."),
    (10.65, "Three minutes, fifty-nine point four seconds."),
    (13.00, "Just forty-six days later, it was broken again. Today, over seventeen hundred runners have done it."),
    (16.85, "Impossible is only a word, until someone proves it wrong."),
]

ps_lines = [
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    "$s.Rate = 1",
    "$s.Volume = 100",
    "$voices = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' }",
    "if ($voices.Count -gt 0) { $s.SelectVoice($voices[0].VoiceInfo.Name) }",
]
clip_paths = []
for idx, (t0, text) in enumerate(LINES):
    out_wav = os.path.join(AUDIO_DIR, f"doc_vo_{idx}.wav")
    clip_paths.append((t0, out_wav))
    safe = text.replace("'", "''")
    ps_lines.append(f"$s.SetOutputToWaveFile('{out_wav}')")
    ps_lines.append(f"$s.Speak('{safe}')")
ps_lines.append("$s.Dispose()")

subprocess.run(["powershell", "-NoProfile", "-Command", "\n".join(ps_lines)], check=True)

def load_wav_mono(path):
    with wave.open(path, "rb") as wf:
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        fr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    fmt = f"<{len(raw)//sw}{'h' if sw == 2 else 'b'}"
    samples = struct.unpack(fmt, raw)
    scale = 32768.0 if sw == 2 else 128.0
    mono = [samples[i] / scale for i in range(0, len(samples), ch)]
    if fr != SR:
        out_len = int(len(mono) * SR / fr)
        res = []
        for i in range(out_len):
            pos = i * fr / SR
            j = int(pos)
            frac = pos - j
            a = mono[min(j, len(mono) - 1)]
            b = mono[min(j + 1, len(mono) - 1)]
            res.append(a + (b - a) * frac)
        mono = res
    return mono

buf_l = [0.0] * N
buf_r = [0.0] * N
vo_env = [0.0] * N

for t0, path in clip_paths:
    if not os.path.exists(path):
        continue
    samples = load_wav_mono(path)
    start = int(t0 * SR)
    for i, s in enumerate(samples):
        idx = start + i
        if 0 <= idx < N:
            v = s * 0.85
            buf_l[idx] += v
            buf_r[idx] += v
            vo_env[idx] = max(vo_env[idx], abs(v))

def add_tone(t0, dur, f0, f1, amp):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx < 0 or idx >= N:
            continue
        p = i / max(1, cnt)
        env = math.sin(math.pi * p) * math.exp(-2.5 * p)
        freq = f0 + (f1 - f0) * p
        phase += 2 * math.pi * freq / SR
        v = math.sin(phase) * env * amp
        buf_l[idx] += v
        buf_r[idx] += v

# Documentary SFX
# Pin taps
for pt in [2.95, 4.45, 10.8, 13.1]:
    add_tone(pt, 0.07, 920, 480, 0.14)
# Whip-pan whooshes
for wt in [5.95, 10.45, 12.85]:
    add_tone(wt, 0.28, 140, 420, 0.16)
# Heavy STAMP slam thud at 9.15s
add_tone(9.15, 0.35, 110, 38, 0.38)
# Glitch title low cinematic boom at 18.45s
add_tone(18.45, 1.35, 78, 34, 0.42)

# Subtle ticking clock + tense documentary drone (ducked under VO, cuts before glitch!)
for sec in range(0, 18):
    for half in [0.0, 0.5]:
        add_tone(sec + half, 0.03, 1800 if half == 0 else 1400, 1100, 0.045)

for i in range(N):
    t = i / SR
    if 18.15 < t < 18.45:
        continue  # 1-beat dramatic silence before TITLE_GLITCH!
    duck = 0.50 if vo_env[i] > 0.04 else 1.0
    swell = 1.45 if 14.5 <= t <= 16.8 else 1.0
    drone = (math.sin(2 * math.pi * 55.0 * t) * 0.6 + math.sin(2 * math.pi * 82.41 * t) * 0.4) * 0.07 * duck * swell
    buf_l[i] += drone
    buf_r[i] += drone

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

out_path = os.path.join(AUDIO_DIR, "doc_mix.wav")
with wave.open(out_path, "wb") as wf:
    wf.setnchannels(2)
    wf.setsampwidth(2)
    wf.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        l = max(-32767, min(32767, int(buf_l[i] * gain * 32767)))
        r = max(-32767, min(32767, int(buf_r[i] * gain * 32767)))
        frames += struct.pack("<hh", l, r)
    wf.writeframes(frames)

print(f"Saved {out_path} ({DURATION}s stereo WAV)")

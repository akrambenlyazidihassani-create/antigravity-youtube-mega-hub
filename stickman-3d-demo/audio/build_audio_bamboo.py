"""
Generates the 20.0s stereo soundtrack (audio/bamboo_mix.wav) for the bamboo-roots motivational short:
1) Crisp English narration via Windows System.Speech timed to film.json
2) Procedural SFX (water pour, laugh chime, rain ambience, earth crack + whoosh eruption,
   golden root shimmer, uplifting sunrise swell)
3) Uplifting warm marimba/piano-like arpeggio underscore ducked under VO.
"""
import os, math, wave, struct, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
DURATION = 20.0
N = int(SR * DURATION)

LINES = [
    (0.05, "He watered an empty patch of dirt for four years."),
    (2.68, "His neighbor laughed: You're just watering mud."),
    (5.25, "Year one: nothing. Year three: still nothing."),
    (7.82, "Then in year five, it shot up ninety feet!"),
    (10.52, "You see, it didn't grow overnight."),
    (13.02, "For four years, it built roots to hold the sky."),
    (15.68, "When your work feels invisible, don't quit."),
    (18.08, "You're just growing your roots."),
]

ps_lines = [
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    "$s.Rate = 2",
    "$s.Volume = 100",
    "$voices = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' }",
    "if ($voices.Count -gt 0) { $s.SelectVoice($voices[0].VoiceInfo.Name) }",
]
clip_paths = []
for idx, (t0, text) in enumerate(LINES):
    out_wav = os.path.join(AUDIO_DIR, f"bamboo_vo_{idx}.wav")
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

def add_tone(t0, dur, f0, f1, amp, wave_type="sine"):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx < 0 or idx >= N:
            continue
        p = i / max(1, cnt)
        env = math.sin(math.pi * p) * math.exp(-2.0 * p)
        freq = f0 + (f1 - f0) * p
        phase += 2 * math.pi * freq / SR
        val = math.sin(phase) if wave_type == "sine" else (math.sin(phase) + 0.3 * math.sin(phase * 2.0))
        v = val * env * amp
        buf_l[idx] += v
        buf_r[idx] += v

# Camera whooshes on cuts
for ct in [2.58, 5.18, 7.78, 10.48, 12.98, 15.58, 17.98]:
    add_tone(ct, 0.22, 180, 620, 0.13)

# Year 5 bamboo eruption thud + rising whoosh!
add_tone(7.82, 0.25, 140, 45, 0.28)
add_tone(7.90, 0.95, 220, 1180, 0.18, wave_type="rich")

# Glowing root shimmers (10.5 - 15.5s)
for st in [10.8, 11.6, 12.4, 13.4, 14.2, 15.0]:
    add_tone(st, 0.32, 880, 1320, 0.07)

# Uplifting sunrise chord swell on finale (15.6 - 19.9s)
for cf in [261.63, 329.63, 392.00, 523.25]:
    add_tone(15.65, 4.1, cf, cf, 0.065)

# Warm uplifting arpeggio underscore (C major -> G -> Am -> F), ducked under VO
prog = [
    [261.63, 329.63, 392.00, 523.25],
    [196.00, 246.94, 293.66, 392.00],
    [220.00, 261.63, 329.63, 440.00],
    [174.61, 220.00, 261.63, 349.23],
]
beat_dur = 0.375
t = 0.0
step = 0
while t < DURATION - 0.1:
    chord = prog[(step // 4) % len(prog)]
    f = chord[step % 4]
    s0 = int(t * SR)
    cnt = int(0.32 * SR)
    for i in range(cnt):
        idx = s0 + i
        if idx >= N:
            break
        p = i / SR
        env = math.exp(-9.0 * p)
        duck = 0.42 if vo_env[idx] > 0.04 else 1.0
        swell = 1.35 if t >= 15.6 else 1.0
        val = (math.sin(2 * math.pi * f * p) + 0.22 * math.sin(4 * math.pi * f * p)) * env * 0.075 * duck * swell
        buf_l[idx] += val
        buf_r[idx] += val
    t += beat_dur
    step += 1

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

out_path = os.path.join(AUDIO_DIR, "bamboo_mix.wav")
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

print(f"Saved {out_path} ({DURATION}s stereo WAV, {len(frames)} bytes)")

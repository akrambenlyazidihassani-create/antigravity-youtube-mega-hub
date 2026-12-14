"""
Generates the 15.0s stereo soundtrack (audio/mix.wav) for the submarine-door demo:
1) Synthesizes crisp English VO via Windows System.Speech (SAPI)
2) Synthesizes procedural SFX on every shot/action beat (whoosh, metallic strain,
   red alarm beep, deep ocean pressure rumble, rubber seal pop, sonar ping)
3) Synthesizes a light curious pizzicato/marimba underscore ducked under the VO
4) Mixes everything deterministically to 44.1 kHz 16-bit stereo WAV.
"""
import os, math, wave, struct, subprocess

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
DURATION = 15.0
N = int(SR * DURATION)

# 1. Generate VO clips per sentence using Windows System.Speech so timing matches film.json
LINES = [
    (0.05, "If you try to open a submarine hatch, it won't budge."),
    (2.65, "The rookie says, Pull harder."),
    (4.42, "Suddenly, the pressure gauge spikes red!"),
    (6.62, "You see, every hatch opens inward."),
    (8.85, "Outside, thirty tons of ocean crush the seal."),
    (11.45, "Deeper down, stronger lock."),
    (13.38, "The ocean holds it shut."),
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
    out_wav = os.path.join(AUDIO_DIR, f"vo_{idx}.wav")
    clip_paths.append((t0, out_wav))
    safe = text.replace("'", "''")
    ps_lines.append(f"$s.SetOutputToWaveFile('{out_wav}')")
    ps_lines.append(f"$s.Speak('{safe}')")
ps_lines.append("$s.Dispose()")

ps_script = "\n".join(ps_lines)
subprocess.run(["powershell", "-NoProfile", "-Command", ps_script], check=True)

def load_wav_mono(path):
    with wave.open(path, "rb") as wf:
        ch = wf.getnchannels()
        sw = wf.getsampwidth()
        fr = wf.getframerate()
        raw = wf.readframes(wf.getnframes())
    fmt = f"<{len(raw)//sw}{'h' if sw == 2 else 'b'}"
    samples = struct.unpack(fmt, raw)
    mono = []
    scale = 32768.0 if sw == 2 else 128.0
    for i in range(0, len(samples), ch):
        mono.append(samples[i] / scale)
    # Resample to SR if needed (linear)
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

# Mix VO clips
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

# Helper to add procedural SFX
def add_tone(t0, dur, f0, f1, amp, pan=0.0, wave_type="sine"):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx < 0 or idx >= N:
            continue
        p = i / max(1, cnt)
        env = math.sin(math.pi * p) * math.exp(-2.2 * p)
        freq = f0 + (f1 - f0) * p
        phase += 2 * math.pi * freq / SR
        if wave_type == "sine":
            val = math.sin(phase)
        elif wave_type == "square":
            val = 1.0 if math.sin(phase) >= 0 else -1.0
        else:
            val = math.sin(phase) + 0.35 * math.sin(phase * 2.0)
        v = val * env * amp
        buf_l[idx] += v * (1.0 - max(0.0, pan))
        buf_r[idx] += v * (1.0 + min(0.0, pan))

# 2. Procedural SFX on visual beats
# Camera whooshes on cuts
for cut_t in [2.58, 4.38, 6.58, 8.78, 11.38, 13.28]:
    add_tone(cut_t, 0.22, 180, 620, 0.14)

# Metallic wheel strain squeak (shot 2)
add_tone(3.0, 0.45, 420, 510, 0.10, wave_type="rich")
add_tone(3.6, 0.45, 460, 560, 0.10, wave_type="rich")

# Red alarm beeps (shot 3)
for bt in [4.45, 4.95, 5.45, 5.95]:
    add_tone(bt, 0.20, 980, 940, 0.18, wave_type="square")

# Deep ocean pressure thump & rumble (shot 4 & 5)
add_tone(6.65, 1.4, 95, 55, 0.22)
add_tone(8.90, 2.2, 85, 48, 0.26)
# Sparkle shimmer on compressed rubber seal (shot 5)
for st in [9.4, 9.9, 10.4, 10.9]:
    add_tone(st, 0.18, 1400, 2100, 0.08)

# Landing squash thud + pop (shot 6)
add_tone(11.75, 0.16, 160, 55, 0.24)
add_tone(12.10, 0.14, 520, 880, 0.12)

# Submarine sonar ping on final wide button (shot 7)
add_tone(13.55, 1.15, 1320, 1315, 0.18)

# 3. Curious pizzicato underscore (ducked under VO)
notes = [261.63, 329.63, 392.00, 329.63, 293.66, 349.23, 440.00, 392.00]
beat_dur = 0.375  # 160 BPM eighth-feel
t = 0.0
ni = 0
while t < DURATION - 0.1:
    f = notes[ni % len(notes)]
    s0 = int(t * SR)
    cnt = int(0.28 * SR)
    for i in range(cnt):
        idx = s0 + i
        if idx >= N:
            break
        p = i / SR
        env = math.exp(-11.0 * p)
        duck = 0.45 if vo_env[idx] > 0.04 else 1.0
        val = (math.sin(2 * math.pi * f * p) + 0.25 * math.sin(4 * math.pi * f * p)) * env * 0.075 * duck
        buf_l[idx] += val
        buf_r[idx] += val
    t += beat_dur
    ni += 1

# Soft clip / normalize
peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

out_path = os.path.join(AUDIO_DIR, "mix.wav")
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

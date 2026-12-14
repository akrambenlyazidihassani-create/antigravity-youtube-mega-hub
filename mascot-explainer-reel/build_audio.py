"""
Generates the 22.0s Mascot Explainer soundtrack (audio/mascot_mix.wav):
- Bright, fast conversational VO (~200 wpm via Windows System.Speech Rate=3)
- Light upbeat tech-pop marimba/synth bed ducked under VO
- Soft pops, clicks, whoosh, red freeze buzz, gold ding, and CTA send tap!
"""
import os, math, wave, struct, subprocess

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
DURATION = 22.0
N = int(SR * DURATION)

LINES = [
    (0.05, "Your brain holds only four things, yet you try to chase ten."),
    (3.15, "So why do you feel exhausted?"),
    (4.55, "One goal? Green light. Smooth."),
    (6.00, "Five goals plus phone? System freeze."),
    (7.45, "Every time you switch tasks, you pay a twenty-three minute tax."),
    (11.40, "Clear the noise. Pick one mission. Watch your output explode."),
    (15.35, "You don't lack discipline. Just too many tabs open."),
    (18.40, "One mission or five tabs? Tell me in the comments."),
]

ps_lines = [
    "Add-Type -AssemblyName System.Speech",
    "$s = New-Object System.Speech.Synthesis.SpeechSynthesizer",
    "$s.Rate = 3",
    "$s.Volume = 100",
    "$voices = $s.GetInstalledVoices() | Where-Object { $_.VoiceInfo.Culture.Name -like 'en-*' }",
    "if ($voices.Count -gt 0) { $s.SelectVoice($voices[0].VoiceInfo.Name) }",
]
clip_paths = []
for idx, (t0, text) in enumerate(LINES):
    out_wav = os.path.join(AUDIO_DIR, f"mascot_vo_{idx}.wav")
    clip_paths.append((t0, out_wav))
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
    if not os.path.exists(path): continue
    samples = load_wav_mono(path)
    start = int(t0 * SR)
    for i, s in enumerate(samples):
        idx = start + i
        if 0 <= idx < N:
            v = s * 0.85
            buf_l[idx] += v; buf_r[idx] += v
            vo_env[idx] = max(vo_env[idx], abs(v))

def add_tone(t0, dur, f0, f1, amp):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx < 0 or idx >= N: continue
        p = i / max(1, cnt)
        env = math.sin(math.pi * p) * math.exp(-3.0 * p)
        phase += 2 * math.pi * (f0 + (f1 - f0) * p) / SR
        v = math.sin(phase) * env * amp
        buf_l[idx] += v; buf_r[idx] += v

# Crisp Mascot Explainer UI SFX
# Soft pops on tiles & captions
for pt in [0.4, 1.8, 4.6, 6.05, 6.45, 7.45, 11.45, 18.45]:
    add_tone(pt, 0.09, 540, 880, 0.14)
# Overload buzz at 6.1s
add_tone(6.10, 0.35, 160, 120, 0.20)
# Big 23 MIN TAX low thud at 9.45s
add_tone(9.45, 0.28, 120, 48, 0.30)
# Gold ONE MISSION bright ding at 11.5s
add_tone(11.50, 0.55, 1046.5, 1568.0, 0.16)
# CTA comment tap click at 20.85s
add_tone(20.85, 0.06, 1200, 1800, 0.18)

# Light upbeat friendly synth-pluck bed ducked under VO
chords = [[261.63, 329.63, 392.00], [293.66, 369.99, 440.00], [220.00, 261.63, 329.63], [196.00, 246.94, 293.66]]
step_dur = 0.25
t = 0.0
step = 0
while t < DURATION - 0.1:
    ch = chords[(step // 4) % len(chords)]
    f = ch[step % 3] * (2.0 if step % 4 == 3 else 1.0)
    s0 = int(t * SR)
    cnt = int(0.20 * SR)
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        duck = 0.40 if vo_env[idx] > 0.04 else 1.0
        val = (math.sin(2 * math.pi * f * p) + 0.2 * math.sin(4 * math.pi * f * p)) * math.exp(-12.0 * p) * 0.08 * duck
        buf_l[idx] += val; buf_r[idx] += val
    t += step_dur
    step += 1

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

out_path = os.path.join(AUDIO_DIR, "mascot_mix.wav")
with wave.open(out_path, "wb") as wf:
    wf.setnchannels(2); wf.setsampwidth(2); wf.setframerate(SR)
    frames = bytearray()
    for i in range(N):
        l = max(-32767, min(32767, int(buf_l[i] * gain * 32767)))
        r = max(-32767, min(32767, int(buf_r[i] * gain * 32767)))
        frames += struct.pack("<hh", l, r)
    wf.writeframes(frames)

print(f"Saved {out_path} ({DURATION}s stereo WAV)")

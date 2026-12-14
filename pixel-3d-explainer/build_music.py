"""
Generates a driving 120 BPM chiptune-meets-funk instrumental (24.0s = 12 bars, 48 beats)
starting on downbeat 0.000s and looping cleanly into bar 1.
Includes bit-crushed pip SFX on labels, rising chirp on every 'x2 FASTER!' downbeat,
dive whoosh on bar 2, and impact boom on REAL SPEED (beat 40).
"""
import os, math, wave, struct

ROOT = os.path.dirname(os.path.abspath(__file__))
AUDIO_DIR = os.path.join(ROOT, "audio")
os.makedirs(AUDIO_DIR, exist_ok=True)

SR = 44100
BPM = 120.0
BEAT_SEC = 60.0 / BPM  # 0.500s
BARS = 12
TOTAL_BEATS = BARS * 4  # 48 beats
DURATION = TOTAL_BEATS * BEAT_SEC  # 24.0s
N = int(SR * DURATION)

buf_l = [0.0] * N
buf_r = [0.0] * N

def add_kick(t0, amp=0.52):
    s0 = int(t0 * SR)
    cnt = int(0.16 * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        freq = 155.0 * math.exp(-26.0 * p) + 46.0
        phase += 2 * math.pi * freq / SR
        env = math.exp(-16.0 * p)
        v = math.sin(phase) * env * amp
        buf_l[idx] += v; buf_r[idx] += v

def add_snare(t0, amp=0.22):
    s0 = int(t0 * SR)
    cnt = int(0.11 * SR)
    seed = int(t0 * 1000) + 17
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xffffffff
        noise = ((seed / 4294967296.0) * 2.0 - 1.0)
        body = math.sin(2 * math.pi * 210 * p)
        env = math.exp(-28.0 * p)
        v = (noise * 0.72 + body * 0.28) * env * amp
        buf_l[idx] += v; buf_r[idx] += v

def add_hat(t0, amp=0.07):
    s0 = int(t0 * SR)
    cnt = int(0.04 * SR)
    seed = int(t0 * 2000) + 99
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        seed = (seed * 1664525 + 1013904223) & 0xffffffff
        noise = ((seed / 4294967296.0) * 2.0 - 1.0)
        v = noise * math.exp(-65.0 * p) * amp
        buf_l[idx] += v; buf_r[idx] += v

def add_chip(t0, dur, freq, amp=0.14, duty=0.5, pan=0.0):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        p = i / SR
        cyc = (p * freq) % 1.0
        sq = 1.0 if cyc < duty else -1.0
        env = min(1.0, p / 0.008) * math.exp(-6.5 * p)
        v = sq * env * amp
        buf_l[idx] += v * (1.0 - max(0.0, pan))
        buf_r[idx] += v * (1.0 + min(0.0, pan))

def add_chirp(t0, dur, f0, f1, amp=0.16):
    s0 = int(t0 * SR)
    cnt = int(dur * SR)
    phase = 0.0
    for i in range(cnt):
        idx = s0 + i
        if idx >= N: break
        u = i / max(1, cnt)
        freq = f0 + (f1 - f0) * u
        phase += 2 * math.pi * freq / SR
        v = (1.0 if math.sin(phase) >= 0 else -1.0) * math.sin(math.pi * u) * amp
        buf_l[idx] += v; buf_r[idx] += v

# 4-bar funk/chiptune progression repeated 3x (loops seamlessly into bar 1!)
# D minor / F major energetic groove: Dm - Bb - F - C
BASS_ROOTS = [146.83, 116.54, 174.61, 130.81]
ARP_CHORDS = [
    [293.66, 349.23, 440.00, 587.33],
    [233.08, 293.66, 349.23, 466.16],
    [349.23, 440.00, 523.25, 698.46],
    [261.63, 329.63, 392.00, 523.25],
]

for bar in range(BARS):
    chord_idx = bar % 4
    root_f = BASS_ROOTS[chord_idx]
    arp = ARP_CHORDS[chord_idx]
    bar_t = bar * 4 * BEAT_SEC

    # Drums on every beat + 8th hi-hats
    for b in range(4):
        bt = bar_t + b * BEAT_SEC
        add_kick(bt, 0.50 if b == 0 else 0.42)
        if b in (1, 3):
            add_snare(bt, 0.22)
        add_hat(bt + BEAT_SEC * 0.5, 0.075)

        # Funky octave bassline on 8ths
        add_chip(bt, 0.22, root_f, 0.16, duty=0.5)
        add_chip(bt + BEAT_SEC * 0.5, 0.18, root_f * (2.0 if b % 2 == 1 else 1.5), 0.12, duty=0.25)

    # Bright chiptune 16th-feel arpeggio melody
    for s in range(8):
        st = bar_t + s * (BEAT_SEC * 0.5)
        note = arp[s % 4] * (2.0 if (bar >= 10 and s % 2 == 0) else 1.0)
        add_chip(st, 0.20, note, 0.095, duty=0.25, pan=0.25 if s % 2 == 0 else -0.25)

# Beat-synced Pixel SFX
# Dive slowdown pitch sweep on Bar 2 (beats 4-7)
add_chirp(4 * BEAT_SEC, 1.8, 920, 180, 0.11)
# Rising 'x2 FASTER!' chirps on exact downbeats 16, 24, 32, 36, 38
for xb in [16, 24, 32, 36, 38]:
    add_chirp(xb * BEAT_SEC, 0.22, 440, 1320, 0.15)
# Bit-crushed label pips
for pb in [9, 10, 17, 18, 25]:
    add_chip(pb * BEAT_SEC, 0.08, 1568, 0.11, duty=0.5)
# REAL SPEED impact boom at beat 40!
add_kick(40 * BEAT_SEC, 0.75)
add_chirp(40 * BEAT_SEC, 0.35, 320, 1760, 0.16)

peak = max(1e-6, max(max(abs(x) for x in buf_l), max(abs(x) for x in buf_r)))
gain = min(1.0, 0.90 / peak)

out_path = os.path.join(AUDIO_DIR, "track_120bpm.wav")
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

print(f"Saved {out_path} ({DURATION}s @ {BPM} BPM)")

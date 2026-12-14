import math
import os
import subprocess
import tempfile
import wave
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

import imageio_ffmpeg
import matplotlib
import numpy as np

matplotlib.use("Agg")
from matplotlib.backends.backend_agg import FigureCanvasAgg  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402

matplotlib.rcParams["mathtext.fontset"] = "stix"
matplotlib.rcParams["font.family"] = "STIXGeneral"

NOTE_NAMES = ["C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"]

THEMES: Dict[str, Dict[str, str]] = {
    "paper": {
        "bg": "#ececec",
        "axis": "#3f3f46",
        "title_eq": "#18181b",
        "title_name": "#b91c1c",
        "sub": "#52525b",
        "caption": "#9ca3af",
        "y1": "#111111",      # Bass (Black)
        "y2": "#c81e1e",      # Lead / Melody (Crimson Red)
        "y3": "#1d56d8",      # High Synth / Plucks (Royal Blue)
        "y4": "#15803d",      # Sparkle / Hats (Forest Green)
        "kick": "#27272a",    # Kick damped sine (Charcoal)
        "halo": "#a1a1aa",
    },
    "dark": {
        "bg": "#0a0c12",
        "axis": "#64748b",
        "title_eq": "#f8fafc",
        "title_name": "#f43f5e",
        "sub": "#94a3b8",
        "caption": "#64748b",
        "y1": "#e2e8f0",      # Bass (Silver-White)
        "y2": "#fb7185",      # Lead / Melody (Rose Red)
        "y3": "#38bdf8",      # High Synth (Sky Blue)
        "y4": "#34d399",      # Sparkle / Hats (Emerald)
        "kick": "#a78bfa",    # Kick damped sine (Lavender)
        "halo": "#cbd5e1",
    },
}


def decode_audio_to_mono(
    audio_path: Path,
    sr: int = 44100,
    start_sec: float = 0.0,
    max_duration: float = 20.0,
) -> np.ndarray:
    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [ffmpeg_exe, "-v", "error"]
    if start_sec > 0:
        cmd += ["-ss", f"{start_sec:.3f}"]
    cmd += ["-i", str(audio_path)]
    if max_duration > 0:
        cmd += ["-t", f"{max_duration:.3f}"]
    cmd += ["-vn", "-ac", "1", "-ar", str(sr), "-f", "f32le", "pipe:1"]

    res = subprocess.run(cmd, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    if res.returncode != 0 or not res.stdout:
        err = res.stderr.decode("utf-8", errors="ignore")
        raise RuntimeError(f"Could not decode audio file: {err[-300:]}")

    samples = np.frombuffer(res.stdout, dtype=np.float32).copy()
    if len(samples) < sr // 2:
        raise ValueError("Audio clip is too short (need at least 0.5 seconds).")

    peak = float(np.max(np.abs(samples)))
    if peak > 1e-6:
        samples /= peak
    return samples


def quantize_freq_to_semitone(freq: float) -> float:
    if freq <= 25.0:
        return 0.0
    midi = round(69.0 + 12.0 * math.log2(freq / 440.0))
    return 440.0 * (2.0 ** ((midi - 69.0) / 12.0))


def freq_to_note(freq_hz: float) -> str:
    if freq_hz <= 20.0:
        return "—"
    midi = int(round(69 + 12 * math.log2(freq_hz / 440.0)))
    midi = max(0, min(127, midi))
    return f"{NOTE_NAMES[midi % 12]}{(midi // 12) - 1}"


def median_filter_1d(arr: np.ndarray, k: int = 5) -> np.ndarray:
    if len(arr) < k:
        return arr.copy()
    pad = k // 2
    padded = np.pad(arr, (pad, pad), mode="edge")
    out = np.empty_like(arr)
    for i in range(len(arr)):
        out[i] = np.median(padded[i : i + k])
    return out


def smooth_1d(arr: np.ndarray, alpha: float = 0.25) -> np.ndarray:
    out = np.empty_like(arr, dtype=np.float64)
    if len(arr) == 0:
        return out
    out[0] = arr[0]
    for i in range(1, len(arr)):
        out[i] = alpha * arr[i] + (1.0 - alpha) * out[i - 1]
    return out


def estimate_bpm_and_kicks(samples: np.ndarray, sr: int, hop: int = 512) -> Tuple[int, np.ndarray]:
    """Detect BPM and exact kick/beat hit times (in seconds) from low-frequency energy flux."""
    n_fft = 2048
    n_frames = max(1, (len(samples) - n_fft) // hop)
    window = np.hanning(n_fft).astype(np.float32)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)
    k_lo = int(np.searchsorted(freqs, 38.0))
    k_hi = int(np.searchsorted(freqs, 135.0))

    low_energy = np.zeros(n_frames, dtype=np.float64)
    for i in range(n_frames):
        seg = samples[i * hop : i * hop + n_fft] * window
        mag = np.abs(np.fft.rfft(seg))
        low_energy[i] = float(np.sqrt(np.mean(mag[k_lo:k_hi] ** 2) + 1e-12))

    flux = np.maximum(0.0, np.diff(low_energy, prepend=low_energy[0]))
    flux_norm = flux / (np.max(flux) + 1e-9)

    # Estimate BPM via autocorrelation of low-frequency flux
    fps_env = sr / float(hop)
    bpm = 128
    if len(flux_norm) > 50:
        centered = flux_norm - np.mean(flux_norm)
        corr = np.correlate(centered, centered, mode="full")[len(centered) - 1 :]
        min_lag = max(1, int(fps_env * 60.0 / 185.0))
        max_lag = min(len(corr) - 1, int(fps_env * 60.0 / 70.0))
        if max_lag > min_lag:
            best_lag = min_lag + int(np.argmax(corr[min_lag:max_lag]))
            bpm = int(round(60.0 * fps_env / best_lag))
            bpm = max(70, min(185, bpm))

    # Pick kick onset peaks spaced by at least ~0.22s
    min_gap = max(3, int(0.22 * fps_env))
    thresh = max(0.18, float(np.percentile(flux_norm, 84)))
    kicks: List[float] = []
    last_i = -min_gap
    for i in range(1, len(flux_norm) - 1):
        if i - last_i >= min_gap and flux_norm[i] >= thresh:
            if flux_norm[i] >= flux_norm[i - 1] and flux_norm[i] >= flux_norm[i + 1]:
                kicks.append(i * hop / float(sr))
                last_i = i

    return bpm, np.array(kicks, dtype=np.float64)


def decompose_stems(samples: np.ndarray, sr: int = 44100, hop: int = 512) -> Dict[str, np.ndarray]:
    """
    Decompose audio into 4 clean musical stem pitch/amplitude trajectories:
      - y1: Bass (45 - 190 Hz)
      - y2: Lead / Melody (190 - 1150 Hz)
      - y3: Chords / Upper Synth (1150 - 3200 Hz)
      - y4: High Sparkle / Hats (3200 - 8000 Hz)
    """
    n_fft = 4096
    pad = n_fft // 2
    padded = np.pad(samples, (pad, pad), mode="constant")
    n_frames = 1 + (len(padded) - n_fft) // hop
    window = np.hanning(n_fft).astype(np.float32)
    freqs = np.fft.rfftfreq(n_fft, d=1.0 / sr)

    bands = [
        ("y1", 45.0, 195.0),
        ("y2", 195.0, 1150.0),
        ("y3", 1150.0, 3200.0),
        ("y4", 3200.0, 8000.0),
    ]
    band_bins = {
        name: (int(np.searchsorted(freqs, lo)), int(np.searchsorted(freqs, hi)))
        for name, lo, hi in bands
    }

    out_f: Dict[str, np.ndarray] = {name: np.zeros(n_frames, dtype=np.float64) for name, _, _ in bands}
    out_a: Dict[str, np.ndarray] = {name: np.zeros(n_frames, dtype=np.float64) for name, _, _ in bands}

    for i in range(n_frames):
        seg = padded[i * hop : i * hop + n_fft] * window
        mag = np.abs(np.fft.rfft(seg))
        for name, _, _ in bands:
            b0, b1 = band_bins[name]
            sub = mag[b0:b1]
            if sub.size < 3:
                continue
            p_idx = int(np.argmax(sub))
            peak_val = float(sub[p_idx])
            g_idx = b0 + p_idx
            # Parabolic sub-bin refinement
            if 1 <= g_idx < len(mag) - 1:
                y0, y1m, y2 = mag[g_idx - 1], mag[g_idx], mag[g_idx + 1]
                denom = y0 - 2.0 * y1m + y2
                delta = 0.5 * (y0 - y2) / denom if abs(denom) > 1e-12 else 0.0
                delta = max(-0.5, min(0.5, float(delta)))
                exact_f = float(freqs[g_idx] + delta * (sr / n_fft))
            else:
                exact_f = float(freqs[g_idx])

            out_f[name][i] = quantize_freq_to_semitone(exact_f)
            out_a[name][i] = peak_val

    # Clean up amplitudes and pitches
    for name, _, _ in bands:
        mx = float(np.percentile(out_a[name], 99.0)) + 1e-9
        out_a[name] = np.clip(out_a[name] / mx, 0.0, 1.0)
        # Gate quiet noise floor
        gate = 0.14 if name in ("y1", "y2") else 0.22
        out_a[name] = np.where(out_a[name] > gate, out_a[name], 0.0)
        # Median-filter pitch to lock onto real musical notes (no jitter)
        out_f[name] = median_filter_1d(out_f[name], k=7 if name in ("y1", "y2") else 5)
        out_a[name] = smooth_1d(out_a[name], alpha=0.32)

    return {
        "y1_f": out_f["y1"], "y1_a": out_a["y1"],
        "y2_f": out_f["y2"], "y2_a": out_a["y2"],
        "y3_f": out_f["y3"], "y3_a": out_a["y3"],
        "y4_f": out_f["y4"], "y4_a": out_a["y4"],
    }


def synthesize_equation_cover(
    samples: np.ndarray,
    stems: Dict[str, np.ndarray],
    kicks: np.ndarray,
    sr: int = 44100,
    hop: int = 512,
    style: str = "math_synth",
) -> np.ndarray:
    """
    Synthesize a punchy, studio-clean mathematical cover directly from the
    decomposed stem functions y1 (bass), y2 (lead), y3 (chords), y4 (hats), and kick!
    """
    n_samples = len(samples)
    if style == "original_sync":
        # Keep original studio audio cleanly normalized in stereo
        out = np.stack([samples, samples], axis=1)
        pk = float(np.max(np.abs(out))) + 1e-9
        return (out / pk * 0.90).astype(np.float32)

    t_frames = np.arange(len(stems["y1_f"])) * hop
    t_samp = np.arange(n_samples, dtype=np.float64)

    def interp_stem(key: str) -> np.ndarray:
        return np.interp(t_samp, t_frames, stems[key])

    # 1. y1: Punchy Warm Sub + Saw Bass
    f1 = smooth_1d(interp_stem("y1_f"), alpha=0.008)
    a1 = interp_stem("y1_a")
    ph1 = np.cumsum(2.0 * np.pi * np.clip(f1, 40.0, 220.0) / sr)
    # Warm analog-like bass: fundamental sine + 2nd & 3rd harmonic with soft saturation
    bass = a1 * (0.70 * np.sin(ph1) + 0.25 * np.sin(2.0 * ph1) + 0.12 * np.sin(3.0 * ph1))
    bass = np.tanh(bass * 1.6) * 0.42

    # 2. y2: Crisp Detuned Supersaw / Bell Lead Melody
    f2 = smooth_1d(interp_stem("y2_f"), alpha=0.015)
    a2 = interp_stem("y2_a")
    ph2_l = np.cumsum(2.0 * np.pi * np.clip(f2 * 0.997, 150.0, 1400.0) / sr)
    ph2_r = np.cumsum(2.0 * np.pi * np.clip(f2 * 1.003, 150.0, 1400.0) / sr)
    lead_l = a2 * (0.62 * np.sin(ph2_l) + 0.28 * np.sin(2.0 * ph2_l) + 0.14 * np.sin(3.0 * ph2_l) + 0.06 * np.sin(4.0 * ph2_l))
    lead_r = a2 * (0.62 * np.sin(ph2_r) + 0.28 * np.sin(2.0 * ph2_r) + 0.14 * np.sin(3.0 * ph2_r) + 0.06 * np.sin(4.0 * ph2_r))
    lead_l *= 0.34
    lead_r *= 0.34

    # 3. y3: Bright Plucked Upper Chords / Arps
    f3 = smooth_1d(interp_stem("y3_f"), alpha=0.025)
    a3 = interp_stem("y3_a")
    ph3 = np.cumsum(2.0 * np.pi * np.clip(f3, 800.0, 3500.0) / sr)
    chords = a3 * (0.75 * np.sin(ph3) + 0.25 * np.sin(2.0 * ph3)) * 0.16

    # 4. y4: Crisp High-Frequency Hat / Sparkle Shimmer
    a4 = interp_stem("y4_a")
    rng = np.random.default_rng(42)
    noise = rng.standard_normal(n_samples)
    # Simple high-pass difference filter for crisp hi-hat texture
    hp_noise = np.diff(noise, prepend=0.0)
    hats = hp_noise * (a4 ** 1.5) * 0.065

    # 5. Kick: Literally the mathematical damped-chirp equation e^(-14u) * sin(2π * (150√u + 45u))
    kick_track = np.zeros(n_samples, dtype=np.float64)
    kick_len = int(0.24 * sr)
    u = np.linspace(0.0, 0.24, kick_len)
    kick_wave = np.exp(-13.5 * u) * np.sin(2.0 * np.pi * (145.0 * np.sqrt(u + 1e-5) + 46.0 * u))
    kick_wave = np.tanh(kick_wave * 1.9) * 0.62
    for kt in kicks:
        idx = int(kt * sr)
        end = min(n_samples, idx + kick_len)
        if end > idx >= 0:
            kick_track[idx:end] += kick_wave[: end - idx]

    # Combine stereo math synth
    left = bass + lead_l + chords * 0.85 + hats * 1.1 + kick_track
    right = bass + lead_r + chords * 1.15 + hats * 0.9 + kick_track

    # Subtle stereo echo/reverb tail for studio polish
    d1, d2 = int(0.045 * sr), int(0.082 * sr)
    rev_l = np.zeros_like(left)
    rev_r = np.zeros_like(right)
    if n_samples > d2:
        rev_l[d1:] += right[:-d1] * 0.14
        rev_r[d2:] += left[:-d2] * 0.14
    left += rev_l
    right += rev_r

    if style == "hybrid":
        # Blend 55% mathematical synth cover + 45% original track
        left = 0.55 * left + 0.45 * samples
        right = 0.55 * right + 0.45 * samples

    stereo = np.stack([left, right], axis=1)
    # Soft studio master limiter
    stereo = np.tanh(stereo * 1.15)
    pk = float(np.max(np.abs(stereo))) + 1e-9
    stereo = (stereo / pk) * 0.90
    return stereo.astype(np.float32)


def write_wav_stereo(path: Path, stereo: np.ndarray, sr: int) -> None:
    pcm = np.clip(stereo, -1.0, 1.0)
    pcm16 = (pcm * 32767.0).astype("<i2")
    with wave.open(str(path), "wb") as wf:
        wf.setnchannels(2)
        wf.setsampwidth(2)
        wf.setframerate(sr)
        wf.writeframes(pcm16.tobytes())


def generate_audio_cover_video(
    audio_path: Path,
    output_path: Path,
    title: str = "hardtekk",
    n_harmonics: int = 12,
    style: str = "math_synth",
    aspect: str = "16:9",
    theme_name: str = "paper",
    start_sec: float = 0.0,
    max_duration: float = 15.0,
    fps: int = 30,
    on_progress: Optional[Callable[[float, str], None]] = None,
) -> Dict[str, object]:
    if on_progress:
        on_progress(5.0, "Decoding audio track...")

    sr = 44100
    hop = 512
    samples = decode_audio_to_mono(audio_path, sr=sr, start_sec=start_sec, max_duration=max_duration)

    if on_progress:
        on_progress(14.0, "Detecting BPM, kick beats & 4 musical stem functions...")

    bpm, kicks = estimate_bpm_and_kicks(samples, sr=sr, hop=hop)
    stems = decompose_stems(samples, sr=sr, hop=hop)

    if on_progress:
        on_progress(24.0, "Synthesizing mathematical equation cover audio...")

    cover_stereo = synthesize_equation_cover(
        samples=samples,
        stems=stems,
        kicks=kicks,
        sr=sr,
        hop=hop,
        style=style,
    )

    tmp_wav_fd, tmp_wav_str = tempfile.mkstemp(suffix=".wav")
    os.close(tmp_wav_fd)
    tmp_wav = Path(tmp_wav_str)
    write_wav_stereo(tmp_wav, cover_stereo, sr)

    duration = len(samples) / float(sr)
    total_frames = max(30, int(round(duration * fps)))
    theme = THEMES.get(theme_name, THEMES["paper"])
    is_vertical = aspect == "9:16"
    width, height = (1080, 1920) if is_vertical else (1920, 1080)
    dpi = 100

    # Determine dominant root note from bass stem
    active_bass = stems["y1_f"][stems["y1_a"] > 0.25]
    dominant_note = freq_to_note(float(np.median(active_bass))) if active_bass.size else "A2"

    # Page / phrase duration = 8 beats (2 musical bars) so curves draw smoothly left->right and reset on the beat!
    bar_sec = max(2.4, min(6.0, 8.0 * 60.0 / float(bpm)))

    # Precompute clean normalized vertical curves on a 400-point grid per phrase for super-fast rendering
    n_stft = len(stems["y1_f"])
    stft_times = np.arange(n_stft) * hop / float(sr)

    def freq_to_pitch_norm(f_arr: np.ndarray, f_lo: float, f_hi: float) -> np.ndarray:
        safe = np.clip(f_arr, f_lo, f_hi)
        return (np.log2(safe) - math.log2(f_lo)) / (math.log2(f_hi) - math.log2(f_lo))

    y1_curve_full = smooth_1d(-0.35 - 0.85 * (1.0 - freq_to_pitch_norm(stems["y1_f"], 45.0, 195.0)), alpha=0.14)
    y2_curve_full = smooth_1d(0.20 + 0.95 * freq_to_pitch_norm(stems["y2_f"], 195.0, 1150.0), alpha=0.16)
    y3_curve_full = smooth_1d(1.35 + 0.55 * freq_to_pitch_norm(stems["y3_f"], 1150.0, 3200.0), alpha=0.22)
    y4_curve_full = smooth_1d(2.05 + 0.30 * freq_to_pitch_norm(stems["y4_f"], 3200.0, 8000.0), alpha=0.25)

    ffmpeg_exe = imageio_ffmpeg.get_ffmpeg_exe()
    cmd = [
        ffmpeg_exe,
        "-y",
        "-v",
        "error",
        "-f",
        "rawvideo",
        "-vcodec",
        "rawvideo",
        "-s",
        f"{width}x{height}",
        "-pix_fmt",
        "rgb24",
        "-r",
        str(fps),
        "-i",
        "-",
        "-i",
        str(tmp_wav),
        "-map",
        "0:v:0",
        "-map",
        "1:a:0",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "fast",
        "-crf",
        "18",
        "-c:a",
        "aac",
        "-b:a",
        "192k",
        "-shortest",
        "-movflags",
        "+faststart",
        str(output_path),
    ]

    proc = subprocess.Popen(
        cmd,
        stdin=subprocess.PIPE,
        stdout=subprocess.DEVNULL,
        stderr=subprocess.PIPE,
    )

    fig = Figure(figsize=(width / dpi, height / dpi), dpi=dpi, facecolor=theme["bg"])
    canvas = FigureCanvasAgg(fig)

    # Clean display title (shortened nicely like "y = hardtekk")
    clean_title = title.strip() or "math cover"
    if len(clean_title) > 28:
        clean_title = clean_title[:27].rstrip() + "…"

    # Header: "y = <Title>" balanced around center
    top_y = 0.925 if not is_vertical else 0.935
    sub_y = 0.868 if not is_vertical else 0.895
    title_fs = 46 if not is_vertical else 36
    split_x = max(0.36, min(0.47, 0.50 - len(clean_title) * 0.0085))

    fig.text(split_x, top_y, r"$y =$", color=theme["title_eq"], fontsize=title_fs, ha="right", va="center")
    fig.text(
        split_x + 0.015,
        top_y,
        clean_title,
        color=theme["title_name"],
        fontsize=title_fs,
        fontstyle="italic",
        fontweight="bold",
        ha="left",
        va="center",
    )
    section_text = fig.text(0.5, sub_y, f"bar 1  •  {bpm} BPM", color=theme["sub"], fontsize=18, fontstyle="italic", ha="center", va="center")

    # Main Cartesian Graph Axes (just like sound.labs8!)
    if is_vertical:
        ax = fig.add_axes([0.06, 0.22, 0.88, 0.62], facecolor=theme["bg"])
    else:
        ax = fig.add_axes([0.05, 0.22, 0.90, 0.61], facecolor=theme["bg"])

    ax.set_xlim(0.0, 1.0)
    ax.set_ylim(-2.55, 2.55)
    ax.axis("off")

    # X-axis and Y-axis with clean arrowheads
    ax.annotate("", xy=(1.0, 0.0), xytext=(0.0, 0.0), arrowprops=dict(arrowstyle="-|>", color=theme["axis"], lw=1.4))
    ax.annotate("", xy=(0.5, 2.48), xytext=(0.5, -2.42), arrowprops=dict(arrowstyle="-|>", color=theme["axis"], lw=1.4))
    ax.text(0.995, -0.06, r"$x$", color=theme["axis"], fontsize=15, ha="right", va="top")
    ax.text(0.512, 2.44, r"$y$", color=theme["axis"], fontsize=15, ha="left", va="center")

    # Kick equation annotation on bottom-left (signature touch!)
    ax.text(
        0.01,
        -2.45,
        r"$\mathrm{kick} \approx e^{-14u} \cdot \sin(2\pi \cdot 145\sqrt{u})$",
        color=theme["sub"],
        fontsize=14,
        ha="left",
        va="center",
    )

    # Persistent line & playhead dot artists for high-speed 30fps rendering
    (line_y1,) = ax.plot([], [], color=theme["y1"], lw=2.8, solid_capstyle="round")
    (line_y2,) = ax.plot([], [], color=theme["y2"], lw=2.6, solid_capstyle="round")
    (line_y3,) = ax.plot([], [], color=theme["y3"], lw=3.8, solid_capstyle="round")
    (line_y4,) = ax.plot([], [], color=theme["y4"], lw=2.4, solid_capstyle="round")
    (line_kick,) = ax.plot([], [], color=theme["kick"], lw=1.7, alpha=0.88)

    # Glowing playhead halos + dots at the drawing tip of each active curve
    (halo_y1,) = ax.plot([], [], "o", color=theme["halo"], ms=20, alpha=0.38)
    (dot_y1,) = ax.plot([], [], "o", color=theme["y1"], ms=7.5)
    (halo_y2,) = ax.plot([], [], "o", color=theme["halo"], ms=20, alpha=0.38)
    (dot_y2,) = ax.plot([], [], "o", color=theme["y2"], ms=7.5)
    (halo_y3,) = ax.plot([], [], "o", color=theme["halo"], ms=18, alpha=0.34)
    (dot_y3,) = ax.plot([], [], "o", color=theme["y3"], ms=6.5)
    (halo_kick,) = ax.plot([], [], "o", color=theme["halo"], ms=15, alpha=0.32)
    (dot_kick,) = ax.plot([], [], "o", color=theme["kick"], ms=5.0)

    # Tightly typeset color-coded equation: y = y1 + y2 + y3 + y4 + kick
    eq_y = 0.145 if not is_vertical else 0.14
    cap_y = 0.085 if not is_vertical else 0.095
    eq_fs = 28 if not is_vertical else 22

    fig.text(0.380, eq_y, r"$y =$", color=theme["title_eq"], fontsize=eq_fs, ha="right", va="center")
    t_y1 = fig.text(0.405, eq_y, r"$y_1$", color=theme["y1"], fontsize=eq_fs, ha="center", va="center")
    fig.text(0.432, eq_y, r"$+$", color=theme["axis"], fontsize=eq_fs - 3, ha="center", va="center")
    t_y2 = fig.text(0.459, eq_y, r"$y_2$", color=theme["y2"], fontsize=eq_fs, ha="center", va="center")
    fig.text(0.486, eq_y, r"$+$", color=theme["axis"], fontsize=eq_fs - 3, ha="center", va="center")
    t_y3 = fig.text(0.513, eq_y, r"$y_3$", color=theme["y3"], fontsize=eq_fs, ha="center", va="center")
    fig.text(0.540, eq_y, r"$+$", color=theme["axis"], fontsize=eq_fs - 3, ha="center", va="center")
    t_y4 = fig.text(0.567, eq_y, r"$y_4$", color=theme["y4"], fontsize=eq_fs, ha="center", va="center")
    fig.text(0.594, eq_y, r"$+$", color=theme["axis"], fontsize=eq_fs - 3, ha="center", va="center")
    t_kick = fig.text(0.635, eq_y, r"$\mathrm{kick}$", color=theme["kick"], fontsize=eq_fs - 2, ha="center", va="center")

    caption_text = fig.text(
        0.5,
        cap_y,
        r"$y_1$ bass + $y_2$ melody + $y_3$ chords + $y_4$ hats and the kick, all at once",
        color=theme["caption"],
        fontsize=17 if not is_vertical else 14,
        fontstyle="italic",
        ha="center",
        va="center",
    )

    n_grid = 420
    x_grid = np.linspace(0.015, 0.965, n_grid)

    def build_page_curves(page_start: float) -> Dict[str, np.ndarray]:
        t_grid = page_start + (x_grid - 0.015) / 0.95 * bar_sec
        y1_v = np.interp(t_grid, stft_times, y1_curve_full)
        y1_a = np.interp(t_grid, stft_times, stems["y1_a"])
        y2_v = np.interp(t_grid, stft_times, y2_curve_full)
        y2_a = np.interp(t_grid, stft_times, stems["y2_a"])
        y3_v = np.interp(t_grid, stft_times, y3_curve_full)
        y3_a = np.interp(t_grid, stft_times, stems["y3_a"])
        y4_v = np.interp(t_grid, stft_times, y4_curve_full)
        y4_a = np.interp(t_grid, stft_times, stems["y4_a"])

        # Mask inactive parts with NaN so curves break naturally on silences/staccato notes!
        y1_plot = np.where(y1_a > 0.16, y1_v, np.nan)
        y2_plot = np.where(y2_a > 0.16, y2_v, np.nan)
        y3_plot = np.where(y3_a > 0.26, y3_v, np.nan)
        y4_plot = np.where(y4_a > 0.30, y4_v, np.nan)

        # Build kick damped-sine bursts at every kick timestamp inside this page
        kick_y = np.full(n_grid, np.nan, dtype=np.float64)
        page_kicks = kicks[(kicks >= page_start - 0.05) & (kicks <= page_start + bar_sec)]
        for kt in page_kicks:
            dt = t_grid - kt
            mask = (dt >= 0.0) & (dt <= 0.24)
            if np.any(mask):
                u_loc = dt[mask] / 0.24
                burst = -1.92 + 0.34 * np.exp(-2.8 * u_loc) * np.sin(34.0 * np.sqrt(u_loc + 1e-4))
                kick_y[mask] = burst

        return {
            "y1": y1_plot, "y2": y2_plot, "y3": y3_plot, "y4": y4_plot,
            "kick": kick_y,
            "y1_a": y1_a, "y2_a": y2_a, "y3_a": y3_a, "y4_a": y4_a,
        }

    cached_page_idx = -1
    page_data: Dict[str, np.ndarray] = {}

    try:
        for vf in range(total_frames):
            t_sec = vf / float(fps)
            page_idx = int(t_sec // bar_sec)
            page_start = page_idx * bar_sec
            frac = (t_sec - page_start) / bar_sec
            end_i = max(2, min(n_grid, int(frac * n_grid)))

            if page_idx != cached_page_idx:
                page_data = build_page_curves(page_start)
                cached_page_idx = page_idx

            xs = x_grid[:end_i]
            y1_s = page_data["y1"][:end_i]
            y2_s = page_data["y2"][:end_i]
            y3_s = page_data["y3"][:end_i]
            y4_s = page_data["y4"][:end_i]
            k_s = page_data["kick"][:end_i]

            line_y1.set_data(xs, y1_s)
            line_y2.set_data(xs, y2_s)
            line_y3.set_data(xs, y3_s)
            line_y4.set_data(xs, y4_s)
            line_kick.set_data(xs, k_s)

            # Update playhead glowing dots at the current tip
            def set_dot(halo, dot, arr):
                val = arr[-1]
                if not np.isnan(val):
                    halo.set_data([xs[-1]], [val])
                    dot.set_data([xs[-1]], [val])
                else:
                    halo.set_data([], [])
                    dot.set_data([], [])

            set_dot(halo_y1, dot_y1, y1_s)
            set_dot(halo_y2, dot_y2, y2_s)
            set_dot(halo_y3, dot_y3, y3_s)
            set_dot(halo_kick, dot_kick, k_s)

            # Dynamically brighten active equation terms & update live note caption every 4 frames
            if vf % 4 == 0:
                a1_now = float(page_data["y1_a"][end_i - 1])
                a2_now = float(page_data["y2_a"][end_i - 1])
                a3_now = float(page_data["y3_a"][end_i - 1])
                a4_now = float(page_data["y4_a"][end_i - 1])
                k_now = not np.isnan(k_s[-1])

                t_y1.set_alpha(1.0 if a1_now > 0.16 else 0.28)
                t_y2.set_alpha(1.0 if a2_now > 0.16 else 0.28)
                t_y3.set_alpha(1.0 if a3_now > 0.26 else 0.28)
                t_y4.set_alpha(1.0 if a4_now > 0.30 else 0.28)
                t_kick.set_alpha(1.0 if k_now else 0.45)

                s_idx = min(n_stft - 1, int(t_sec * sr / hop))
                n1 = freq_to_note(float(stems["y1_f"][s_idx])) if a1_now > 0.16 else "—"
                n2 = freq_to_note(float(stems["y2_f"][s_idx])) if a2_now > 0.16 else "—"
                section_text.set_text(f"phrase {page_idx + 1}  •  {bpm} BPM  •  bass {n1}  •  lead {n2}")

                active_names = []
                if a1_now > 0.16:
                    active_names.append(r"$y_1$ bass")
                if a2_now > 0.16:
                    active_names.append(r"$y_2$ lead")
                if a3_now > 0.26:
                    active_names.append(r"$y_3$ chords")
                if a4_now > 0.30:
                    active_names.append(r"$y_4$ sparkle")
                if k_now:
                    active_names.append("kick")
                caption_text.set_text(
                    " + ".join(active_names) + " active" if active_names else "listening for next phrase..."
                )

            canvas.draw()
            buf = np.asarray(canvas.buffer_rgba())[:, :, :3].tobytes()
            assert proc.stdin is not None
            try:
                proc.stdin.write(buf)
            except (BrokenPipeError, OSError):
                stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
                raise RuntimeError(f"FFmpeg terminated early: {stderr_out[-350:]}")

            if on_progress and (vf % 6 == 0 or vf == total_frames - 1):
                pct = 28.0 + ((vf + 1) / float(total_frames)) * 70.0
                on_progress(round(pct, 1), f"Drawing equation curves {vf + 1}/{total_frames}...")

        assert proc.stdin is not None
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg muxing failed: {stderr_out[-350:]}")
    finally:
        fig.clf()
        if tmp_wav.exists():
            try:
                tmp_wav.unlink()
            except OSError:
                pass

    return {
        "output_path": str(output_path),
        "duration": round(duration, 2),
        "bpm": bpm,
        "dominant_note": dominant_note,
        "n_harmonics": n_harmonics,
    }

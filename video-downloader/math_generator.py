import ast
import math
import operator
import re
import subprocess
from pathlib import Path
from typing import Callable, Dict, List, Optional, Tuple

import imageio_ffmpeg
import matplotlib
import numpy as np

matplotlib.use("Agg")
from matplotlib.backends.backend_agg import FigureCanvasAgg  # noqa: E402
from matplotlib.figure import Figure  # noqa: E402

matplotlib.rcParams["mathtext.fontset"] = "cm"
matplotlib.rcParams["font.family"] = "serif"

THEMES: Dict[str, Dict[str, str]] = {
    "lavender": {
        "title": "#8b7ff5",
        "curve": "#a594ff",
        "pos_fill": "#5b52a3",
        "neg_fill": "#3d366e",
        "highlight": "#9b8dff",
    },
    "cyan": {
        "title": "#38bdf8",
        "curve": "#7dd3fc",
        "pos_fill": "#0369a1",
        "neg_fill": "#1e3a5f",
        "highlight": "#38bdf8",
    },
    "emerald": {
        "title": "#34d399",
        "curve": "#6ee7b7",
        "pos_fill": "#047857",
        "neg_fill": "#14532d",
        "highlight": "#34d399",
    },
    "amber": {
        "title": "#fbbf24",
        "curve": "#fcd34d",
        "pos_fill": "#b45309",
        "neg_fill": "#78350f",
        "highlight": "#fbbf24",
    },
}

PRESETS: Dict[str, Dict] = {
    "net_change": {
        "label": "Net Change Theorem",
        "title": "Net Change Theorem",
        "expr": "2*t - 2",
        "x_min": 0.0,
        "x_max": 3.0,
        "theme": "lavender",
        "steps": [
            r"$v(t) = 2t - 2, \quad 0 \leq t \leq 3$",
            r"$\Delta s = \int_{0}^{3} v(t)\, dt$",
            r"$= \left[t^2 - 2t\right]_{0}^{3}$",
            r"!$\Delta s = 3$",
            r"!$\mathrm{Distance} = |-1| + |+4| = 5$",
        ],
    },
    "ftc_parabola": {
        "label": "Fundamental Theorem (x²)",
        "title": "Fundamental Theorem of Calculus",
        "expr": "x**2",
        "x_min": 0.0,
        "x_max": 2.0,
        "theme": "cyan",
        "steps": [
            r"$f(x) = x^2, \quad 0 \leq x \leq 2$",
            r"$A = \int_{0}^{2} x^2\, dx$",
            r"$= \left[\frac{x^3}{3}\right]_{0}^{2}$",
            r"!$A = \frac{8}{3} \approx 2.67$",
        ],
    },
    "sine_integral": {
        "label": "Sine Wave Signed Area",
        "title": "Signed Area of sin(x)",
        "expr": "sin(x)",
        "x_min": 0.0,
        "x_max": 6.283185,
        "theme": "emerald",
        "steps": [
            r"$f(x) = \sin(x), \quad 0 \leq x \leq 2\pi$",
            r"$\int_{0}^{2\pi} \sin(x)\, dx = [-\cos(x)]_{0}^{2\pi}$",
            r"$= (-1) - (-1) = 0$",
            r"!$\mathrm{Net\ Area} = +2 - 2 = 0$",
            r"!$\mathrm{Total\ Area} = 4$",
        ],
    },
    "cubic_area": {
        "label": "Cubic Curve Integral",
        "title": "Definite Integral of a Cubic",
        "expr": "x**3 - 2*x",
        "x_min": -1.5,
        "x_max": 1.8,
        "theme": "amber",
        "steps": [
            r"$f(x) = x^3 - 2x$",
            r"$I = \int_{-1.5}^{1.8} (x^3 - 2x)\, dx$",
            r"$= \left[\frac{x^4}{4} - x^2\right]_{-1.5}^{1.8}$",
            r"!$I \approx 0.35$",
        ],
    },
}

SAFE_MATH = {
    "sin": np.sin,
    "cos": np.cos,
    "tan": np.tan,
    "exp": np.exp,
    "sqrt": np.sqrt,
    "abs": np.abs,
    "log": np.log,
    "pi": math.pi,
    "e": math.e,
}


_SAFE_BINOPS = {
    ast.Add: operator.add,
    ast.Sub: operator.sub,
    ast.Mult: operator.mul,
    ast.Div: operator.truediv,
    ast.Mod: operator.mod,
}
_SAFE_UNARY = {ast.UAdd: operator.pos, ast.USub: operator.neg}


def _safe_pow(a, b):
    b_arr = np.asarray(b, dtype=float)
    if np.any(np.abs(b_arr) > 30):
        raise ValueError("Exponent magnitude is too large (max 30).")
    return np.power(a, b)


def _eval_ast(node: ast.AST, env: Dict[str, object]):
    if isinstance(node, ast.Expression):
        return _eval_ast(node.body, env)
    if isinstance(node, ast.Constant):
        if isinstance(node.value, (int, float)):
            return float(node.value)
        raise ValueError("Unsupported literal in expression.")
    if isinstance(node, ast.Name):
        if node.id in env:
            return env[node.id]
        raise ValueError(f"Unknown identifier: {node.id}")
    if isinstance(node, ast.UnaryOp) and type(node.op) in _SAFE_UNARY:
        return _SAFE_UNARY[type(node.op)](_eval_ast(node.operand, env))
    if isinstance(node, ast.BinOp):
        left = _eval_ast(node.left, env)
        right = _eval_ast(node.right, env)
        if isinstance(node.op, ast.Pow):
            return _safe_pow(left, right)
        if type(node.op) in _SAFE_BINOPS:
            return _SAFE_BINOPS[type(node.op)](left, right)
        raise ValueError("Unsupported binary operator.")
    if isinstance(node, ast.Call) and isinstance(node.func, ast.Name):
        fn = env.get(node.func.id)
        if callable(fn) and not node.keywords:
            args = [_eval_ast(arg, env) for arg in node.args]
            return fn(*args)
        raise ValueError(f"Unsupported function call: {node.func.id}")
    raise ValueError("Unsupported syntax in mathematical expression.")


def eval_expr(expr: str, xs: np.ndarray) -> np.ndarray:
    cleaned = expr.strip().replace("^", "**")
    if not cleaned:
        raise ValueError("Function expression cannot be empty.")
    if len(cleaned) > 200:
        raise ValueError("Expression is too long.")
    if re.search(r"[^0-9a-zA-Z_+\-*/().,\s]", cleaned):
        raise ValueError("Expression contains unsupported characters.")
    env = dict(SAFE_MATH)
    env["x"] = xs
    env["t"] = xs
    tree = ast.parse(cleaned, mode="eval")
    val = _eval_ast(tree, env)
    arr = np.asarray(val, dtype=float)
    if arr.ndim == 0:
        arr = np.full_like(xs, float(arr))
    return arr


def ease_out(p: float) -> float:
    p = max(0.0, min(1.0, p))
    return 1.0 - (1.0 - p) ** 3


def compute_signed_regions(xs: np.ndarray, ys: np.ndarray) -> List[Tuple[float, float, float]]:
    """Find contiguous positive/negative regions and return (cx, cy, area) for labels."""
    regions: List[Tuple[float, float, float]] = []
    signs = np.sign(ys)
    n = len(xs)
    i = 0
    while i < n:
        if signs[i] == 0:
            i += 1
            continue
        s = signs[i]
        j = i
        while j < n and (signs[j] == s or signs[j] == 0):
            j += 1
        if j - i >= 10:
            seg_x = xs[i:j]
            seg_y = ys[i:j]
            area = float(np.trapezoid(seg_y, seg_x))
            if abs(area) >= 0.08:
                # Weighted centroid for label placement
                weights = np.abs(seg_y) + 1e-6
                cx = float(np.sum(seg_x * weights) / np.sum(weights))
                cy = float(np.sum((seg_y * 0.42) * weights) / np.sum(weights))
                regions.append((cx, cy, area))
        i = j
    return regions


def format_area(val: float) -> str:
    if abs(val - round(val)) < 0.05:
        iv = int(round(val))
        return f"+{iv}" if iv > 0 else f"{iv}"
    return f"+{val:.2f}" if val > 0 else f"{val:.2f}"


def generate_math_video(
    output_path: Path,
    title: str,
    expr: str,
    x_min: float,
    x_max: float,
    steps: List[str],
    aspect: str = "16:9",
    theme_name: str = "lavender",
    duration: float = 12.0,
    fps: int = 30,
    on_progress: Optional[Callable[[float], None]] = None,
) -> Path:
    if x_max <= x_min:
        raise ValueError("x_max must be greater than x_min.")

    theme = THEMES.get(theme_name, THEMES["lavender"])
    if aspect == "9:16":
        width, height = 1080, 1920
    else:
        width, height = 1920, 1080

    dpi = 100
    fig_w, fig_h = width / dpi, height / dpi
    total_frames = max(30, int(duration * fps))

    xs = np.linspace(x_min, x_max, 500)
    ys = eval_expr(expr, xs)
    y_min_val, y_max_val = float(np.min(ys)), float(np.max(ys))
    y_pad = max(0.5, (y_max_val - y_min_val) * 0.22)
    y_lo = min(0.0, y_min_val) - y_pad
    y_hi = max(0.0, y_max_val) + y_pad
    x_pad = max(0.25, (x_max - x_min) * 0.14)

    regions = compute_signed_regions(xs, ys)
    clean_steps = [s.strip() for s in steps if s.strip()]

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
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-preset",
        "fast",
        "-crf",
        "18",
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

    fig = Figure(figsize=(fig_w, fig_h), dpi=dpi, facecolor="#000000")
    canvas = FigureCanvasAgg(fig)

    try:
        for frame_idx in range(total_frames):
            t = frame_idx / max(1, total_frames - 1)  # 0..1
            fig.clf()
            fig.patch.set_facecolor("#000000")

            # Title animation (0.00 -> 0.12)
            title_alpha = ease_out(t / 0.12)
            title_y = 0.91 if aspect == "16:9" else 0.93
            title_size = 38 if aspect == "16:9" else 34
            fig.text(
                0.5,
                title_y,
                title,
                color=theme["title"],
                fontsize=title_size,
                ha="center",
                va="center",
                alpha=title_alpha,
            )

            # Axes layout
            if aspect == "16:9":
                ax = fig.add_axes([0.50, 0.14, 0.44, 0.66], facecolor="#000000")
            else:
                ax = fig.add_axes([0.10, 0.10, 0.80, 0.36], facecolor="#000000")

            ax.set_xlim(x_min - x_pad * 0.3, x_max + x_pad)
            ax.set_ylim(y_lo, y_hi)
            ax.axis("off")

            # Axes fade-in (0.06 -> 0.18)
            axes_alpha = ease_out((t - 0.06) / 0.12)
            if axes_alpha > 0.01:
                ax.axhline(0, color="#6b7280", linewidth=2.2, alpha=axes_alpha * 0.9)
                ax.axvline(0, color="#6b7280", linewidth=2.2, alpha=axes_alpha * 0.9)

            # Curve draw-in (0.14 -> 0.42)
            curve_p = ease_out((t - 0.14) / 0.28)
            if curve_p > 0.005:
                end_i = max(2, int(curve_p * len(xs)))
                ax.plot(
                    xs[:end_i],
                    ys[:end_i],
                    color=theme["curve"],
                    linewidth=3.6,
                    solid_capstyle="round",
                )

            # Shaded area sweep-in (0.36 -> 0.72)
            shade_p = ease_out((t - 0.36) / 0.36)
            if shade_p > 0.005:
                s_end = max(2, int(shade_p * len(xs)))
                sx = xs[:s_end]
                sy = ys[:s_end]
                ax.fill_between(
                    sx,
                    sy,
                    0,
                    where=(sy >= 0),
                    interpolate=True,
                    color=theme["pos_fill"],
                    alpha=0.72,
                )
                ax.fill_between(
                    sx,
                    sy,
                    0,
                    where=(sy < 0),
                    interpolate=True,
                    color=theme["neg_fill"],
                    alpha=0.78,
                )

                # Region area labels appear as the sweep passes their centroid
                current_x = sx[-1]
                for cx, cy, area in regions:
                    if current_x >= cx:
                        lbl_alpha = ease_out((current_x - cx) / max(0.15, (x_max - x_min) * 0.18))
                        ax.text(
                            cx,
                            cy,
                            f"${format_area(area)}$",
                            color="#e5e7eb",
                            fontsize=24 if aspect == "16:9" else 22,
                            ha="center",
                            va="center",
                            alpha=lbl_alpha,
                        )

            # Step-by-step equations on the left (16:9) or top-middle (9:16)
            num_steps = len(clean_steps)
            if num_steps > 0:
                step_start = 0.08
                step_span = 0.76
                per_step = step_span / max(1, num_steps)
                for idx, raw_line in enumerate(clean_steps):
                    is_hl = raw_line.startswith("!")
                    text_line = raw_line[1:].strip() if is_hl else raw_line
                    st = (t - (step_start + idx * per_step)) / max(0.08, per_step * 0.7)
                    alpha = ease_out(st)
                    if alpha <= 0.01:
                        continue
                    slide = (1.0 - alpha) * 0.018
                    if aspect == "16:9":
                        tx = 0.075
                        ty = 0.76 - idx * min(0.135, 0.62 / max(1, num_steps)) - slide
                        fsize = 30
                    else:
                        tx = 0.10
                        ty = 0.84 - idx * min(0.075, 0.34 / max(1, num_steps)) - slide
                        fsize = 26

                    fig.text(
                        tx,
                        ty,
                        text_line,
                        color=theme["highlight"] if is_hl else "#e5e7eb",
                        fontsize=fsize,
                        ha="left",
                        va="center",
                        alpha=alpha,
                    )

            canvas.draw()
            buf = np.asarray(canvas.buffer_rgba())[:, :, :3].tobytes()
            assert proc.stdin is not None
            try:
                proc.stdin.write(buf)
            except (BrokenPipeError, OSError):
                stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
                raise RuntimeError(f"FFmpeg terminated early: {stderr_out[-300:]}")

            if on_progress and (frame_idx % 6 == 0 or frame_idx == total_frames - 1):
                on_progress(round((frame_idx + 1) / total_frames * 98.0, 1))

        assert proc.stdin is not None
        proc.stdin.close()
        stderr_out = proc.stderr.read().decode("utf-8", errors="ignore") if proc.stderr else ""
        ret = proc.wait()
        if ret != 0:
            raise RuntimeError(f"FFmpeg encoding failed: {stderr_out[-300:]}")
    finally:
        fig.clf()

    return output_path

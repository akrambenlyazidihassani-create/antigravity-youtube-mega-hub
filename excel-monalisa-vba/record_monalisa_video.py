import ctypes
import json
import os
import subprocess
import time
from ctypes import wintypes
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = r"c:\Users\Legion\Downloads\youtube\excel-monalisa-vba"
DRIVER_PS1 = os.path.join(BASE_DIR, "monalisa_excel_driver.ps1")
BATCHES_PATH = os.path.join(BASE_DIR, "batches.json")
MANIFEST_PATH = os.path.join(BASE_DIR, "narration_manifest.json")
AUDIO_PATH = os.path.join(BASE_DIR, "audio", "monalisa_narration.m4a")
OUTPUT_XLSX = os.path.join(BASE_DIR, "MonaLisa_Artistic_Excel.xlsx")
OUTPUT_MP4 = os.path.join(BASE_DIR, "MonaLisa_Excel_VBA_Art.mp4")
PREVIEW_DIR = os.path.join(BASE_DIR, "previews")

user32 = ctypes.windll.user32
gdi32 = ctypes.windll.gdi32
user32.SetProcessDPIAware()


class BITMAPINFOHEADER(ctypes.Structure):
    _fields_ = [
        ("biSize", wintypes.DWORD),
        ("biWidth", wintypes.LONG),
        ("biHeight", wintypes.LONG),
        ("biPlanes", wintypes.WORD),
        ("biBitCount", wintypes.WORD),
        ("biCompression", wintypes.DWORD),
        ("biSizeImage", wintypes.DWORD),
        ("biXPelsPerMeter", wintypes.LONG),
        ("biYPelsPerMeter", wintypes.LONG),
        ("biClrUsed", wintypes.DWORD),
        ("biClrImportant", wintypes.DWORD),
    ]


def capture_window(hwnd: int) -> Image.Image:
    rect = wintypes.RECT()
    user32.GetWindowRect(hwnd, ctypes.byref(rect))
    w = max(1, rect.right - rect.left)
    h = max(1, rect.bottom - rect.top)

    hdc_win = user32.GetWindowDC(hwnd)
    hdc_mem = gdi32.CreateCompatibleDC(hdc_win)
    hbmp = gdi32.CreateCompatibleBitmap(hdc_win, w, h)
    gdi32.SelectObject(hdc_mem, hbmp)
    user32.PrintWindow(hwnd, hdc_mem, 2)

    bmi = BITMAPINFOHEADER()
    bmi.biSize = ctypes.sizeof(BITMAPINFOHEADER)
    bmi.biWidth = w
    bmi.biHeight = -h
    bmi.biPlanes = 1
    bmi.biBitCount = 32
    bmi.biCompression = 0

    buf = ctypes.create_string_buffer(w * h * 4)
    gdi32.GetDIBits(hdc_mem, hbmp, 0, h, buf, ctypes.byref(bmi), 0)
    im = Image.frombuffer("RGB", (w, h), buf, "raw", "BGRX", 0, 1).copy()

    gdi32.DeleteObject(hbmp)
    gdi32.DeleteDC(hdc_mem)
    user32.ReleaseDC(hwnd, hdc_win)

    pad_x = max(0, (w - 1920) // 2)
    pad_y = max(0, (h - 1020) // 2)
    cropped = im.crop((pad_x, pad_y, pad_x + min(1920, w), pad_y + min(1020, h)))
    if cropped.size != (1920, 1020):
        cropped = cropped.resize((1920, 1020), Image.Resampling.LANCZOS)
    return cropped


def load_font(size: int, bold: bool = False, mono: bool = False):
    if mono:
        cands = ["C:/Windows/Fonts/consolab.ttf", "C:/Windows/Fonts/consola.ttf"] if bold else ["C:/Windows/Fonts/consola.ttf"]
    else:
        cands = ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"] if bold else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
    for c in cands:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


FONT_BRAND = load_font(20, bold=True)
FONT_PILL = load_font(14, bold=True)
FONT_TIME = load_font(16, bold=True)
FONT_SUB = load_font(24, bold=True)
FONT_CODE = load_font(16, mono=True)
FONT_CODE_HDR = load_font(15, bold=True, mono=True)
FONT_STAT_T = load_font(15, bold=True)
FONT_STAT_V = load_font(24, bold=True)

VBA_SNIPPETS = {
    "SetupArtisticCanvas": [
        "Public Sub SetupArtisticCanvas(ws As Worksheet)",
        "    Application.ScreenUpdating = False",
        "    ActiveWindow.DisplayGridlines = False",
        "    ActiveWindow.Zoom = 85",
        "    ws.Columns(\"A:GM\").ColumnWidth = 0.72",
        "    ws.Rows(\"1:130\").RowHeight = 5.15",
        "    ' Dark Louvre gallery backdrop",
        "    ws.Range(\"A1:GM130\").Interior.Color = RGB(14,16,22)",
        "    Application.ScreenUpdating = True",
        "End Sub",
    ],
    "DrawChiaroscuroPass": [
        "Public Sub DrawChiaroscuroPass(ws As Worksheet)",
        "    ' Leonardo's Imprimatura: deepest shadows first",
        "    For Each px In PixelMatrix",
        "        lum = 0.299 * px.R + 0.587 * px.G + 0.114 * px.B",
        "        If lum < 52 Then",
        "            ws.Cells(px.Row, px.Col).Interior.Color =",
        "                RGB(px.R, px.G, px.B)",
        "        End If",
        "    Next px",
        "End Sub",
    ],
    "DrawSfumatoSpiralPass": [
        "Public Sub DrawSfumatoSpiralPass(ws As Worksheet)",
        "    ' Golden-Spiral brushstroke order from eyes (34,26)",
        "    For Each px In SortedByGoldenSpiral(PixelMatrix)",
        "        dist = Sqr((px.C - 34)^2 + (px.R - 26)^2)",
        "        ang = WorksheetFunction.Atan2(px.C - 34, px.R - 26)",
        "        If px.Luminance >= 52 And px.Luminance < 132 Then",
        "            ws.Cells(px.Row, px.Col).Interior.Color =",
        "                RGB(px.R, px.G, px.B)",
        "        End If",
        "    Next px",
        "End Sub",
    ],
    "DrawLuminanceHighlights": [
        "Public Sub DrawLuminanceHighlights(ws As Worksheet)",
        "    ' Final golden highlights: forehead, hands & smile",
        "    For Each px In HighlightQueue",
        "        If px.Luminance >= 132 Then",
        "            ws.Cells(px.Row, px.Col).Interior.Color =",
        "                RGB(px.R, px.G, px.B)",
        "        End If",
        "    Next px",
        "    DoEvents ' Reveal enigmatic smile live",
        "End Sub",
    ],
    "DrawOrnateGoldFrame": [
        "Public Sub DrawOrnateGoldFrame(ws As Worksheet)",
        "    ' 4-Layer Baroque 3D Beveled Gold Museum Frame",
        "    colors = Array(RGB(110,78,22), RGB(184,134,11), _",
        "                   RGB(238,204,96), RGB(132,94,24))",
        "    For m = 4 To 1 Step -1",
        "        DrawGoldBorderRing ws, m, colors(4 - m)",
        "    Next m",
        "    RenderLouvreBrassPlaque ws, \"LA JOCONDE (1503)\"",
        "    ThisWorkbook.SaveAs \"MonaLisa_Artistic_Excel.xlsx\"",
        "End Sub",
    ],
}

LOUVRE_PALETTE = [
    (32, 24, 18),
    (74, 58, 34),
    (118, 96, 56),
    (168, 138, 78),
    (218, 184, 108),
    (82, 102, 86),
]

SHORT_TITLES = ["1. Canvas", "2. Chiaroscuro", "3. Sfumato", "4. Highlights", "5. Gold Frame"]


def fmt_time(sec: float) -> str:
    s = max(0, int(sec))
    return f"{s // 60:02d}:{s % 60:02d}"


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font, max_w: int):
    words = text.split()
    lines, cur = [], ""
    for w in words:
        test = (cur + " " + w).strip()
        if draw.textbbox((0, 0), test, font=font)[2] <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def build_events(manifest: dict, batches: dict):
    sc = manifest["scenes"]
    events = []

    def add_ev(t: float, cmd: str, px_delta: int = 0, sample_rgb=None):
        events.append({"t": t, "cmd": cmd, "px_delta": px_delta, "rgb": sample_rgb})

    # Scene 0: Setup dark Louvre gallery canvas
    add_ev(sc[0]["start_time"] + sc[0]["audio_duration"] * 0.36, "SETUP_CANVAS", 0, (14, 16, 22))

    def schedule_pass(scene_idx: int, batch_list: list, start_f: float, end_f: float, count_pixels: bool = True):
        n = len(batch_list)
        for i, b in enumerate(batch_list):
            frac = start_f + (i / max(1, n)) * (end_f - start_f)
            t = sc[scene_idx]["start_time"] + sc[scene_idx]["audio_duration"] * frac
            payload = ";".join(f"{p['r']},{p['c']},{p['xl']}" for p in b)
            mid_rgb = tuple(b[len(b) // 2]["rgb"]) if b else (212, 175, 55)
            add_ev(t, f"PAINT_BATCH|{payload}", len(b) if count_pixels else 0, mid_rgb)

    schedule_pass(1, batches["pass1"], 0.05, 0.94, True)
    schedule_pass(2, batches["pass2"], 0.04, 0.94, True)
    schedule_pass(3, batches["pass3"], 0.04, 0.92, True)
    schedule_pass(4, batches["pass4"], 0.06, 0.44, False)

    # Engraved museum brass plaque + Save real workbook
    add_ev(sc[4]["start_time"] + sc[4]["audio_duration"] * 0.52, "ADD_PLAQUE", 0, (238, 204, 96))
    add_ev(sc[4]["start_time"] + sc[4]["audio_duration"] * 0.65, f"SAVE|{OUTPUT_XLSX}", 0, (238, 204, 96))

    events.sort(key=lambda e: e["t"])
    return events


def get_scene_state(manifest: dict, t: float):
    scenes = manifest["scenes"]
    idx = len(scenes) - 1
    for i, s in enumerate(scenes):
        if s["start_time"] <= t < s["end_time"]:
            idx = i
            break
    sc = scenes[idx]
    local_t = t - sc["start_time"]
    p = max(0.0, min(1.0, local_t / max(0.1, sc["audio_duration"])))
    subs = sc.get("subtitles", [])
    sub_text = subs[0]["text"] if subs else sc["title"]
    for sb in reversed(subs):
        if local_t >= sb["offset"] - 0.05:
            sub_text = sb["text"]
            break
    return idx, sc, local_t, p, sub_text


def render_frame(
    excel_img: Image.Image,
    manifest: dict,
    t: float,
    pixels_painted: int,
    total_pixels: int,
    brush_rgb: tuple,
) -> Image.Image:
    total_dur = manifest["total_duration"]
    idx, sc, local_t, p, sub_text = get_scene_state(manifest, t)

    canvas = Image.new("RGB", (1920, 1080), (11, 13, 20))
    canvas.paste(excel_img, (0, 60))
    draw = ImageDraw.Draw(canvas, "RGBA")

    # ---- Top Louvre Gallery Header (60px) ----
    draw.rectangle([(0, 0), (1920, 58)], fill=(11, 13, 20, 255))
    draw.rectangle([(0, 58), (1920, 60)], fill=(212, 175, 55, 255))

    draw.rounded_rectangle([(24, 13), (58, 47)], radius=7, fill=(16, 124, 65, 255), outline=(212, 175, 55, 255), width=1)
    draw.text((34, 17), "X", fill=(255, 255, 255, 255), font=FONT_BRAND)
    draw.text((70, 17), "EXCEL VBA ART STUDIO  •  MONA LISA", fill=(246, 226, 122, 255), font=FONT_BRAND)

    px = 560
    for i, label in enumerate(SHORT_TITLES):
        bb = draw.textbbox((0, 0), label, font=FONT_PILL)
        pw = (bb[2] - bb[0]) + 26
        if i == idx:
            bg, fg, brd = (184, 134, 11, 255), (255, 255, 255, 255), (246, 226, 122, 255)
        elif i < idx:
            bg, fg, brd = (42, 34, 18, 255), (238, 204, 96, 255), (184, 134, 11, 180)
        else:
            bg, fg, brd = (24, 28, 38, 255), (148, 163, 184, 255), (71, 85, 105, 160)
        draw.rounded_rectangle([(px, 15), (px + pw, 45)], radius=15, fill=bg, outline=brd, width=1)
        draw.text((px + 13, 21), label, fill=fg, font=FONT_PILL)
        px += pw + 10

    t_str = f"{fmt_time(t)} / {fmt_time(total_dur)}"
    draw.rounded_rectangle([(1780, 14), (1896, 46)], radius=8, fill=(24, 28, 38, 255), outline=(184, 134, 11, 120), width=1)
    draw.text((1793, 20), t_str, fill=(246, 226, 122, 255), font=FONT_TIME)

    # ---- Right-Side Floating VBA Studio HUD (positioned cleanly over dark gallery wall) ----
    # Keep visible through entire painting & fade slightly only if needed (looks epic right beside the painting!)
    panel_x1, panel_x2 = 1135, 1885
    code_y1, code_y2 = 340, 685

    # VBA Code Editor Card
    draw.rounded_rectangle([(panel_x1, code_y1), (panel_x2, code_y2)], radius=14, fill=(15, 18, 28, 238), outline=(212, 175, 55, 190), width=2)
    draw.rounded_rectangle([(panel_x1, code_y1), (panel_x2, code_y1 + 42)], radius=14, fill=(24, 29, 44, 255))
    draw.rectangle([(panel_x1, code_y1 + 28), (panel_x2, code_y1 + 42)], fill=(24, 29, 44, 255))
    draw.ellipse([(panel_x1 + 16, code_y1 + 15), (panel_x1 + 28, code_y1 + 27)], fill=(34, 197, 94, 255))
    draw.text((panel_x1 + 38, code_y1 + 12), f"VBA LIVE  •  MonaLisa_Artistic.bas  —  {sc['vba_sub']}()", fill=(246, 226, 122, 255), font=FONT_CODE_HDR)

    lines = VBA_SNIPPETS.get(sc["vba_sub"], [])
    active_line = min(len(lines) - 1, int(p * len(lines)))
    cy = code_y1 + 54
    for li, ln in enumerate(lines):
        if li == active_line:
            draw.rectangle([(panel_x1 + 8, cy - 3), (panel_x2 - 8, cy + 23)], fill=(184, 134, 11, 75))
            draw.text((panel_x1 + 14, cy), "►", fill=(246, 226, 122, 255), font=FONT_CODE)
        if ln.strip().startswith("'"):
            col = (110, 231, 183, 255)
        elif any(k in ln for k in ("Public Sub", "End Sub", "For Each", "Next ", "If ", "End If", "For ", "Next m")):
            col = (147, 197, 253, 255)
        else:
            col = (226, 232, 240, 255)
        draw.text((panel_x1 + 34, cy), ln, fill=col, font=FONT_CODE)
        cy += 27

    # Artistic Telemetry & Louvre Palette Card
    stat_y1, stat_y2 = 706, 940
    draw.rounded_rectangle([(panel_x1, stat_y1), (panel_x2, stat_y2)], radius=14, fill=(15, 18, 28, 238), outline=(212, 175, 55, 190), width=2)

    pct = (pixels_painted / max(1, total_pixels)) * 100.0
    draw.text((panel_x1 + 24, stat_y1 + 18), "EXCEL CELLS PAINTED", fill=(148, 163, 184, 255), font=FONT_STAT_T)
    draw.text((panel_x1 + 24, stat_y1 + 42), f"{pixels_painted:,} / {total_pixels:,}  ({pct:.1f}%)", fill=(255, 255, 255, 255), font=FONT_STAT_V)

    # Gold Progress Bar
    bar_x1, bar_x2, bar_y1, bar_y2 = panel_x1 + 24, panel_x2 - 24, stat_y1 + 82, stat_y1 + 98
    draw.rounded_rectangle([(bar_x1, bar_y1), (bar_x2, bar_y2)], radius=8, fill=(30, 36, 52, 255))
    fill_w = int((bar_x2 - bar_x1) * (pct / 100.0))
    if fill_w > 6:
        draw.rounded_rectangle([(bar_x1, bar_y1), (bar_x1 + fill_w, bar_y2)], radius=8, fill=(212, 175, 55, 255))

    # Active Brush Swatch
    draw.text((panel_x1 + 24, stat_y1 + 118), "ACTIVE BRUSH RGB", fill=(148, 163, 184, 255), font=FONT_STAT_T)
    br, bg, bb = brush_rgb
    draw.rounded_rectangle([(panel_x1 + 24, stat_y1 + 144), (panel_x1 + 84, stat_y1 + 204)], radius=10, fill=(br, bg, bb, 255), outline=(246, 226, 122, 255), width=2)
    draw.text((panel_x1 + 98, stat_y1 + 150), f"RGB({br}, {bg}, {bb})", fill=(246, 226, 122, 255), font=FONT_CODE_HDR)
    draw.text((panel_x1 + 98, stat_y1 + 178), sc["title"], fill=(203, 213, 225, 255), font=FONT_STAT_T)

    # Louvre Palette Swatches
    draw.text((panel_x1 + 440, stat_y1 + 118), "LOUVRE PALETTE", fill=(148, 163, 184, 255), font=FONT_STAT_T)
    sx = panel_x1 + 440
    for pr, pg, pb in LOUVRE_PALETTE:
        draw.rounded_rectangle([(sx, stat_y1 + 148), (sx + 40, stat_y1 + 198)], radius=8, fill=(pr, pg, pb, 255), outline=(255, 255, 255, 110), width=1)
        sx += 48

    # ---- Bottom Cinematic Subtitles ----
    if sub_text:
        s_lines = wrap_text(draw, sub_text, FONT_SUB, 1520)
        line_h = 34
        box_h = len(s_lines) * line_h + 24
        max_lw = max((draw.textbbox((0, 0), ln, font=FONT_SUB)[2] for ln in s_lines), default=400)
        box_w = max_lw + 56
        bx1 = (1920 - box_w) // 2
        by2 = 1060
        by1 = by2 - box_h
        draw.rounded_rectangle([(bx1, by1), (bx1 + box_w, by2)], radius=14, fill=(11, 13, 20, 236), outline=(212, 175, 55, 160), width=1)
        ty = by1 + 12
        for ln in s_lines:
            lw = draw.textbbox((0, 0), ln, font=FONT_SUB)[2]
            draw.text(((1920 - lw) // 2, ty), ln, fill=(255, 255, 255, 255), font=FONT_SUB)
            ty += line_h

    return canvas


def main():
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)
    with open(BATCHES_PATH, "r", encoding="utf-8") as f:
        batches = json.load(f)

    fps = 25
    total_dur = manifest["total_duration"]
    total_frames = int(round(total_dur * fps))
    total_pixels = batches["total_portrait_pixels"]
    events = build_events(manifest, batches)

    print("Launching real Microsoft Excel for Mona Lisa VBA painting...", flush=True)
    ps_proc = subprocess.Popen(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", DRIVER_PS1],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )

    hwnd = None
    while True:
        line = ps_proc.stdout.readline()
        if not line:
            raise RuntimeError("Excel driver exited early: " + ps_proc.stderr.read())
        line = line.strip()
        if line.startswith("READY:"):
            hwnd = int(line.split(":")[1])
            break
    print(f"Real Excel ready! HWND={hwnd}", flush=True)
    time.sleep(1.0)

    def send_cmd(cmd: str):
        ps_proc.stdin.write(cmd + "\n")
        ps_proc.stdin.flush()
        while True:
            resp = ps_proc.stdout.readline().strip()
            if resp in ("OK", "BYE", ""):
                break
            if resp.startswith("ERR:"):
                print("  [Excel WARN]", resp, flush=True)

    current_excel_img = capture_window(hwnd)

    ff_exe = imageio_ffmpeg.get_ffmpeg_exe()
    ff_cmd = [
        ff_exe, "-y",
        "-f", "rawvideo",
        "-vcodec", "rawvideo",
        "-pix_fmt", "rgb24",
        "-s", "1920x1080",
        "-r", str(fps),
        "-i", "-",
        "-i", AUDIO_PATH,
        "-map", "0:v:0",
        "-map", "1:a:0",
        "-c:v", "libx264",
        "-preset", "fast",
        "-crf", "18",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-shortest",
        "-movflags", "+faststart",
        OUTPUT_MP4,
    ]
    print(f"Encoding {total_frames} frames @ {fps} fps -> {OUTPUT_MP4}", flush=True)
    ff = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    ev_idx = 0
    pixels_painted = 0
    brush_rgb = (14, 16, 22)
    excel_ver = 0
    last_key = None
    cached_bytes = None
    saved_preview = False
    t0 = time.time()

    try:
        for frame in range(total_frames):
            t = frame / fps
            dirty = False
            while ev_idx < len(events) and events[ev_idx]["t"] <= t:
                ev = events[ev_idx]
                send_cmd(ev["cmd"])
                pixels_painted = min(total_pixels, pixels_painted + ev["px_delta"])
                if ev["rgb"]:
                    brush_rgb = ev["rgb"]
                ev_idx += 1
                dirty = True

            if dirty:
                time.sleep(0.10)
                current_excel_img = capture_window(hwnd)
                excel_ver += 1

            idx, sc, local_t, p, sub_text = get_scene_state(manifest, t)
            cache_key = (excel_ver, idx, int(t), sub_text, int(p * 10))
            if cache_key != last_key:
                out_im = render_frame(current_excel_img, manifest, t, pixels_painted, total_pixels, brush_rgb)
                if not saved_preview and idx == 4 and p >= 0.72:
                    out_im.save(os.path.join(PREVIEW_DIR, "monalisa_final_frame.png"))
                    saved_preview = True
                cached_bytes = out_im.tobytes()
                last_key = cache_key

            ff.stdin.write(cached_bytes)

            if frame % 250 == 0 or frame == total_frames - 1:
                pct = ((frame + 1) / total_frames) * 100.0
                print(f"Progress: {frame + 1}/{total_frames} ({pct:.1f}%) — {pixels_painted}/{total_pixels} px — {time.time() - t0:.1f}s", flush=True)
    finally:
        try:
            ff.stdin.close()
        except Exception:
            pass
        ff_err = ff.stderr.read().decode("utf-8", errors="ignore")
        ff.wait()
        try:
            send_cmd("QUIT")
        except Exception:
            pass
        ps_proc.wait(timeout=15)

    if ff.returncode != 0:
        print("FFmpeg failed:\n", ff_err[-1500:])
        raise SystemExit(ff.returncode)

    mb = os.path.getsize(OUTPUT_MP4) / (1024 * 1024)
    print(f"DONE! Video: {OUTPUT_MP4} ({mb:.2f} MB)", flush=True)
    print(f"Workbook: {OUTPUT_XLSX} (exists={os.path.exists(OUTPUT_XLSX)})", flush=True)


if __name__ == "__main__":
    main()

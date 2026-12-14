import ctypes
import json
import os
import subprocess
import time
from ctypes import wintypes
import imageio_ffmpeg
from PIL import Image, ImageDraw, ImageFont

BASE_DIR = os.path.dirname(os.path.abspath(__file__))
DRIVER_PS1 = os.path.join(BASE_DIR, "excel_driver.ps1")
MANIFEST_PATH = os.path.join(BASE_DIR, "manifest.json")
AUDIO_PATH = os.path.join(BASE_DIR, "audio", "full_narration.m4a")
OUTPUT_XLSX = os.path.join(BASE_DIR, "Budget_Ventes_2026.xlsx")
OUTPUT_MP4 = os.path.join(BASE_DIR, "Formation_Excel_Debutant_REEL_FR.mp4")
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
    user32.PrintWindow(hwnd, hdc_mem, 2)  # PW_RENDERFULLCONTENT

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

    # Crop invisible Win11 maximized border (-9px) to clean 1920x1020
    pad_x = max(0, (w - 1920) // 2)
    pad_y = max(0, (h - 1020) // 2)
    cropped = im.crop((pad_x, pad_y, pad_x + min(1920, w), pad_y + min(1020, h)))
    if cropped.size != (1920, 1020):
        cropped = cropped.resize((1920, 1020), Image.Resampling.LANCZOS)
    return cropped


def load_font(size: int, bold: bool = False):
    candidates = (
        ["C:/Windows/Fonts/segoeuib.ttf", "C:/Windows/Fonts/arialbd.ttf"]
        if bold
        else ["C:/Windows/Fonts/segoeui.ttf", "C:/Windows/Fonts/arial.ttf"]
    )
    for c in candidates:
        if os.path.exists(c):
            return ImageFont.truetype(c, size)
    return ImageFont.load_default()


FONT_BRAND = load_font(20, bold=True)
FONT_PILL = load_font(14, bold=True)
FONT_TIME = load_font(16, bold=True)
FONT_SUB = load_font(24, bold=True)
FONT_CALLOUT_T = load_font(21, bold=True)
FONT_CALLOUT_S = load_font(16, bold=False)
FONT_BIG_TITLE = load_font(74, bold=True)
FONT_BIG_SUB = load_font(30, bold=False)
FONT_BADGE = load_font(20, bold=True)


def fmt_time(sec: float) -> str:
    s = max(0, int(sec))
    return f"{s // 60:02d}:{s % 60:02d}"


def wrap_text(draw: ImageDraw.ImageDraw, text: str, font, max_w: int):
    words = text.split()
    lines = []
    cur = ""
    for w in words:
        test = (cur + " " + w).strip()
        bbox = draw.textbbox((0, 0), test, font=font)
        if bbox[2] - bbox[0] <= max_w:
            cur = test
        else:
            if cur:
                lines.append(cur)
            cur = w
    if cur:
        lines.append(cur)
    return lines


def build_event_schedule(manifest: dict):
    """Build list of (timestamp_sec, command_str) synchronized to the French voiceover."""
    sc = manifest["scenes"]
    events = []

    def at(scene_idx: int, frac: float, cmd: str):
        t = sc[scene_idx]["start_time"] + sc[scene_idx]["audio_duration"] * frac
        events.append((t, cmd))

    # Scene 2: Interface -> select B2 when narrator mentions cell B2
    at(1, 0.86, "SELECT|B2")

    # Scene 3: Saisie des données (16 cells)
    entries = [
        ("A1", "Produit"), ("B1", "Quantité"), ("C1", "Prix unitaire"), ("D1", "Total"),
        ("A2", "Ordinateur"), ("B2", "2"), ("C2", "850"),
        ("A3", "Souris"), ("B3", "15"), ("C3", "25"),
        ("A4", "Clavier"), ("B4", "8"), ("C4", "65"),
        ("A5", "Écran"), ("B5", "4"), ("C5", "320"),
    ]
    for idx, (cell, val) in enumerate(entries):
        frac = 0.08 + (idx / len(entries)) * 0.72
        at(2, frac, f"SET|{cell}|{val}")

    # Scene 4: Mise en forme
    at(3, 0.16, "SELECT|A1:D1")
    at(3, 0.28, "FORMAT_HEADER|A1:D1")
    at(3, 0.48, "FORMAT_BORDERS|A1:D5")
    at(3, 0.68, "FORMAT_CURRENCY|C2:C5")
    at(3, 0.84, "AUTOFIT|A:E")

    # Scene 5: Calculs & SOMME
    at(4, 0.12, "SELECT|D2")
    at(4, 0.30, "FORMULA|D2|=B2*C2")
    at(4, 0.34, "FORMAT_CURRENCY|D2")
    at(4, 0.62, "AUTOFILL|D2|D2:D5")
    at(4, 0.76, "SET|A6|Total général")
    at(4, 0.84, "FORMULA|D6|=SUM(D2:D5)")
    at(4, 0.88, "FORMAT_CURRENCY|D6")
    at(4, 0.90, "STYLE_TOTAL")

    # Scene 6: MOYENNE & SI
    at(5, 0.08, "SET|A7|Moyenne")
    at(5, 0.16, "FORMULA|D7|=AVERAGE(D2:D5)")
    at(5, 0.20, "FORMAT_CURRENCY_DEC|D7")
    at(5, 0.22, "STYLE_AVG")
    at(5, 0.36, "SET|E1|Statut")
    at(5, 0.39, "FORMAT_HEADER|E1")
    at(5, 0.62, 'FORMULA|E2|=IF(D2>=1000,"Objectif atteint","À améliorer")')
    at(5, 0.86, "AUTOFILL|E2|E2:E5")
    at(5, 0.90, "STYLE_STATUS")

    # Scene 7: Graphique réel Excel
    at(6, 0.14, "SELECT_CHART_DATA")
    at(6, 0.44, "ADD_CHART")

    # Scene 8: Enregistrer le vrai fichier .xlsx
    at(7, 0.14, f"SAVE|{OUTPUT_XLSX}")

    events.sort(key=lambda x: x[0])
    return events


def get_scene_and_sub(manifest: dict, t: float):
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


def render_frame(excel_img: Image.Image, manifest: dict, t: float) -> Image.Image:
    total = manifest["total_duration"]
    idx, sc, local_t, p, sub_text = get_scene_and_sub(manifest, t)

    canvas = Image.new("RGB", (1920, 1080), (15, 23, 42))
    canvas.paste(excel_img, (0, 60))
    draw = ImageDraw.Draw(canvas, "RGBA")

    # ---- Top Training Header (60px) ----
    draw.rectangle([(0, 0), (1920, 58)], fill=(15, 23, 42, 255))
    draw.rectangle([(0, 58), (1920, 60)], fill=(16, 124, 65, 255))

    # Logo + Brand
    draw.rounded_rectangle([(24, 13), (58, 47)], radius=7, fill=(16, 124, 65, 255))
    draw.text((34, 17), "X", fill=(255, 255, 255, 255), font=FONT_BRAND)
    draw.text((70, 17), "Formation Excel • Capture Réelle PC", fill=(248, 250, 252, 255), font=FONT_BRAND)

    # Chapter Pills
    px = 470
    for i, s in enumerate(manifest["scenes"]):
        label = s["short_title"]
        bb = draw.textbbox((0, 0), label, font=FONT_PILL)
        pw = (bb[2] - bb[0]) + 24
        if i == idx:
            bg, fg, brd = (16, 124, 65, 255), (255, 255, 255, 255), (52, 211, 153, 255)
        elif i < idx:
            bg, fg, brd = (20, 83, 45, 220), (134, 239, 172, 255), (34, 197, 94, 160)
        else:
            bg, fg, brd = (30, 41, 59, 255), (148, 163, 184, 255), (71, 85, 105, 180)
        draw.rounded_rectangle([(px, 15), (px + pw, 45)], radius=15, fill=bg, outline=brd, width=1)
        draw.text((px + 12, 21), label, fill=fg, font=FONT_PILL)
        px += pw + 8

    # Time badge
    t_str = f"{fmt_time(t)} / {fmt_time(total)}"
    draw.rounded_rectangle([(1780, 14), (1896, 46)], radius=8, fill=(30, 41, 59, 255))
    draw.text((1793, 20), t_str, fill=(226, 232, 240, 255), font=FONT_TIME)

    # ---- Scene-specific Overlays ----
    # Scene 1: Translucent dark-green intro card over real Excel
    if idx == 0:
        alpha = 232 if local_t < sc["duration"] - 0.6 else int(232 * max(0.0, (sc["duration"] - local_t) / 0.6))
        draw.rectangle([(0, 60), (1920, 1080)], fill=(6, 40, 26, alpha))
        if alpha > 60:
            draw.rounded_rectangle([(680, 250), (1240, 298)], radius=24, fill=(16, 124, 65, alpha), outline=(74, 222, 128, alpha), width=2)
            draw.text((735, 261), "DÉMONSTRATION SUR VRAI EXCEL • PC", fill=(255, 255, 255, alpha), font=FONT_BADGE)
            draw.text((400, 340), "Formation Excel pour Débutants", fill=(255, 255, 255, alpha), font=FONT_BIG_TITLE)
            draw.text((455, 445), "Enregistrement réel sur Microsoft Excel avec voix off guidée", fill=(203, 213, 225, alpha), font=FONT_BIG_SUB)

            steps = ["1. Interface", "2. Saisie & Format", "3. SOMME / MOYENNE / SI", "4. Graphique", "5. Fichier .xlsx"]
            sx = 250
            for si, st in enumerate(steps):
                if p >= 0.18 + si * 0.14:
                    draw.rounded_rectangle([(sx, 560), (sx + 265, 635)], radius=14, fill=(15, 23, 42, alpha), outline=(52, 211, 153, alpha), width=2)
                    draw.text((sx + 22, 584), st, fill=(248, 250, 252, alpha), font=FONT_BADGE)
                sx += 286

    # Scene 2: Interface spotlight callouts aligned to REAL Excel UI
    elif idx == 1:
        def draw_callout(ring, badge_xy, title, sub):
            draw.rounded_rectangle(ring, radius=8, outline=(245, 158, 11, 255), width=5, fill=(245, 158, 11, 28))
            bx, by = badge_xy
            draw.rounded_rectangle([(bx, by), (bx + 510, by + 84)], radius=12, fill=(15, 23, 42, 240), outline=(52, 211, 153, 255), width=2)
            draw.text((bx + 18, by + 12), title, fill=(255, 255, 255, 255), font=FONT_CALLOUT_T)
            draw.text((bx + 18, by + 46), sub, fill=(203, 213, 225, 255), font=FONT_CALLOUT_S)

        if p < 0.28:
            draw_callout([(6, 104), (1914, 276)], (690, 294), "1. Le Ruban (Ribbon)", "Tous vos outils classés par onglets (Accueil, Insertion, Formules...)")
        elif p < 0.44:
            draw_callout([(8, 282), (146, 322)], (170, 280), "2. La Zone Nom", "Affiche l'adresse exacte de la cellule active (ex. A1, B2)")
        elif p < 0.62:
            draw_callout([(164, 282), (1905, 322)], (690, 342), "3. La Barre de formule (fx)", "Permet de voir et modifier le contenu ou la formule")
        elif p < 0.76:
            draw_callout([(36, 324), (1900, 356)], (690, 376), "4. Les Colonnes (A, B, C...)", "Identifiées par des lettres en haut de la feuille")
        elif p < 0.86:
            draw_callout([(4, 354), (44, 960)], (80, 460), "5. Les Lignes (1, 2, 3...)", "Identifiées par des chiffres sur la gauche")
        else:
            draw_callout([(128, 384), (255, 424)], (280, 372), "6. La Cellule B2", "Intersection de la colonne B et de la ligne 2")

    # Scene 3: Keyboard shortcut badges at end
    elif idx == 2:
        if 0.78 <= p < 0.90:
            draw.rounded_rectangle([(1260, 860), (1860, 926)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
            draw.text((1286, 879), "Entrée ↵  —  Valider et descendre", fill=(74, 222, 128, 255), font=FONT_CALLOUT_T)
        elif p >= 0.90:
            draw.rounded_rectangle([(1220, 860), (1860, 926)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
            draw.text((1246, 879), "Tab ⇥  —  Passer à la colonne suivante", fill=(74, 222, 128, 255), font=FONT_CALLOUT_T)

    # Scene 5: Formula helper badge (FR vs EN Excel)
    elif idx == 4 and p >= 0.72:
        draw.rounded_rectangle([(1140, 855), (1860, 928)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
        draw.text((1166, 876), "Excel FR : =SOMME(D2:D5)   |   Excel EN : =SUM(D2:D5)", fill=(248, 250, 252, 255), font=FONT_BADGE)

    # Scene 6: Formula helper badge (FR vs EN Excel)
    elif idx == 5:
        if p < 0.34:
            draw.rounded_rectangle([(1090, 855), (1860, 928)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
            draw.text((1116, 876), "Excel FR : =MOYENNE(D2:D5)  |  Excel EN : =AVERAGE(D2:D5)", fill=(248, 250, 252, 255), font=FONT_BADGE)
        elif p >= 0.45:
            draw.rounded_rectangle([(980, 855), (1860, 928)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
            draw.text((1006, 876), 'FR : =SI(D2>=1000;"Objectif atteint";"À améliorer")  |  EN : =IF(...)', fill=(248, 250, 252, 255), font=FONT_BADGE)

    # Scene 8: Save badge + Outro recap
    elif idx == 7:
        if p < 0.45:
            draw.rounded_rectangle([(1170, 855), (1860, 928)], radius=14, fill=(15, 23, 42, 240), outline=(74, 222, 128, 255), width=2)
            draw.text((1198, 876), "Ctrl + S  —  Budget_Ventes_2026.xlsx enregistré ✓", fill=(74, 222, 128, 255), font=FONT_BADGE)
        else:
            alpha = int(236 * min(1.0, (p - 0.45) / 0.12))
            draw.rectangle([(0, 60), (1920, 1080)], fill=(6, 40, 26, alpha))
            if alpha > 80:
                draw.rounded_rectangle([(340, 210), (1580, 830)], radius=24, fill=(15, 23, 42, alpha), outline=(74, 222, 128, alpha), width=2)
                draw.text((520, 260), "Félicitations ! Bases maîtrisées", fill=(255, 255, 255, alpha), font=FONT_BIG_TITLE)
                draw.text((510, 355), "Fichier réel créé et enregistré : Budget_Ventes_2026.xlsx", fill=(134, 239, 172, alpha), font=FONT_BIG_SUB)
                items = [
                    "✓  Interface réelle d'Excel (Ruban, Zone Nom, Barre de formule)",
                    "✓  Saisie rapide et mise en forme professionnelle (€ & bordures)",
                    "✓  Formules automatiques (=B2*C2, SOMME/SUM, MOYENNE/AVERAGE, SI/IF)",
                    "✓  Graphique dynamique natif Excel relié aux données",
                    "✓  Enregistrement sécurisé au format standard .xlsx",
                ]
                iy = 445
                for it in items:
                    draw.text((420, iy), it, fill=(248, 250, 252, alpha), font=FONT_CALLOUT_T)
                    iy += 64

    # ---- Synchronized French Subtitle Pill (Bottom) ----
    if sub_text:
        lines = wrap_text(draw, sub_text, FONT_SUB, 1520)
        line_h = 34
        box_h = len(lines) * line_h + 26
        max_lw = max((draw.textbbox((0, 0), ln, font=FONT_SUB)[2] for ln in lines), default=400)
        box_w = max_lw + 56
        bx1 = (1920 - box_w) // 2
        by2 = 1058
        by1 = by2 - box_h
        draw.rounded_rectangle([(bx1, by1), (bx1 + box_w, by2)], radius=14, fill=(15, 23, 42, 232), outline=(255, 255, 255, 45), width=1)
        ty = by1 + 13
        for ln in lines:
            lw = draw.textbbox((0, 0), ln, font=FONT_SUB)[2]
            draw.text(((1920 - lw) // 2, ty), ln, fill=(255, 255, 255, 255), font=FONT_SUB)
            ty += line_h

    return canvas


def main():
    os.makedirs(PREVIEW_DIR, exist_ok=True)
    with open(MANIFEST_PATH, "r", encoding="utf-8") as f:
        manifest = json.load(f)

    fps = 25
    total_duration = manifest["total_duration"]
    total_frames = int(round(total_duration * fps))
    events = build_event_schedule(manifest)

    print("Launching real Microsoft Excel on PC...")
    ps_proc = subprocess.Popen(
        ["powershell", "-NoProfile", "-ExecutionPolicy", "Bypass", "-File", DRIVER_PS1],
        stdin=subprocess.PIPE,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
        text=True,
        encoding="utf-8",
    )

    ready_line = ""
    while True:
        line = ps_proc.stdout.readline()
        if not line:
            raise RuntimeError("Excel driver exited early: " + ps_proc.stderr.read())
        line = line.strip()
        if line.startswith("READY:"):
            ready_line = line
            break
    hwnd = int(ready_line.split(":")[1])
    print(f"Real Excel ready! HWND={hwnd}")
    time.sleep(1.2)

    def send_cmd(cmd: str):
        ps_proc.stdin.write(cmd + "\n")
        ps_proc.stdin.flush()
        while True:
            resp = ps_proc.stdout.readline().strip()
            if resp in ("OK", "BYE", ""):
                break
            if resp.startswith("ERR:"):
                print("  [Excel WARN]", resp)

    # Initial capture of live real Excel
    current_excel_img = capture_window(hwnd)

    ffmpeg = imageio_ffmpeg.get_ffmpeg_exe()
    ff_cmd = [
        ffmpeg, "-y",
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
        "-crf", "19",
        "-pix_fmt", "yuv420p",
        "-c:a", "copy",
        "-shortest",
        "-movflags", "+faststart",
        OUTPUT_MP4,
    ]
    print(f"Starting FFmpeg encoding ({total_frames} frames @ {fps} fps) -> {OUTPUT_MP4}")
    ff = subprocess.Popen(ff_cmd, stdin=subprocess.PIPE, stderr=subprocess.PIPE)

    ev_idx = 0
    t0 = time.time()
    saved_mid_preview = False
    excel_ver = 0
    last_cache_key = None
    cached_bytes = None

    try:
        for frame in range(total_frames):
            t = frame / fps
            dirty = False
            while ev_idx < len(events) and events[ev_idx][0] <= t:
                cmd = events[ev_idx][1]
                print(f"  [t={t:6.2f}s] Real Excel -> {cmd}", flush=True)
                send_cmd(cmd)
                ev_idx += 1
                dirty = True

            if dirty:
                time.sleep(0.22)
                current_excel_img = capture_window(hwnd)
                excel_ver += 1

            idx, sc, local_t, p, sub_text = get_scene_and_sub(manifest, t)
            # Re-render when second changes, excel changes, subtitle changes, or during fades (scene 0 / scene 7)
            in_fade = (idx == 0 and local_t >= sc["duration"] - 0.7) or (idx == 7 and 0.44 <= p <= 0.60)
            cache_key = (excel_ver, idx, int(t), sub_text, round(p, 2) if in_fade else int(p * 12))

            if cache_key != last_cache_key:
                out_im = render_frame(current_excel_img, manifest, t)
                if not saved_mid_preview and t >= manifest["scenes"][6]["start_time"] + manifest["scenes"][6]["audio_duration"] * 0.70:
                    out_im.save(os.path.join(PREVIEW_DIR, "real_excel_final_preview.png"))
                    saved_mid_preview = True
                cached_bytes = out_im.tobytes()
                last_cache_key = cache_key

            ff.stdin.write(cached_bytes)

            if frame % 500 == 0 or frame == total_frames - 1:
                pct = ((frame + 1) / total_frames) * 100
                print(f"Progress: {frame + 1}/{total_frames} ({pct:.1f}%) — {time.time() - t0:.1f}s elapsed", flush=True)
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
        ps_proc.wait(timeout=10)

    if ff.returncode != 0:
        print("FFmpeg error:\n", ff_err[-1500:])
        raise SystemExit(ff.returncode)

    mb = os.path.getsize(OUTPUT_MP4) / (1024 * 1024)
    print(f"DONE! Real-Excel Video: {OUTPUT_MP4} ({mb:.2f} MB)")
    print(f"Real Excel Workbook saved: {OUTPUT_XLSX} (exists={os.path.exists(OUTPUT_XLSX)})")


if __name__ == "__main__":
    main()

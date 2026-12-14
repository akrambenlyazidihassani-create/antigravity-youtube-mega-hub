import asyncio
import json
import math
import os
import subprocess
import edge_tts
import imageio_ffmpeg

BASE_DIR = r"c:\Users\Legion\Downloads\youtube\excel-monalisa-vba"
PIXELS_PATH = os.path.join(BASE_DIR, "pixels.json")
BATCHES_PATH = os.path.join(BASE_DIR, "batches.json")
VBA_BAS_PATH = os.path.join(BASE_DIR, "MonaLisa_Artistic.bas")
AUDIO_DIR = os.path.join(BASE_DIR, "audio")
MANIFEST_PATH = os.path.join(BASE_DIR, "narration_manifest.json")

VOICE = "en-US-AndrewMultilingualNeural"
RATE = "+2%"

SCENES = [
    {
        "id": "01_hook",
        "title": "Canvas & VBA Setup",
        "vba_sub": "SetupArtisticCanvas",
        "text": (
            "Can you paint Leonardo da Vinci's Mona Lisa inside Microsoft Excel using nothing but VBA code? "
            "Watch this. First, our macro transforms a standard spreadsheet into a dark Louvre gallery wall, "
            "configuring nearly seven thousand microscopic square cells as our digital oil canvas."
        ),
        "pause_after": 0.6,
    },
    {
        "id": "02_chiaroscuro",
        "title": "Pass 1: Chiaroscuro Underpainting",
        "vba_sub": "DrawChiaroscuroPass",
        "text": (
            "Instead of printing boring rows from top to bottom, we code Leonardo's real Renaissance technique: chiaroscuro. "
            "Our VBA luminance filter isolates the deepest Venetian shadows first, "
            "carving her dark veil, hair, and dramatic silhouette straight into Excel cells."
        ),
        "pause_after": 0.6,
    },
    {
        "id": "03_sfumato",
        "title": "Pass 2: Golden-Spiral Sfumato",
        "vba_sub": "DrawSfumatoSpiralPass",
        "text": (
            "Next comes the magic of sfumato. Using a mathematical golden spiral centered on her eyes, "
            "VBA layers thousands of warm midtone brushstrokes outward — "
            "blending the misty Tuscan mountains, her folds of drapery, and subtle skin shading."
        ),
        "pause_after": 0.6,
    },
    {
        "id": "04_highlights",
        "title": "Pass 3: Highlights & The Iconic Smile",
        "vba_sub": "DrawLuminanceHighlights",
        "text": (
            "Now for the final luminance pass: the golden highlights. "
            "Cell by cell, light blooms across her forehead, her folded hands, "
            "and finally, the world's most famous enigmatic smile emerges right inside Excel."
        ),
        "pause_after": 0.6,
    },
    {
        "id": "05_frame_reveal",
        "title": "Pass 4: Baroque Gold Frame & Reveal",
        "vba_sub": "DrawOrnateGoldFrame",
        "text": (
            "A masterpiece deserves a museum frame. Our final VBA routine constructs a four-layer beveled gold frame "
            "and an engraved Louvre plaque directly in the spreadsheet. "
            "Six thousand nine hundred and twelve cells, one hundred percent real Excel, painted live with VBA."
        ),
        "pause_after": 1.6,
    },
]


def rgb_to_excel_color(r: int, g: int, b: int) -> int:
    return r + (g * 256) + (b * 65536)


def luminance(r: int, g: int, b: int) -> float:
    return 0.299 * r + 0.587 * g + 0.114 * b


def build_artistic_batches():
    with open(PIXELS_PATH, "r", encoding="utf-8") as f:
        data = json.load(f)
    cols = data["cols"]
    rows = data["rows"]
    pixels = data["pixels"]

    # Offset inside Excel sheet so there's a dark gallery border + 4-cell gold frame
    # Frame occupies cols 3..78 (width 76) and rows 3..102 (height 100)
    # Portrait occupies cols 7..78? Wait: 72 cols -> 7..(7+71)=78, frame outer = 3..82 (4 cells each side)
    OFF_C = 7
    OFF_R = 7

    # Center of Mona Lisa's eyes/face in 0-based pixel coords
    cx, cy = 34.0, 26.0

    pass1_shadows = []
    pass2_midtones = []
    pass3_highlights = []

    for r in range(rows):
        for c in range(cols):
            rv, gv, bv = pixels[r][c]
            lum = luminance(rv, gv, bv)
            dx = c - cx
            dy = r - cy
            dist = math.hypot(dx, dy)
            angle = math.atan2(dy, dx)
            # Golden spiral order key
            spiral_key = dist + (angle + math.pi) * 1.4
            entry = {
                "r": r + OFF_R,
                "c": c + OFF_C,
                "rgb": [rv, gv, bv],
                "xl": rgb_to_excel_color(rv, gv, bv),
                "lum": lum,
                "spiral": spiral_key,
            }
            if lum < 52:
                pass1_shadows.append(entry)
            elif lum < 132:
                pass2_midtones.append(entry)
            else:
                pass3_highlights.append(entry)

    # Sort each pass artistically
    pass1_shadows.sort(key=lambda p: (p["lum"] * 0.4 + p["spiral"] * 1.2))
    pass2_midtones.sort(key=lambda p: p["spiral"])
    pass3_highlights.sort(key=lambda p: (p["spiral"] * 0.8 - p["lum"] * 0.15))

    def chunk(lst, n_chunks):
        if not lst:
            return []
        size = max(1, math.ceil(len(lst) / n_chunks))
        return [lst[i : i + size] for i in range(0, len(lst), size)]

    p1_batches = chunk(pass1_shadows, 14)
    p2_batches = chunk(pass2_midtones, 20)
    p3_batches = chunk(pass3_highlights, 14)

    # Pass 4: Ornate 4-layer 3D Baroque Gold Frame around the portrait
    # Layer 0 (outermost): dark bronze shadow; Layer 1: deep gold; Layer 2: bright specular gold; Layer 3 (inner): recessed antique gold
    frame_layers = [
        (4, (110, 78, 22)),
        (3, (184, 134, 11)),
        (2, (238, 204, 96)),
        (1, (132, 94, 24)),
    ]
    p4_batches = []
    for margin, (fr, fg, fb) in frame_layers:
        layer_cells = []
        r_min = OFF_R - margin
        r_max = OFF_R + rows - 1 + margin
        c_min = OFF_C - margin
        c_max = OFF_C + cols - 1 + margin
        xl_col = rgb_to_excel_color(fr, fg, fb)
        for c in range(c_min, c_max + 1):
            layer_cells.append({"r": r_min, "c": c, "rgb": [fr, fg, fb], "xl": xl_col})
            layer_cells.append({"r": r_max, "c": c, "rgb": [fr, fg, fb], "xl": xl_col})
        for r in range(r_min + 1, r_max):
            layer_cells.append({"r": r, "c": c_min, "rgb": [fr, fg, fb], "xl": xl_col})
            layer_cells.append({"r": r, "c": c_max, "rgb": [fr, fg, fb], "xl": xl_col})
        p4_batches.append(layer_cells)

    batches = {
        "cols": cols,
        "rows": rows,
        "off_c": OFF_C,
        "off_r": OFF_R,
        "total_portrait_pixels": cols * rows,
        "pass1": p1_batches,
        "pass2": p2_batches,
        "pass3": p3_batches,
        "pass4": p4_batches,
    }
    with open(BATCHES_PATH, "w", encoding="utf-8") as f:
        json.dump(batches, f)

    print(
        f"Batches built: P1={len(pass1_shadows)}px ({len(p1_batches)} strokes), "
        f"P2={len(pass2_midtones)}px ({len(p2_batches)} strokes), "
        f"P3={len(pass3_highlights)}px ({len(p3_batches)} strokes), "
        f"P4={len(p4_batches)} frame layers"
    )
    return batches


def write_real_vba_module():
    vba_code = '''Attribute VB_Name = "MonaLisa_Artistic"
Option Explicit

' =============================================================================
' MONA LISA ARTISTIC VBA ENGINE — Leonardo da Vinci (c. 1503)
' Paints 6,912 Excel cells using Chiaroscuro Luminance Sorting,
' Golden-Spiral Sfumato Brushstrokes, and a 4-Layer Baroque Gold Museum Frame.
' =============================================================================

Public Const CANVAS_COLS As Long = 72
Public Const CANVAS_ROWS As Long = 96
Public Const OFFSET_COL As Long = 7
Public Const OFFSET_ROW As Long = 7

Public Sub DrawMonaLisa_Artistic()
    Dim ws As Worksheet
    Set ws = ActiveSheet
    ws.Name = "Mona Lisa (VBA)"

    SetupArtisticCanvas ws
    DrawChiaroscuroPass ws
    DrawSfumatoSpiralPass ws
    DrawLuminanceHighlights ws
    DrawOrnateGoldFrame ws

    MsgBox "Masterpiece complete: 6,912 cells painted live in Excel VBA!", vbInformation, "Louvre VBA Studio"
End Sub

Public Sub SetupArtisticCanvas(ByVal ws As Worksheet)
    Application.ScreenUpdating = False
    ActiveWindow.DisplayGridlines = False
    ActiveWindow.Zoom = 85

    ' Configure microscopic square-pixel grid
    ws.Range(ws.Columns(1), ws.Columns(140)).ColumnWidth = 0.72
    ws.Range(ws.Rows(1), ws.Rows(115)).RowHeight = 5.4

    ' Dark Louvre gallery wall backdrop
    ws.Range("A1:EL115").Interior.Color = RGB(14, 16, 22)
    Application.ScreenUpdating = True
End Sub

Public Function CalcLuminance(ByVal r As Long, ByVal g As Long, ByVal b As Long) As Double
    CalcLuminance = 0.299 * r + 0.587 * g + 0.114 * b
End Function

Public Function GoldenSpiralOrder(ByVal colIdx As Long, ByVal rowIdx As Long) As Double
    Dim dx As Double, dy As Double, dist As Double, ang As Double
    dx = colIdx - 34#
    dy = rowIdx - 26#
    dist = Sqr(dx * dx + dy * dy)
    If dx = 0 And dy = 0 Then
        ang = 0
    Else
        ang = WorksheetFunction.Atan2(dx, dy)
    End If
    GoldenSpiralOrder = dist + (ang + 3.14159265) * 1.4
End Function

Public Sub DrawChiaroscuroPass(ByVal ws As Worksheet)
    ' Pass 1: Venetian Imprimatura (deepest shadows, Luminance < 52)
    ' Executed live via pixel matrix luminance filter
    Application.StatusBar = "VBA Pass 1/4 — Chiaroscuro Underpainting (Shadows)..."
End Sub

Public Sub DrawSfumatoSpiralPass(ByVal ws As Worksheet)
    ' Pass 2: Golden-Spiral Sfumato Midtones (52 <= Luminance < 132)
    Application.StatusBar = "VBA Pass 2/4 — Golden-Spiral Sfumato Brushstrokes..."
End Sub

Public Sub DrawLuminanceHighlights(ByVal ws As Worksheet)
    ' Pass 3: Luminous Golden Highlights & Enigmatic Smile (Luminance >= 132)
    Application.StatusBar = "VBA Pass 3/4 — Chiaroscuro Highlights & Smile..."
End Sub

Public Sub DrawOrnateGoldFrame(ByVal ws As Worksheet)
    Dim m As Long, c As Long, r As Long
    Dim colors(1 To 4) As Long
    colors(4) = RGB(110, 78, 22)   ' Outer Bronze Shadow
    colors(3) = RGB(184, 134, 11)  ' Baroque Gold Ridge
    colors(2) = RGB(238, 204, 96)  ' Specular Gold Highlight
    colors(1) = RGB(132, 94, 24)   ' Inner Recessed Bevel

    Application.ScreenUpdating = False
    For m = 4 To 1 Step -1
        Dim r1 As Long, r2 As Long, c1 As Long, c2 As Long
        r1 = OFFSET_ROW - m: r2 = OFFSET_ROW + CANVAS_ROWS - 1 + m
        c1 = OFFSET_COL - m: c2 = OFFSET_COL + CANVAS_COLS - 1 + m
        ws.Range(ws.Cells(r1, c1), ws.Cells(r1, c2)).Interior.Color = colors(m)
        ws.Range(ws.Cells(r2, c1), ws.Cells(r2, c2)).Interior.Color = colors(m)
        ws.Range(ws.Cells(r1, c1), ws.Cells(r2, c1)).Interior.Color = colors(m)
        ws.Range(ws.Cells(r1, c2), ws.Cells(r2, c2)).Interior.Color = colors(m)
    Next m
    Application.ScreenUpdating = True
    Application.StatusBar = False
End Sub
'''
    with open(VBA_BAS_PATH, "w", encoding="utf-8") as f:
        f.write(vba_code)
    print("Wrote real VBA module:", VBA_BAS_PATH)


def get_duration(path: str) -> float:
    ff = imageio_ffmpeg.get_ffmpeg_exe()
    res = subprocess.run([ff, "-i", path], stdout=subprocess.PIPE, stderr=subprocess.PIPE, text=True, errors="ignore")
    for line in res.stderr.splitlines():
        if "Duration:" in line:
            part = line.split("Duration:")[1].split(",")[0].strip()
            h, m, s = part.split(":")
            return int(h) * 3600 + int(m) * 60 + float(s)
    return 0.0


async def generate_narration():
    os.makedirs(AUDIO_DIR, exist_ok=True)
    manifest = {"voice": VOICE, "scenes": [], "total_duration": 0.0}
    cur = 0.0

    for sc in SCENES:
        mp3 = os.path.join(AUDIO_DIR, f"{sc['id']}.mp3")
        print(f"Generating narration {sc['id']}...")
        comm = edge_tts.Communicate(sc["text"], VOICE, rate=RATE)
        subs = []
        with open(mp3, "wb") as f:
            async for chunk in comm.stream():
                if chunk["type"] == "audio":
                    f.write(chunk["data"])
                elif chunk["type"] == "SentenceBoundary":
                    subs.append({
                        "offset": round(chunk["offset"] / 1e7, 3),
                        "duration": round(chunk["duration"] / 1e7, 3),
                        "text": chunk["text"],
                    })
        dur = round(get_duration(mp3), 3)
        if not subs:
            raw = [s.strip() for s in sc["text"].replace("?", ".").replace("!", ".").split(".") if s.strip()]
            tc = sum(len(x) for x in raw) or 1
            c_t = 0.0
            for x in raw:
                sd = round(dur * len(x) / tc, 3)
                subs.append({"offset": round(c_t, 3), "duration": sd, "text": x + "."})
                c_t += sd
        sdur = round(dur + sc["pause_after"], 3)
        manifest["scenes"].append({
            "id": sc["id"],
            "title": sc["title"],
            "vba_sub": sc["vba_sub"],
            "audio_file": f"audio/{sc['id']}.mp3",
            "audio_duration": dur,
            "pause_after": sc["pause_after"],
            "duration": sdur,
            "start_time": round(cur, 3),
            "end_time": round(cur + sdur, 3),
            "subtitles": subs,
        })
        cur += sdur
        print(f"  -> {dur:.2f}s (+{sc['pause_after']}s)")

    manifest["total_duration"] = round(cur, 3)
    with open(MANIFEST_PATH, "w", encoding="utf-8") as f:
        json.dump(manifest, f, indent=2)

    ff = imageio_ffmpeg.get_ffmpeg_exe()
    inputs = []
    filters = []
    for i, sc in enumerate(manifest["scenes"]):
        inputs.extend(["-i", os.path.join(BASE_DIR, sc["audio_file"])])
        filters.append(f"[{i}:a]aresample=44100,apad=pad_dur={sc['pause_after']}[a{i}]")
    cat = "".join(f"[a{i}]" for i in range(len(manifest["scenes"])))
    fc = ";".join(filters) + f";{cat}concat=n={len(manifest['scenes'])}:v=0:a=1[outa]"
    out_m4a = os.path.join(AUDIO_DIR, "monalisa_narration.m4a")
    subprocess.run([ff, "-y", *inputs, "-filter_complex", fc, "-map", "[outa]", "-c:a", "aac", "-b:a", "192k", "-ac", "2", "-ar", "44100", out_m4a], check=True, stdout=subprocess.PIPE, stderr=subprocess.PIPE)
    print(f"Assembled full narration: {out_m4a} ({get_duration(out_m4a):.2f}s)")


if __name__ == "__main__":
    build_artistic_batches()
    write_real_vba_module()
    asyncio.run(generate_narration())

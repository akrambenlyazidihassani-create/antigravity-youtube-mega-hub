"""
Local dual-stack server for Fourier Epicycles Studio.
Serves static files + /api/portrait?wiki=<slug> + /api/portrait-svg?wiki=<slug>&detail=<76>
which automatically crops the face and extracts clean XDoG single-line facial contours
(eyes, brows, nose, mouth, jawline, hair) for all 500 famous personalities.
"""
import http.server
import io
import json
import math
import os
import re
import shutil
import socket
import subprocess
import threading
import urllib.parse
import urllib.request

import numpy as np
from PIL import Image
from scipy import ndimage

PORT = 8787
ROOT_DIR = os.path.dirname(os.path.abspath(__file__))
CACHE_DIR = os.path.join(ROOT_DIR, "cache", "portraits")
os.makedirs(CACHE_DIR, exist_ok=True)

HEADERS = {"User-Agent": "FourierEpicyclesStudio/1.0 (https://localhost)"}


def find_ffmpeg():
    exe = shutil.which("ffmpeg")
    if exe:
        return exe
    # Check workspace ffmpeg-static binaries first
    workspace_root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
    ws_candidates = [
        os.path.join(workspace_root, "image-to-music-studio", "node_modules", "ffmpeg-static", "ffmpeg.exe"),
        os.path.join(workspace_root, "math-geometry-dash-studio", "node_modules", "ffmpeg-static", "ffmpeg.exe"),
    ]
    for c in ws_candidates:
        if os.path.exists(c):
            return c
    local_app = os.environ.get("LOCALAPPDATA", "")
    capcut_apps = os.path.join(local_app, "CapCut", "Apps")
    if os.path.isdir(capcut_apps):
        for ver in sorted(os.listdir(capcut_apps), reverse=True):
            cand = os.path.join(capcut_apps, ver, "ffmpeg.exe")
            if os.path.exists(cand):
                return cand
    return None


def safe_subpath(folder_name: str):
    cleaned = re.sub(r"[^a-zA-Z0-9_\-/\\]", "_", (folder_name or "exports").strip())
    parts = [p for p in re.split(r"[/\\]+", cleaned) if p and p not in (".", "..")]
    if not parts:
        parts = ["exports"]
    out_dir = os.path.abspath(os.path.join(ROOT_DIR, *parts))
    if not out_dir.startswith(os.path.abspath(ROOT_DIR)):
        out_dir = os.path.join(ROOT_DIR, "exports")
    os.makedirs(out_dir, exist_ok=True)
    return out_dir


def fetch_wiki_portrait(slug: str):
    safe = re.sub(r"[^a-zA-Z0-9_-]", "_", slug)[:100]
    cache_path = os.path.join(CACHE_DIR, f"{safe}.img")
    meta_path = os.path.join(CACHE_DIR, f"{safe}.ctype")

    if os.path.exists(cache_path) and os.path.exists(meta_path):
        with open(cache_path, "rb") as f:
            data = f.read()
        with open(meta_path, "r", encoding="utf-8") as f:
            ctype = f.read().strip() or "image/jpeg"
        return data, ctype

    summary_url = f"https://en.wikipedia.org/api/rest_v1/page/summary/{slug}"
    req = urllib.request.Request(summary_url, headers=HEADERS)
    with urllib.request.urlopen(req, timeout=15) as resp:
        summary = json.loads(resp.read().decode("utf-8"))

    img_url = (summary.get("thumbnail") or {}).get("source") or (summary.get("originalimage") or {}).get("source")
    if not img_url:
        raise ValueError(f"Aucune image Wikipedia trouvée pour {slug}")

    img_req = urllib.request.Request(img_url, headers=HEADERS)
    with urllib.request.urlopen(img_req, timeout=20) as img_resp:
        data = img_resp.read()
        ctype = img_resp.headers.get("Content-Type", "image/jpeg").split(";")[0].strip()

    with open(cache_path, "wb") as f:
        f.write(data)
    with open(meta_path, "w", encoding="utf-8") as f:
        f.write(ctype)

    return data, ctype


def zhang_suen_thinning(bw):
    img = bw.astype(np.uint8).copy()
    h, w = img.shape
    changed = True
    while changed:
        changed = False
        for step in (0, 1):
            p2 = img[0:h-2, 1:w-1]; p3 = img[0:h-2, 2:w]; p4 = img[1:h-1, 2:w]
            p5 = img[2:h,   2:w];   p6 = img[2:h,   1:w-1]; p7 = img[2:h, 0:w-2]
            p8 = img[1:h-1, 0:w-2]; p9 = img[0:h-2, 0:w-2]; p1 = img[1:h-1, 1:w-1]
            N = p2 + p3 + p4 + p5 + p6 + p7 + p8 + p9
            S = ((p2 == 0) & (p3 == 1)).astype(np.uint8) + ((p3 == 0) & (p4 == 1)).astype(np.uint8) + \
                ((p4 == 0) & (p5 == 1)).astype(np.uint8) + ((p5 == 0) & (p6 == 1)).astype(np.uint8) + \
                ((p6 == 0) & (p7 == 1)).astype(np.uint8) + ((p7 == 0) & (p8 == 1)).astype(np.uint8) + \
                ((p8 == 0) & (p9 == 1)).astype(np.uint8) + ((p9 == 0) & (p2 == 1)).astype(np.uint8)
            if step == 0:
                m = (p1 == 1) & (N >= 2) & (N <= 6) & (S == 1) & ((p2 * p4 * p6) == 0) & ((p4 * p6 * p8) == 0)
            else:
                m = (p1 == 1) & (N >= 2) & (N <= 6) & (S == 1) & ((p2 * p4 * p8) == 0) & ((p2 * p6 * p8) == 0)
            if np.any(m):
                img[1:h-1, 1:w-1][m] = 0
                changed = True
    return img


def detect_face_crop(rgb_im):
    w, h = rgb_im.size
    arr = np.array(rgb_im, dtype=np.float32)
    r, g, b = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2]
    sat = np.max(arr, axis=2) - np.min(arr, axis=2)
    is_color = np.mean(sat) > 12.0

    if is_color:
        cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b
        cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b
        y_luma = 0.299 * r + 0.587 * g + 0.114 * b
        skin = (cb >= 77) & (cb <= 127) & (cr >= 133) & (cr <= 175) & (y_luma >= 45)
        skin[int(h * 0.62):, :] = False
        skin[:, :int(w * 0.10)] = False
        skin[:, int(w * 0.90):] = False
        lbl, num = ndimage.label(skin)
        if num > 0:
            sizes = ndimage.sum(skin, lbl, range(1, num + 1))
            best = int(np.argmax(sizes)) + 1
            if sizes[best - 1] > (w * h * 0.015):
                ys, xs = np.where(lbl == best)
                fx0, fx1 = int(xs.min()), int(xs.max())
                fy0, fy1 = int(ys.min()), int(ys.max())
                fw, fh = max(fx1 - fx0, 20), max(fy1 - fy0, 20)
                cx = (fx0 + fx1) / 2
                box_w = fw * 1.48
                x0 = max(0, int(cx - box_w * 0.5))
                x1 = min(w, int(cx + box_w * 0.5))
                y0 = max(0, int(fy0 - fh * 0.48))
                y1 = min(h, int(fy1 + fh * 0.08))
                if (x1 - x0) > 40 and (y1 - y0) > 40:
                    return rgb_im.crop((x0, y0, x1, y1))

    return rgb_im.crop((int(w * 0.06), int(h * 0.04), int(w * 0.94), int(h * 0.72)))


def rdp(pts, eps):
    if len(pts) < 3:
        return pts
    ax, ay = pts[0]; bx, by = pts[-1]
    dx, dy = bx - ax, by - ay
    denom = math.hypot(dx, dy)
    max_d, idx = -1.0, 0
    for i in range(1, len(pts) - 1):
        px, py = pts[i]
        d = math.hypot(px - ax, py - ay) if denom < 1e-12 else abs(dy*px - dx*py + bx*ay - by*ax) / denom
        if d > max_d:
            max_d, idx = d, i
    if max_d > eps:
        return rdp(pts[:idx+1], eps)[:-1] + rdp(pts[idx:], eps)
    return [pts[0], pts[-1]]


def extract_face_svg(slug: str, detail_pct: int = 76):
    detail_pct = max(65, min(88, int(detail_pct)))
    safe = re.sub(r"[^a-zA-Z0-9_-]", "_", slug)[:100]
    svg_cache = os.path.join(CACHE_DIR, f"{safe}_d{detail_pct}.svg")
    if os.path.exists(svg_cache):
        with open(svg_cache, "r", encoding="utf-8") as f:
            return f.read()

    raw_bytes, _ = fetch_wiki_portrait(slug)
    rgb_im = Image.open(io.BytesIO(raw_bytes)).convert("RGB")
    face = detect_face_crop(rgb_im)

    scale = 260.0 / max(face.size)
    nw, nh = max(64, int(face.size[0] * scale)), max(64, int(face.size[1] * scale))
    gray = np.array(face.convert("L").resize((nw, nh), Image.Resampling.LANCZOS), dtype=np.float64)

    p2, p98 = np.percentile(gray, [2, 98])
    gray = np.clip((gray - p2) / max(p98 - p2, 1.0), 0.0, 1.0) * 255.0

    g1 = ndimage.gaussian_filter(gray, sigma=1.1)
    g2 = ndimage.gaussian_filter(gray, sigma=2.4)
    dark_valleys = np.clip(g2 - g1, 0, None)
    gx = ndimage.sobel(g1, axis=1)
    gy = ndimage.sobel(g1, axis=0)
    sobel = np.hypot(gx, gy)

    v_norm = dark_valleys / (np.percentile(dark_valleys, 99) + 1e-6)
    s_norm = sobel / (np.percentile(sobel, 99) + 1e-6)

    yy, xx = np.mgrid[0:nh, 0:nw]
    ex = (xx - nw * 0.5) / (nw * 0.44)
    ey = (yy - nh * 0.5) / (nh * 0.46)
    r2 = ex * ex + ey * ey
    center_w = np.exp(-r2 * 1.6)
    vignette = np.clip(1.38 - r2, 0.0, 1.0)

    combined = ((0.72 * center_w + 0.35 * (1 - center_w)) * v_norm +
                (0.35 * center_w + 0.65 * (1 - center_w)) * s_norm) * vignette
    combined[:4, :] = 0; combined[-4:, :] = 0; combined[:, :4] = 0; combined[:, -4:] = 0

    nz = combined[combined > 0.04]
    thr = np.percentile(nz, detail_pct) if len(nz) > 100 else 0.22
    bw = combined >= thr
    bw = ndimage.binary_closing(bw, iterations=1)
    skel = zhang_suen_thinning(bw)

    ys, xs = np.where(skel > 0)
    pts = list(zip(xs.tolist(), ys.tolist()))
    if len(pts) < 20:
        raise ValueError("Contour du visage introuvable.")

    pt_to_idx = {p: i for i, p in enumerate(pts)}
    n = len(pts)
    adj = [[] for _ in range(n)]
    for i, (x, y) in enumerate(pts):
        for dy in (-1, 0, 1):
            for dx in (-1, 0, 1):
                if dx == 0 and dy == 0:
                    continue
                nb = pt_to_idx.get((x + dx, y + dy))
                if nb is not None:
                    adj[i].append(nb)

    comp_id = [-1] * n
    comps = []
    for i in range(n):
        if comp_id[i] != -1:
            continue
        q = [i]; comp_id[i] = len(comps); c = []
        while q:
            u = q.pop(); c.append(u)
            for v in adj[u]:
                if comp_id[v] == -1:
                    comp_id[v] = comp_id[i]; q.append(v)
        comps.append(c)

    comps = [c for c in comps if len(c) >= 12] or [max(comps, key=len)]
    comps.sort(key=len, reverse=True)
    comps = comps[:32]

    pts_arr = np.array(pts, dtype=np.float64)
    connected = list(comps[0])
    remaining = list(comps[1:])
    while remaining:
        m_pts = pts_arr[connected]
        best_dist = 1e18
        best_ci = 0; best_u = 0; best_v = 0
        for ci, c in enumerate(remaining):
            c_pts = pts_arr[c]
            d2 = np.sum((c_pts[:, None, :] - m_pts[None, :, :]) ** 2, axis=2)
            bi, bj = np.unravel_index(np.argmin(d2), d2.shape)
            if d2[bi, bj] < best_dist:
                best_dist = d2[bi, bj]; best_ci = ci; best_u = c[bi]; best_v = connected[bj]
        adj[best_u].append(best_v); adj[best_v].append(best_u)
        connected.extend(remaining.pop(best_ci))

    visited = [False] * n
    walk = []
    start = connected[0]
    stack = [(start, iter(adj[start]))]
    visited[start] = True
    walk.append(pts[start])
    while stack:
        u, it = stack[-1]
        nxt = None
        for v in it:
            if not visited[v]:
                nxt = v; break
        if nxt is not None:
            visited[nxt] = True; walk.append(pts[nxt]); stack.append((nxt, iter(adj[nxt])))
        else:
            stack.pop()
            if stack:
                walk.append(pts[stack[-1][0]])

    sm = walk
    for _ in range(2):
        m = len(sm)
        sm = [(0.25 * sm[(i - 1) % m][0] + 0.5 * sm[i][0] + 0.25 * sm[(i + 1) % m][0],
               0.25 * sm[(i - 1) % m][1] + 0.5 * sm[i][1] + 0.25 * sm[(i + 1) % m][1]) for i in range(m)]

    simp = rdp(sm, 0.9)
    xs_s = [p[0] for p in simp]; ys_s = [p[1] for p in simp]
    min_x, max_x = min(xs_s), max(xs_s); min_y, max_y = min(ys_s), max(ys_s)
    w_s = max(max_x - min_x, 1.0); h_s = max(max_y - min_y, 1.0)
    sc = 340.0 / max(w_s, h_s)
    ox = (400.0 - w_s * sc) / 2.0; oy = (400.0 - h_s * sc) / 2.0
    norm = [(ox + (x - min_x) * sc, oy + (y - min_y) * sc) for x, y in simp]

    path_d = f"M {norm[0][0]:.1f},{norm[0][1]:.1f} " + " ".join(f"L {x:.1f},{y:.1f}" for x, y in norm[1:]) + " Z"
    svg = f'<svg viewBox="0 0 400 400" xmlns="http://www.w3.org/2000/svg"><path d="{path_d}"/></svg>'
    with open(svg_cache, "w", encoding="utf-8") as f:
        f.write(svg)
    return svg


class StudioHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=ROOT_DIR, **kwargs)

    def do_GET(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path == "/api/portrait-svg":
            qs = urllib.parse.parse_qs(parsed.query)
            slug = (qs.get("wiki") or [""])[0].strip()
            detail = int((qs.get("detail") or ["76"])[0])
            if not slug:
                self.send_response(400); self.end_headers(); return
            try:
                svg = extract_face_svg(slug, detail).encode("utf-8")
                self.send_response(200)
                self.send_header("Content-Type", "image/svg+xml; charset=utf-8")
                self.send_header("Content-Length", str(len(svg)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(svg)
            except Exception as e:
                msg = str(e).encode("utf-8")
                self.send_response(502)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(msg)))
                self.end_headers()
                self.wfile.write(msg)
            return

        if parsed.path == "/api/portrait":
            qs = urllib.parse.parse_qs(parsed.query)
            slug = (qs.get("wiki") or [""])[0].strip()
            if not slug:
                self.send_response(400); self.end_headers(); return
            try:
                data, ctype = fetch_wiki_portrait(slug)
                self.send_response(200)
                self.send_header("Content-Type", ctype)
                self.send_header("Content-Length", str(len(data)))
                self.send_header("Cache-Control", "public, max-age=86400")
                self.send_header("Access-Control-Allow-Origin", "*")
                self.end_headers()
                self.wfile.write(data)
            except Exception as e:
                msg = str(e).encode("utf-8")
                self.send_response(502)
                self.send_header("Content-Type", "text/plain; charset=utf-8")
                self.send_header("Content-Length", str(len(msg)))
                self.end_headers()
                self.wfile.write(msg)
            return

        super().do_GET()

    def do_OPTIONS(self):
        self.send_response(204)
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.end_headers()

    def do_POST(self):
        parsed = urllib.parse.urlparse(self.path)
        if parsed.path != "/api/save-video":
            self.send_response(404)
            self.end_headers()
            return

        qs = urllib.parse.parse_qs(parsed.query)
        raw_name = (qs.get("filename") or ["fourier_video.webm"])[0]
        folder = (qs.get("folder") or ["exports"])[0]
        want_mp4 = (qs.get("mp4") or ["1"])[0] == "1"

        safe_name = re.sub(r"[^a-zA-Z0-9_.-]", "_", os.path.basename(raw_name))
        if not safe_name.lower().endswith(".webm"):
            safe_name += ".webm"

        out_dir = safe_subpath(folder)
        webm_path = os.path.join(out_dir, safe_name)

        try:
            length = int(self.headers.get("Content-Length", "0"))
            body = self.rfile.read(length)
            with open(webm_path, "wb") as f:
                f.write(body)

            final_path = webm_path
            converted_mp4 = False

            if want_mp4:
                ffmpeg = find_ffmpeg()
                if ffmpeg:
                    mp4_path = os.path.splitext(webm_path)[0] + ".mp4"
                    proc = subprocess.run(
                        [
                            ffmpeg, "-y", "-i", webm_path,
                            "-c:v", "libx264", "-preset", "fast", "-crf", "18",
                            "-pix_fmt", "yuv420p", "-r", "60", "-an",
                            "-movflags", "+faststart", mp4_path,
                        ],
                        stdout=subprocess.DEVNULL,
                        stderr=subprocess.DEVNULL,
                        timeout=120,
                    )
                    if proc.returncode == 0 and os.path.exists(mp4_path) and os.path.getsize(mp4_path) > 1000:
                        final_path = mp4_path
                        converted_mp4 = True
                        try:
                            os.remove(webm_path)
                        except OSError:
                            pass

            rel_path = os.path.relpath(final_path, ROOT_DIR).replace("\\", "/")
            resp_json = json.dumps({
                "ok": True,
                "savedPath": final_path,
                "relativePath": rel_path,
                "mp4": converted_mp4,
                "bytes": os.path.getsize(final_path),
            }).encode("utf-8")

            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(resp_json)))
            self.send_header("Access-Control-Allow-Origin", "*")
            self.end_headers()
            self.wfile.write(resp_json)
        except Exception as e:
            err = json.dumps({"ok": False, "error": str(e)}).encode("utf-8")
            self.send_response(500)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(err)))
            self.end_headers()
            self.wfile.write(err)

    def log_message(self, format, *args):
        pass


class DualStackHTTPServer(http.server.ThreadingHTTPServer):
    address_family = socket.AF_INET6


if __name__ == "__main__":
    servers = []
    try:
        s4 = http.server.ThreadingHTTPServer(("127.0.0.1", PORT), StudioHandler)
        servers.append(s4)
        threading.Thread(target=s4.serve_forever, daemon=True).start()
    except OSError as e:
        print("IPv4 bind warning:", e, flush=True)
    try:
        s6 = DualStackHTTPServer(("::1", PORT), StudioHandler)
        servers.append(s6)
        threading.Thread(target=s6.serve_forever, daemon=True).start()
    except OSError as e:
        print("IPv6 bind warning:", e, flush=True)

    print(f"Fourier Epicycles Studio running at http://localhost:{PORT}/ and http://127.0.0.1:{PORT}/", flush=True)
    try:
        threading.Event().wait()
    except KeyboardInterrupt:
        for s in servers:
            s.shutdown()

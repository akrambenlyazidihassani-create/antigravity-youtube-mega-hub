import glob
import mimetypes
import os
import re
import shutil
import subprocess
import threading
import uuid
import json
from datetime import datetime
from pathlib import Path
from typing import Dict, Any, List, Optional
from urllib.parse import urlparse

import uvicorn
import yt_dlp
from fastapi import FastAPI, File, Form, HTTPException, Request, UploadFile
from fastapi.responses import FileResponse, HTMLResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from audio_cover_generator import generate_audio_cover_video
from math_generator import PRESETS, THEMES, generate_math_video

BASE_DIR = Path(__file__).resolve().parent
DOWNLOADS_DIR = BASE_DIR / "downloads"
STATIC_DIR = BASE_DIR / "static"
UPLOADS_DIR = BASE_DIR / "uploads"
DOWNLOADS_DIR.mkdir(exist_ok=True)
STATIC_DIR.mkdir(exist_ok=True)
UPLOADS_DIR.mkdir(exist_ok=True)

ALLOWED_DOMAINS = (
    "youtube.com",
    "www.youtube.com",
    "m.youtube.com",
    "music.youtube.com",
    "gaming.youtube.com",
    "youtube-nocookie.com",
    "youtu.be",
    "tiktok.com",
    "www.tiktok.com",
    "m.tiktok.com",
    "vm.tiktok.com",
    "vt.tiktok.com",
    "lite.tiktok.com",
    "t.tiktok.com",
)


def get_ffmpeg_location() -> Optional[str]:
    system_ffmpeg = shutil.which("ffmpeg")
    if system_ffmpeg:
        return system_ffmpeg
    try:
        import imageio_ffmpeg

        return imageio_ffmpeg.get_ffmpeg_exe()
    except Exception:
        return None


FFMPEG_PATH = get_ffmpeg_location()

app = FastAPI(title="YouTube & TikTok Video Downloader")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

# ---------------------------------------------------------------------------
# Ring Escape tool (ball x rotating rings, muffled song -> UP on streaks -> drop)
# Front-end: built copy of image-to-music-studio served at /ring-escape/
# Renderer:  image-to-music-studio/export-video.mjs (Node + Puppeteer + ffmpeg)
# ---------------------------------------------------------------------------
RING_APP_DIR = BASE_DIR / "ring_escape_app"
RING_STUDIO_DIR = Path(
    os.environ.get("RING_ESCAPE_STUDIO", str(BASE_DIR.parent / "image-to-music-studio"))
).resolve()
RING_TMP_DIR = DOWNLOADS_DIR / ".ring_tmp"
RING_TMP_DIR.mkdir(exist_ok=True)
NODE_PATH = shutil.which("node")
SERVER_PORT = int(os.environ.get("CLIPVAULT_PORT", "8999"))

if RING_APP_DIR.is_dir():
    app.mount("/ring-escape", StaticFiles(directory=str(RING_APP_DIR), html=True), name="ring-escape")

jobs: Dict[str, Dict[str, Any]] = {}
jobs_lock = threading.Lock()


class InfoRequest(BaseModel):
    url: str


class DownloadRequest(BaseModel):
    url: str
    quality: str = "best"  # best, 1080p, 720p, 480p, audio_mp3


class GenerateRequest(BaseModel):
    title: str = "Net Change Theorem"
    expr: str = "2*t - 2"
    x_min: float = 0.0
    x_max: float = 3.0
    steps: List[str] = []
    aspect: str = "16:9"  # 16:9 or 9:16
    theme: str = "lavender"
    duration: float = 12.0


def detect_platform(url: str) -> str:
    raw = url.strip()
    if raw and not re.match(r"^https?://", raw, re.I):
        raw = "https://" + raw
    parsed = urlparse(raw)
    if parsed.scheme not in ("http", "https"):
        raise HTTPException(status_code=400, detail="URL must start with http:// or https://")
    host = (parsed.hostname or "").lower()
    if host not in ALLOWED_DOMAINS:
        raise HTTPException(
            status_code=400,
            detail="Only YouTube and TikTok URLs are supported.",
        )
    if "tiktok" in host:
        return "tiktok"
    return "youtube"


def format_duration(seconds: Optional[float]) -> str:
    if not seconds:
        return "0:00"
    total = int(seconds)
    h, rem = divmod(total, 3600)
    m, s = divmod(rem, 60)
    if h:
        return f"{h}:{m:02d}:{s:02d}"
    return f"{m}:{s:02d}"


def build_ydl_opts(quality: str, job_id: str) -> Dict[str, Any]:
    def progress_hook(d: Dict[str, Any]) -> None:
        status = d.get("status")
        with jobs_lock:
            job = jobs.get(job_id)
            if not job:
                return
            if status == "downloading":
                total = d.get("total_bytes") or d.get("total_bytes_estimate") or 0
                downloaded = d.get("downloaded_bytes") or 0
                percent = (downloaded / total * 100.0) if total else 0.0
                job["status"] = "downloading"
                job["percent"] = round(min(percent, 99.9), 1)
                job["speed"] = d.get("_speed_str", "").strip()
                job["eta"] = d.get("_eta_str", "").strip()
            elif status == "finished":
                job["status"] = "processing"
                job["percent"] = 99.0
                job["speed"] = ""
                job["eta"] = ""

    def postprocessor_hook(d: Dict[str, Any]) -> None:
        if d.get("status") == "finished":
            filepath = d.get("info_dict", {}).get("filepath")
            if filepath:
                with jobs_lock:
                    job = jobs.get(job_id)
                    if job:
                        job["filepath"] = filepath

    opts: Dict[str, Any] = {
        "outtmpl": str(DOWNLOADS_DIR / "%(title).120B [%(id)s].%(ext)s"),
        "restrictfilenames": False,
        "overwrites": True,
        "noplaylist": True,
        "quiet": True,
        "no_warnings": True,
        "progress_hooks": [progress_hook],
        "postprocessor_hooks": [postprocessor_hook],
    }

    if FFMPEG_PATH:
        opts["ffmpeg_location"] = FFMPEG_PATH

    if quality == "audio_mp3":
        opts["format"] = "bestaudio/best"
        if FFMPEG_PATH:
            opts["postprocessors"] = [
                {
                    "key": "FFmpegExtractAudio",
                    "preferredcodec": "mp3",
                    "preferredquality": "192",
                }
            ]
    elif quality == "1080p":
        opts["format"] = (
            "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/"
            "bestvideo[height<=1080]+bestaudio/best[height<=1080]/best"
        )
        opts["merge_output_format"] = "mp4"
    elif quality == "720p":
        opts["format"] = (
            "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/"
            "bestvideo[height<=720]+bestaudio/best[height<=720]/best"
        )
        opts["merge_output_format"] = "mp4"
    elif quality == "480p":
        opts["format"] = (
            "bestvideo[height<=480][ext=mp4]+bestaudio[ext=m4a]/"
            "bestvideo[height<=480]+bestaudio/best[height<=480]/best"
        )
        opts["merge_output_format"] = "mp4"
    else:
        opts["format"] = "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best"
        opts["merge_output_format"] = "mp4"

    return opts


def run_download_job(job_id: str, url: str, quality: str) -> None:
    try:
        opts = build_ydl_opts(quality, job_id)
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(url, download=True)
            prepared = ydl.prepare_filename(info)

        with jobs_lock:
            job = jobs[job_id]
            final_path = job.get("filepath") or prepared
            # Handle extension change after merge/audio extraction (escape [video_id] brackets!)
            if not os.path.exists(final_path):
                stem = Path(prepared).stem
                matches = sorted(
                    DOWNLOADS_DIR.glob(f"{glob.escape(stem)}.*"),
                    key=lambda p: p.stat().st_mtime,
                    reverse=True,
                )
                if matches:
                    final_path = str(matches[0])

            job["status"] = "done"
            job["percent"] = 100.0
            job["filename"] = Path(final_path).name
            job["title"] = info.get("title") or job["filename"]
    except Exception as exc:
        clean_err = re.sub(r"\x1b\[[0-9;]*m", "", str(exc))
        with jobs_lock:
            jobs[job_id]["status"] = "error"
            jobs[job_id]["error"] = clean_err


@app.get("/", response_class=HTMLResponse)
def index() -> HTMLResponse:
    html_file = STATIC_DIR / "index.html"
    return HTMLResponse(html_file.read_text(encoding="utf-8"))


@app.get("/api/health")
def health() -> Dict[str, Any]:
    return {
        "status": "ok",
        "ffmpeg": bool(FFMPEG_PATH),
        "downloads_dir": str(DOWNLOADS_DIR),
    }


@app.post("/api/info")
def fetch_info(req: InfoRequest) -> Dict[str, Any]:
    platform = detect_platform(req.url)
    opts = {
        "quiet": True,
        "no_warnings": True,
        "noplaylist": True,
        "skip_download": True,
    }
    try:
        with yt_dlp.YoutubeDL(opts) as ydl:
            info = ydl.extract_info(req.url.strip(), download=False)
    except Exception as exc:
        clean_err = re.sub(r"\x1b\[[0-9;]*m", "", str(exc))
        raise HTTPException(status_code=400, detail=f"Could not fetch video info: {clean_err}")

    return {
        "platform": platform,
        "id": info.get("id"),
        "title": info.get("title") or "Untitled Video",
        "uploader": info.get("uploader") or info.get("channel") or "Unknown",
        "duration": format_duration(info.get("duration")),
        "thumbnail": info.get("thumbnail"),
        "view_count": info.get("view_count"),
    }


@app.post("/api/download")
def start_download(req: DownloadRequest) -> Dict[str, Any]:
    platform = detect_platform(req.url)
    if req.quality not in ("best", "1080p", "720p", "480p", "audio_mp3"):
        raise HTTPException(status_code=400, detail="Invalid quality option.")

    job_id = uuid.uuid4().hex[:12]
    with jobs_lock:
        jobs[job_id] = {
            "job_id": job_id,
            "platform": platform,
            "url": req.url.strip(),
            "quality": req.quality,
            "status": "queued",
            "percent": 0.0,
            "speed": "",
            "eta": "",
            "filename": None,
            "filepath": None,
            "title": None,
            "error": None,
        }

    thread = threading.Thread(
        target=run_download_job,
        args=(job_id, req.url.strip(), req.quality),
        daemon=True,
    )
    thread.start()
    return {"job_id": job_id}


@app.get("/api/progress/{job_id}")
def get_progress(job_id: str) -> Dict[str, Any]:
    with jobs_lock:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        return {k: v for k, v in job.items() if k != "filepath"}


@app.get("/api/generator/presets")
def get_generator_presets() -> Dict[str, Any]:
    return {"presets": PRESETS, "themes": list(THEMES.keys())}


def run_generate_job(job_id: str, req: GenerateRequest) -> None:
    try:
        safe_title = re.sub(r'[<>:"/\\|?*]+', "", req.title).strip() or "Math_Explainer"
        safe_title = safe_title[:80]
        out_name = f"{safe_title} [{job_id[:6]}].mp4"
        out_path = DOWNLOADS_DIR / out_name

        def on_progress(pct: float) -> None:
            with jobs_lock:
                job = jobs.get(job_id)
                if job:
                    job["status"] = "rendering"
                    job["percent"] = pct

        with jobs_lock:
            jobs[job_id]["status"] = "rendering"

        generate_math_video(
            output_path=out_path,
            title=req.title.strip() or "Math Explainer",
            expr=req.expr,
            x_min=req.x_min,
            x_max=req.x_max,
            steps=req.steps,
            aspect=req.aspect,
            theme_name=req.theme,
            duration=max(4.0, min(30.0, req.duration)),
            fps=30,
            on_progress=on_progress,
        )

        with jobs_lock:
            jobs[job_id]["status"] = "done"
            jobs[job_id]["percent"] = 100.0
            jobs[job_id]["filename"] = out_name
            jobs[job_id]["title"] = req.title
    except Exception as exc:
        with jobs_lock:
            jobs[job_id]["status"] = "error"
            jobs[job_id]["error"] = str(exc)


@app.post("/api/generate")
def start_generate(req: GenerateRequest) -> Dict[str, Any]:
    job_id = uuid.uuid4().hex[:12]
    with jobs_lock:
        jobs[job_id] = {
            "job_id": job_id,
            "platform": "generator",
            "status": "queued",
            "percent": 0.0,
            "speed": "",
            "eta": "",
            "filename": None,
            "filepath": None,
            "title": req.title,
            "error": None,
        }
    thread = threading.Thread(target=run_generate_job, args=(job_id, req), daemon=True)
    thread.start()
    return {"job_id": job_id}


@app.get("/api/files")
def list_files() -> Dict[str, Any]:
    items = []
    for entry in sorted(DOWNLOADS_DIR.iterdir(), key=lambda p: p.stat().st_mtime, reverse=True):
        if entry.is_file() and not entry.name.endswith(".part") and not entry.name.startswith("."):
            stat = entry.stat()
            items.append(
                {
                    "name": entry.name,
                    "size_mb": round(stat.st_size / (1024 * 1024), 2),
                    "modified": datetime.fromtimestamp(stat.st_mtime).strftime("%Y-%m-%d %H:%M"),
                }
            )
    return {"files": items}


@app.get("/api/files/{filename}")
def download_file(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = (DOWNLOADS_DIR / safe_name).resolve()
    if not str(target).startswith(str(DOWNLOADS_DIR.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    return FileResponse(path=str(target), filename=safe_name, media_type="application/octet-stream")


@app.delete("/api/files/{filename}")
def delete_file(filename: str) -> Dict[str, Any]:
    safe_name = Path(filename).name
    target = (DOWNLOADS_DIR / safe_name).resolve()
    if not str(target).startswith(str(DOWNLOADS_DIR.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    target.unlink()
    return {"deleted": safe_name}


@app.get("/api/stream/{filename}")
def stream_file(filename: str) -> FileResponse:
    safe_name = Path(filename).name
    target = (DOWNLOADS_DIR / safe_name).resolve()
    if not str(target).startswith(str(DOWNLOADS_DIR.resolve())) or not target.is_file():
        raise HTTPException(status_code=404, detail="File not found.")
    media, _ = mimetypes.guess_type(target.name)
    return FileResponse(path=str(target), media_type=media or "application/octet-stream")


# ------------------------- Audio -> Math Cover API -------------------------


def run_audio_cover_job(
    job_id: str,
    audio_path: Path,
    cleanup_upload: bool,
    title: str,
    n_harmonics: int,
    style: str,
    aspect: str,
    theme: str,
    start_sec: float,
    max_duration: float,
) -> None:
    try:
        safe_title = re.sub(r'[<>:"/\\|?*]+', "", title).strip() or "Fourier_Audio_Cover"
        safe_title = safe_title[:80]
        out_name = f"{safe_title} [MathCover-{job_id[:6]}].mp4"
        out_path = DOWNLOADS_DIR / out_name

        def on_progress(pct: float, stage: str) -> None:
            with jobs_lock:
                job = jobs.get(job_id)
                if job:
                    job["status"] = "rendering"
                    job["percent"] = pct
                    job["stage"] = stage

        info = generate_audio_cover_video(
            audio_path=audio_path,
            output_path=out_path,
            title=title.strip() or "Fourier Audio Cover",
            n_harmonics=n_harmonics,
            style=style,
            aspect=aspect,
            theme_name=theme,
            start_sec=max(0.0, start_sec),
            max_duration=max(3.0, min(60.0, max_duration)),
            fps=30,
            on_progress=on_progress,
        )

        with jobs_lock:
            jobs[job_id]["status"] = "done"
            jobs[job_id]["percent"] = 100.0
            jobs[job_id]["filename"] = out_name
            jobs[job_id]["title"] = title
            jobs[job_id]["stage"] = f"Done • ~{info['bpm']} BPM • Root {info['dominant_note']}"
    except Exception as exc:
        with jobs_lock:
            jobs[job_id]["status"] = "error"
            jobs[job_id]["error"] = str(exc)
    finally:
        if cleanup_upload and audio_path.exists():
            try:
                audio_path.unlink()
            except OSError:
                pass


@app.post("/api/audio-cover/generate")
async def start_audio_cover(
    file: Optional[UploadFile] = File(None),
    existing_file: str = Form(""),
    title: str = Form(""),
    n_harmonics: int = Form(12),
    style: str = Form("math_synth"),
    aspect: str = Form("16:9"),
    theme: str = Form("paper"),
    start_sec: float = Form(0.0),
    max_duration: float = Form(15.0),
) -> Dict[str, Any]:
    job_id = uuid.uuid4().hex[:12]
    cleanup_upload = False

    if file is not None and file.filename:
        ext = Path(file.filename).suffix.lower() or ".mp3"
        if ext not in (".mp3", ".wav", ".m4a", ".ogg", ".flac", ".aac", ".mp4", ".webm"):
            raise HTTPException(status_code=400, detail="Unsupported format. Upload MP3, WAV, M4A, OGG, FLAC, or MP4.")
        audio_path = UPLOADS_DIR / f"{job_id}{ext}"
        content = await file.read()
        if not content:
            raise HTTPException(status_code=400, detail="Uploaded file is empty.")
        audio_path.write_bytes(content)
        cleanup_upload = True
        default_title = Path(file.filename).stem
    elif existing_file.strip():
        safe_name = Path(existing_file.strip()).name
        audio_path = (DOWNLOADS_DIR / safe_name).resolve()
        if not str(audio_path).startswith(str(DOWNLOADS_DIR.resolve())) or not audio_path.is_file():
            raise HTTPException(status_code=404, detail="Selected file not found in downloads.")
        default_title = audio_path.stem
    else:
        raise HTTPException(status_code=400, detail="Please upload an MP3/audio file or select one from downloads.")

    resolved_title = title.strip() or default_title
    with jobs_lock:
        jobs[job_id] = {
            "job_id": job_id,
            "platform": "audio_cover",
            "status": "queued",
            "percent": 0.0,
            "stage": "Queued...",
            "speed": "",
            "eta": "",
            "filename": None,
            "filepath": None,
            "title": resolved_title,
            "error": None,
        }

    thread = threading.Thread(
        target=run_audio_cover_job,
        args=(job_id, audio_path, cleanup_upload, resolved_title, n_harmonics, style, aspect, theme, start_sec, max_duration),
        daemon=True,
    )
    thread.start()
    return {"job_id": job_id}


# ----------------------------- Ring Escape API -----------------------------

@app.get("/api/rings/health")
def rings_health() -> Dict[str, Any]:
    return {
        "app_built": RING_APP_DIR.is_dir(),
        "studio_dir": str(RING_STUDIO_DIR),
        "exporter": (RING_STUDIO_DIR / "export-video.mjs").is_file(),
        "node": bool(NODE_PATH),
    }


@app.post("/api/rings/upload-wav")
async def rings_upload_wav(request: Request) -> Dict[str, Any]:
    data = await request.body()
    if not data or len(data) < 44:
        raise HTTPException(status_code=400, detail="Empty audio.")
    wav_path = RING_TMP_DIR / f"song-{uuid.uuid4().hex[:10]}.wav"
    wav_path.write_bytes(data)
    return {"wavPath": str(wav_path)}


def run_ring_export(job_id: str, bp_path: Path, out_path: Path, fps: int, wav_path: Optional[str]) -> None:
    args = [
        NODE_PATH or "node",
        str(RING_STUDIO_DIR / "export-video.mjs"),
        str(bp_path),
        "--fps", str(fps),
        "--url", f"http://127.0.0.1:{SERVER_PORT}/ring-escape/?render=1",
        "--out", str(out_path),
    ]
    if wav_path:
        args += ["--wav", wav_path]
    err_tail: List[str] = []
    try:
        proc = subprocess.Popen(
            args,
            cwd=str(RING_STUDIO_DIR),
            stdout=subprocess.PIPE,
            stderr=subprocess.STDOUT,
            text=True,
            encoding="utf-8",
            errors="replace",
        )
        assert proc.stdout is not None
        for line in proc.stdout:
            line = line.strip()
            m = re.match(r"^PROGRESS\s+(\d+)/(\d+)\s+(\d+)%", line)
            with jobs_lock:
                job = jobs.get(job_id)
                if job and m:
                    job["status"] = "rendering"
                    job["percent"] = float(m.group(3))
                    job["frameInfo"] = f"Frame {m.group(1)}/{m.group(2)}"
            if line and not m:
                err_tail = (err_tail + [line])[-12:]
        code = proc.wait()
        with jobs_lock:
            job = jobs[job_id]
            if code == 0 and out_path.is_file():
                job["status"] = "done"
                job["percent"] = 100.0
                job["filename"] = out_path.name
                job["frameInfo"] = "Ready"
            else:
                job["status"] = "error"
                job["error"] = "\n".join(err_tail)[-600:] or f"Exit code {code}"
    except Exception as exc:
        with jobs_lock:
            jobs[job_id]["status"] = "error"
            jobs[job_id]["error"] = str(exc)
    finally:
        try:
            bp_path.unlink()
        except OSError:
            pass
        if wav_path:
            try:
                Path(wav_path).unlink()
            except OSError:
                pass


@app.post("/api/rings/export-mp4")
async def rings_export(request: Request) -> Dict[str, Any]:
    if not (RING_STUDIO_DIR / "export-video.mjs").is_file():
        raise HTTPException(status_code=500, detail=f"Renderer not found in {RING_STUDIO_DIR}")
    if not NODE_PATH:
        raise HTTPException(status_code=500, detail="Node.js is required to render Ring Escape videos.")
    payload = await request.json()
    blueprint = payload.get("blueprint") or {}
    fps = int(payload.get("fps") or 60)
    fps = 60 if fps not in (30, 60) else fps
    wav_path = payload.get("wavPath")
    if wav_path:
        resolved = Path(wav_path).resolve()
        if not str(resolved).startswith(str(RING_TMP_DIR.resolve())) or not resolved.is_file():
            wav_path = None

    job_id = uuid.uuid4().hex[:12]
    song = re.sub(r'[<>:"/\\|?*]+', "", str(blueprint.get("songName") or "Ring Escape")).strip()[:60] or "Ring Escape"
    out_name = f"Ring Escape - {song} [{job_id[:6]}].mp4"
    out_path = DOWNLOADS_DIR / out_name
    bp_path = RING_TMP_DIR / f"bp-{job_id}.json"
    bp_path.write_text(json.dumps(blueprint), encoding="utf-8")

    with jobs_lock:
        jobs[job_id] = {
            "job_id": job_id,
            "platform": "ring-escape",
            "status": "queued",
            "percent": 0.0,
            "frameInfo": "Starting renderer...",
            "speed": "",
            "eta": "",
            "filename": None,
            "filepath": None,
            "title": out_name,
            "error": None,
        }
    threading.Thread(
        target=run_ring_export, args=(job_id, bp_path, out_path, fps, wav_path), daemon=True
    ).start()
    return {"jobId": job_id}


@app.get("/api/rings/export-status/{job_id}")
def rings_export_status(job_id: str) -> Dict[str, Any]:
    with jobs_lock:
        job = jobs.get(job_id)
        if not job:
            raise HTTPException(status_code=404, detail="Job not found.")
        return {
            "status": job["status"],
            "progress": round(job.get("percent") or 0),
            "frameInfo": job.get("frameInfo") or "",
            "mp4Name": job.get("filename") or job.get("title"),
            "error": job.get("error"),
        }


@app.get("/api/rings/download/{job_id}")
def rings_download(job_id: str) -> FileResponse:
    with jobs_lock:
        job = jobs.get(job_id)
    if not job or job.get("status") != "done" or not job.get("filename"):
        raise HTTPException(status_code=404, detail="Not ready.")
    return download_file(job["filename"])


if __name__ == "__main__":
    uvicorn.run(app, host="127.0.0.1", port=SERVER_PORT)

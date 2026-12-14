# 🎬 Antigravity YouTube Mega Hub — Viral Shorts, 3D & Interactive Live Studio

> **All-in-one open-source creative studio** to generate viral YouTube Shorts, TikTok Reels, 3D PBR animations, mathematical music covers, and real-time Interactive TikTok/YouTube Live games — 100% locally in your browser with **1080×1920 @ 60fps MP4 export**.

🇫🇷 *Version française incluse ci-dessous / English guide first.*

---

## ✨ What Can You Build With Mega Hub?

Mega Hub bundles **40+ viral video & live engines** inside one local web studio ([`image-to-music-studio/`](./image-to-music-studio)) plus a central launcher ([`antigravity-projects-hub.html`](./antigravity-projects-hub.html)) and standalone companion studios:

### 🔥 Flagship Modes inside Mega Studio (`image-to-music-studio`)

| Tab | Style / Inspiration | What It Does |
|---|---|---|
| **🔪 Chop Pixels** | `@chop.pixels` 3D ASMR | Real **Three.js PBR 3D** beveled ceramic pixel cubes on a maple/walnut/marble cutting board, sliced by a 3D metallic Japanese chef knife with realistic cast shadows, multi-mode wooden ASMR chop audio, custom photo upload, and golden reveal (`HAMSTER!` or any custom answer). |
| **🟦 Bounce Maze** | `@notelysounds` | Neon bouncing ball / **Christmas Cat** head navigating rhythmic mazes synced to any uploaded song or **20 built-in Christmas songs**, with an **Auto-Pitch Song Cover Synthesizer** (Cat Meow, Christmas Bells, Piano, 8-Bit, Hybrid, Original). |
| **🎵 Solo & ⚔️ Battle VS** | Fourier Epicycles Music | Upload any image or SVG and turn its contours into animated Fourier epicycles + synthesized music tracks (or 1v1 visual battles). |
| **⭕ Ring Escape** | Viral Bouncing Ball | Parametric multi-phase concentric ring escape physics with customizable audio, volume curve, and bounce dynamics. |
| **📈 y = Track Cover** | Math Equation Covers | Decompose any MP3/WAV track into mathematical equations & animated curves (up to 10 min) + built-in **National Hymns** generator with country flags. |
| **📐 Math Explainer** | Visual Math Shorts | Automated visual math explainer videos with crisp **KaTeX** equations and synchronized narration pacing. |
| **📊 Excel Art** | Viral Spreadsheet Art | Turn any portrait or image into an animated Excel cell-by-cell drawing. |
| **🎬 Viral Lab (10)** | 10 Original Viral Formats | Windows Icons Art, Calendar Art, CSS Art, Rubik's Cube Mosaic, Matrix Rain, Pendulum Waves, Marble Run, String Art, Sorting Visualizer, Flag War. |
| **✨ Pro Series (15)** | 15 Customizable Engines | High-retention customizable procedural & visual storytelling engines. |
| **📡 Interactive Live & 🚀 Live Games (10)** | TikTok / YouTube Live | Real-time interactive live games powered by `tiktok-live-connector` (real comments, likes & followers + hybrid simulated mode, EN / FR / AR auto-switching, 9:16 & 16:9). |

---

## 🚀 Quick Start (2 Minutes)

### Prerequisites
- **Node.js 18+** ([nodejs.org](https://nodejs.org/))
- *(Optional)* **Python 3.10+** if you also want to run the `video-downloader` (ClipVault) companion tool.

### 1. Clone the repository
```bash
git clone https://github.com/akrambenlyazidihassani-create/antigravity-youtube-mega-hub.git
cd antigravity-youtube-mega-hub
```

### 2. Install & Launch Mega Studio (Main App)
```bash
cd image-to-music-studio
npm install
npm run dev
```
Open **http://127.0.0.1:5178/** in your browser — you're live! 🎉

### 3. Open the Visual Projects Hub (Optional)
Open [`antigravity-projects-hub.html`](./antigravity-projects-hub.html) directly in your browser to browse all companion tools and launch commands from one dashboard.

---

## 🎥 How to Create & Export a Video (Step-by-Step)

1. **Pick a mode** in the right sidebar (e.g., **🔪 Chop Pixels**, **🟦 Bounce Maze**, **⭕ Ring Escape**, **📈 y = Track Cover**).
2. **Customize your content**:
   - Upload your own photo (PNG/JPG/WEBP/SVG) or audio track (MP3/WAV), or choose a built-in preset.
   - Choose aspect ratio: **📱 9:16 (1080×1920 — TikTok / Shorts / Reels)** or **🖥️ 16:9 (1920×1080 — YouTube)**.
   - Adjust duration, title/question, reveal answer, and visual style.
3. **Preview live**: Click **▶ Play** or scrub the timeline bar to inspect every frame and listen to the synthesized audio.
4. **Export to MP4 (60fps)**:
   - Use the in-app export button, or run the headless Puppeteer + FFmpeg renderer from `image-to-music-studio`:
   ```bash
   npm run export:mp4
   ```

---

## 📁 Repository Structure

```text
antigravity-youtube-mega-hub/
├── antigravity-projects-hub.html   # Central visual launcher for all tools
├── image-to-music-studio/          # ⭐ Main Mega Studio (Vite + Three.js + KaTeX + WebAudio + Puppeteer)
│   ├── src/
│   │   ├── math/                   # Mode engines (Chop Pixels, Bounce Maze, Fourier, Track Cover, Viral Lab, Pro Series)
│   │   ├── visuals/                # Three.js 3D PBR & 2D Canvas renderers
│   │   └── main.js                 # Unified studio controller & audio engine
│   └── export-video.mjs            # Headless 1080x1920 @ 60fps MP4 exporter
├── interactive-live-studio/        # Standalone Interactive TikTok/YouTube Live studio (EN/FR/AR)
├── video-downloader/               # Local media utility (ClipVault)
├── fourier-epicycles-studio/       # Standalone Fourier Epicycles drawing studio
├── math-geometry-dash-studio/      # Rhythm math geometry runner studio
├── stickman-3d-demo/               # Three.js 3D stickman explainer template
├── pixel-3d-explainer/             # 3D pixel explainer template
├── evidence-board-doc/             # Documentary evidence-board 3D template
├── mascot-explainer-reel/          # Mascot explainer reel template
└── excel-*-vba/                    # Excel VBA portrait & educational macros
```

---

## 🇫🇷 Guide Rapide en Français (Pour la vidéo YouTube)

### Installation en 3 commandes
1. Installe **Node.js** (version 18 ou plus) depuis [nodejs.org](https://nodejs.org/).
2. Ouvre un terminal (PowerShell ou Terminal) et lance :
```bash
git clone https://github.com/akrambenlyazidihassani-create/antigravity-youtube-mega-hub.git
cd antigravity-youtube-mega-hub/image-to-music-studio
npm install
npm run dev
```
3. Ouvre **http://127.0.0.1:5178/** dans Chrome/Edge.

### Comment créer une vidéo virale en 30 secondes
- **Style `@chop.pixels` (3D ASMR)** : clique sur **🔪 Chop Pixels**, importe une photo (animal, célébrité, drapeau…), écris ta question + la réponse finale, choisis ta planche (Érable / Noyer / Marbre) et clique sur **Generate Chop Video**.
- **Style `@notelysounds` (Bounce Maze)** : clique sur **🟦 Bounce Maze**, choisis une musique (ou une des 20 musiques de Noël intégrées), sélectionne l’avatar **Chat de Noël** et le synthé de cover automatique.
- **Style Équations / Fourier / Ring Escape / Excel Art** : sélectionne l’onglet correspondant dans le menu de droite, personnalise le titre et clique sur **Play** ou **Export MP4**.
- **Live Interactif TikTok** : clique sur **📡 Interactive Live** ou lance le dossier `interactive-live-studio/` pour connecter les vrais commentaires/likes TikTok Live.

---

## 🛠️ Tech Stack
- **3D & Graphics**: Three.js (WebGL PBR, `RoundedBoxGeometry`, `InstancedMesh`, `RoomEnvironment` IBL, `PCFSoftShadowMap`), HTML5 Canvas 2D
- **Audio Synthesis**: Web Audio API & Offline PCM DSP (wooden ASMR modal synthesis, polyphonic cover synth, Fourier audio)
- **Math Typography**: KaTeX
- **Build & Video Export**: Vite 6, Puppeteer, FFmpeg (`ffmpeg-static`)
- **Live Integration**: `tiktok-live-connector`

---

## 📄 License

Distributed under the **MIT License** — see [`LICENSE`](./LICENSE) for details. Feel free to fork, remix, and create your own viral videos!

*Created by **Akram Belyazidi Hassani**.*

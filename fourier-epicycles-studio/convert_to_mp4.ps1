<#
.SYNOPSIS
  Convertit une vidéo .webm exportée depuis Fourier Epicycles Studio en .mp4 (H.264 60fps prêt pour YouTube Shorts / TikTok / Reels),
  avec option d'ajouter une musique (.mp3 / .wav).

.EXAMPLE
  .\convert_to_mp4.ps1 -InputWebm ".\fourier_france_tech_1080x1920.webm"
  .\convert_to_mp4.ps1 -InputWebm ".\fourier_france_tech_1080x1920.webm" -AudioFile ".\music.mp3"
#>
param(
  [Parameter(Mandatory = $true)]
  [string]$InputWebm,

  [Parameter(Mandatory = $false)]
  [string]$AudioFile = "",

  [Parameter(Mandatory = $false)]
  [string]$OutputMp4 = ""
)

$ErrorActionPreference = "Stop"

# Auto-detect ffmpeg (PATH or CapCut local installation)
$ffmpeg = Get-Command ffmpeg -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source
if (-not $ffmpeg) {
  $candidates = @(
    "$env:LOCALAPPDATA\CapCut\Apps\9.8.0.4211\ffmpeg.exe",
    "$env:LOCALAPPDATA\CapCut\Apps\9.8.0.4198\ffmpeg.exe",
    "$env:LOCALAPPDATA\CapCut\Apps\9.7.0.4153\ffmpeg.exe"
  )
  foreach ($c in $candidates) {
    if (Test-Path $c) { $ffmpeg = $c; break }
  }
}

if (-not $ffmpeg) {
  Write-Error "ffmpeg introuvable. Installe ffmpeg ou ajoute-le au PATH."
  exit 1
}

if (-not (Test-Path $InputWebm)) {
  Write-Error "Fichier introuvable : $InputWebm"
  exit 1
}

if (-not $OutputMp4) {
  $OutputMp4 = [System.IO.Path]::ChangeExtension($InputWebm, ".mp4")
}

Write-Host "Utilisation de ffmpeg : $ffmpeg" -ForegroundColor Cyan

if ($AudioFile -and (Test-Path $AudioFile)) {
  Write-Host "Encodage MP4 + Musique..." -ForegroundColor Green
  & $ffmpeg -y -i $InputWebm -i $AudioFile `
    -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -r 60 `
    -c:a aac -b:a 192k -shortest -movflags +faststart `
    $OutputMp4
} else {
  Write-Host "Encodage MP4 (sans audio)..." -ForegroundColor Green
  & $ffmpeg -y -i $InputWebm `
    -c:v libx264 -preset slow -crf 17 -pix_fmt yuv420p -r 60 `
    -an -movflags +faststart `
    $OutputMp4
}

Write-Host "Termine ! Video prete : $OutputMp4" -ForegroundColor Green

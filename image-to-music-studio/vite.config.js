import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import { TikTokLiveConnection, WebcastEvent, ControlEvent, WebcastHttpClient, SignConfig } from 'tiktok-live-connector';
import { defineConfig } from 'vite';

// Patch upstream tiktok-live-connector@2.5.0 inverted isSecure(host) bug
if (WebcastHttpClient?.prototype) {
  WebcastHttpClient.prototype.isSecure = function patchedIsSecure(host) {
    try {
      const { hostname } = new URL(host.includes('://') ? host : `http://${host}`);
      return !(hostname === 'localhost' || hostname === '[::1]' || hostname === '::1' || hostname.startsWith('127.'));
    } catch {
      return true;
    }
  };
}

const jobs = new Map();

function extractTikTokUsername(raw) {
  const s = (raw || '').trim();
  const m = s.match(/tiktok\.com\/@([A-Za-z0-9._-]+)/i);
  if (m) return m[1];
  if (/^https?:\/\//i.test(s)) return '';
  return s.replace(/^@+/, '').split(/[/?#\s]/)[0];
}

function extractUserHandle(data, fallback = 'viewer') {
  return data?.user?.displayId || data?.user?.uniqueId || data?.user?.nickname || data?.uniqueId || fallback;
}

function mp4ExportPlugin() {
  return {
    name: 'image-to-music-mp4-export',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        // Real-time TikTok Live SSE Bridge (just @username or TikTok Live URL; optional signApiKey)
        if (req.method === 'GET' && req.url?.startsWith('/api/tiktok-live')) {
          const u = new URL(req.url, 'http://127.0.0.1');
          const username = extractTikTokUsername(u.searchParams.get('username') || '');
          const signApiKey = (u.searchParams.get('signApiKey') || '').trim() || undefined;
          res.writeHead(200, {
            'Content-Type': 'text/event-stream',
            'Cache-Control': 'no-cache, no-transform',
            Connection: 'keep-alive',
            'X-Accel-Buffering': 'no',
          });
          if (typeof res.flushHeaders === 'function') res.flushHeaders();

          const send = (obj) => {
            try {
              res.write(`data: ${JSON.stringify(obj)}\n\n`);
            } catch {}
          };
          if (!username) {
            send({ type: 'status', state: 'error', message: 'Missing TikTok @username or live URL' });
            res.end();
            return;
          }

          // Keep SSE connection alive with periodic comment heartbeats
          const heartbeat = setInterval(() => {
            try { res.write(': ping\n\n'); } catch {}
          }, 15000);

          console.log(`[TikTokLive] Connecting to @${username}...`);
          send({ type: 'status', state: 'connecting', message: `Connecting to @${username} on TikTok Live...` });
          if (SignConfig) {
            SignConfig.apiKey = signApiKey || undefined;
            SignConfig.cachedInstance = undefined;
          }
          const tt = new TikTokLiveConnection(username, {
            signApiKey,
            processInitialData: true,
            fetchRoomInfoOnConnect: true,
            enableExtendedGiftInfo: false,
          });

          tt.on(WebcastEvent.CHAT, (data) => {
            const user = extractUserHandle(data, 'viewer');
            const text = data?.comment || data?.content || '';
            if (text) {
              console.log(`[TikTokLive] CHAT @${user}: ${text}`);
              send({ type: 'chat', user: `@${user}`, text });
            }
          });

          tt.on(WebcastEvent.EMOTE, (data) => {
            const user = extractUserHandle(data, 'viewer');
            send({ type: 'chat', user: `@${user}`, text: '✨🎵' });
          });

          tt.on(WebcastEvent.LIKE, (data) => {
            const user = extractUserHandle(data, 'viewer');
            send({
              type: 'like',
              user: `@${user}`,
              count: Number(data?.count ?? data?.likeCount ?? 1),
              totalLikes: Number(data?.total ?? data?.totalLikeCount ?? 0),
            });
          });

          tt.on(WebcastEvent.FOLLOW, (data) => {
            const user = extractUserHandle(data, 'follower');
            send({ type: 'follow', user: `@${user}` });
          });

          tt.on(WebcastEvent.GIFT, (data) => {
            const giftType = data?.gift?.type ?? data?.giftDetails?.giftType ?? data?.giftType;
            if (giftType === 1 && !data?.repeatEnd) return;
            const user = extractUserHandle(data, 'gifter');
            const giftName = data?.gift?.name || data?.giftDetails?.giftName || data?.extendedGiftInfo?.name || data?.giftName || 'Gift';
            const repeatCount = Number(data?.repeatCount || 1);
            send({ type: 'gift', user: `@${user}`, giftName, repeatCount });
          });

          tt.on(WebcastEvent.ROOM_USER, (data) => {
            const viewers = Number(data?.total ?? data?.viewerCount ?? 0);
            if (viewers > 0) send({ type: 'viewers', viewers });
          });

          tt.on(WebcastEvent.SHARE, (data) => {
            const user = extractUserHandle(data, 'viewer');
            send({ type: 'share', user: `@${user}` });
          });

          tt.on(WebcastEvent.STREAM_END, () => {
            send({ type: 'status', state: 'disconnected', message: `TikTok Live @${username} ended.` });
          });

          if (ControlEvent?.DISCONNECTED) {
            tt.on(ControlEvent.DISCONNECTED, () => {
              send({ type: 'status', state: 'disconnected', message: `TikTok Live socket closed for @${username}. Click Connect to rejoin.` });
            });
          }

          if (ControlEvent?.ERROR) {
            tt.on(ControlEvent.ERROR, (err) => {
              const msg = err?.info || err?.exception?.message || err?.message || String(err);
              console.warn(`[TikTokLive] ERROR @${username}:`, msg);
              send({ type: 'status', state: 'warn', message: `TikTok warning: ${msg}` });
            });
          }

          tt.connect()
            .then((state) => {
              const raw = state?.roomInfo || tt.roomInfo || {};
              const info = raw?.data || raw;
              const owner = info?.owner || {};
              const followers = Number(
                owner?.follow_info?.follower_count ??
                owner?.followInfo?.followerCount ??
                owner?.follower_count ??
                0
              );
              const likes = Number(
                info?.like_count ??
                info?.likeCount ??
                info?.stats?.like_count ??
                info?.stats?.likeCount ??
                0
              );
              const viewers = Number(
                info?.user_count ??
                info?.userCount ??
                info?.stats?.total_user ??
                0
              );
              console.log(`[TikTokLive] CONNECTED @${username} room=${state?.roomId} followers=${followers} likes=${likes} viewers=${viewers}`);
              send({
                type: 'init',
                followers,
                likes,
                viewers,
                hostName: owner?.nickname || username,
                title: info?.title || '',
              });
              send({
                type: 'status',
                state: 'connected',
                message: `Connected to @${username} (${followers.toLocaleString()} followers · ${likes.toLocaleString()} likes · ${viewers} watching)`,
              });
            })
            .catch((err) => {
              const msg = err?.message || String(err);
              console.error(`[TikTokLive] CONNECT FAILED @${username}:`, msg);
              send({
                type: 'status',
                state: 'error',
                message: `Could not connect to @${username}: ${msg}`,
              });
              clearInterval(heartbeat);
              try { res.end(); } catch {}
            });

          req.on('close', () => {
            clearInterval(heartbeat);
            try { tt.disconnect(); } catch {}
          });
          return;
        }

        // Full-duration FFmpeg audio/video decoder (avoids Chrome decodeAudioData VBR truncation & supports MP4/MKV/MOV/MP3 up to 10 min)
        if (req.method === 'POST' && req.url === '/api/decode-audio') {
          const chunks = [];
          req.on('data', (chunk) => chunks.push(chunk));
          req.on('end', () => {
            try {
              const outDir = path.resolve('out');
              fs.mkdirSync(outDir, { recursive: true });
              const stamp = `${Date.now()}-${Math.floor(Math.random() * 1e5)}`;
              const inPath = path.join(outDir, `upload-${stamp}.bin`);
              const wavOut = path.join(outDir, `decoded-${stamp}.wav`);
              fs.writeFileSync(inPath, Buffer.concat(chunks));

              const ff = spawn(ffmpegPath, [
                '-y',
                '-i', inPath,
                '-vn',
                '-t', '600',
                '-ar', '44100',
                '-ac', '2',
                '-f', 'wav',
                wavOut,
              ]);
              let ffErr = '';
              ff.stderr.on('data', (d) => (ffErr += d.toString()));
              ff.on('close', (code) => {
                try { fs.unlinkSync(inPath); } catch {}
                if (code === 0 && fs.existsSync(wavOut)) {
                  const wavBuf = fs.readFileSync(wavOut);
                  try { fs.unlinkSync(wavOut); } catch {}
                  res.setHeader('Content-Type', 'audio/wav');
                  res.setHeader('Content-Length', wavBuf.length);
                  res.end(wavBuf);
                } else {
                  try { fs.unlinkSync(wavOut); } catch {}
                  res.statusCode = 400;
                  res.end(JSON.stringify({ error: ffErr.slice(-300) || `FFmpeg decode failed (${code})` }));
                }
              });
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        if (req.method === 'POST' && req.url === '/api/upload-wav') {
          const chunks = [];
          req.on('data', (chunk) => chunks.push(chunk));
          req.on('end', () => {
            try {
              const outDir = path.resolve('out');
              fs.mkdirSync(outDir, { recursive: true });
              const wavPath = path.join(outDir, `custom-audio-${Date.now()}.wav`);
              fs.writeFileSync(wavPath, Buffer.concat(chunks));
              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ wavPath }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        if (req.method === 'POST' && req.url === '/api/export-mp4') {
          let body = '';
          req.on('data', (chunk) => (body += chunk.toString()));
          req.on('end', () => {
            try {
              const { blueprint, fps = 60, duration = null, wavPath: customWavPath = null } = JSON.parse(body || '{}');
              const jobId = `job-${Date.now()}`;
              const outDir = path.resolve('out');
              fs.mkdirSync(outDir, { recursive: true });

              const slug = (blueprint?.shortName || 'image-sound')
                .toLowerCase()
                .replace(/[^a-z0-9]+/g, '-');
              const bpPath = path.join(outDir, `${jobId}-blueprint.json`);
              const mp4Name = `${slug}-fourier-short-${fps}fps.mp4`;
              const mp4Path = path.join(outDir, `${jobId}-${mp4Name}`);

              fs.writeFileSync(bpPath, JSON.stringify(blueprint));

              const addr = server.httpServer.address();
              const port = typeof addr === 'object' && addr ? addr.port : 5178;
              const renderUrl = `http://127.0.0.1:${port}/?render=1`;

              const job = {
                id: jobId,
                status: 'rendering',
                progress: 0,
                frameInfo: 'Starting 1080×1920 renderer...',
                mp4Path,
                mp4Name,
                error: null,
              };
              jobs.set(jobId, job);

              const spawnArgs = [
                path.resolve('export-video.mjs'),
                bpPath,
                '--fps', String(fps),
                '--url', renderUrl,
                '--out', mp4Path,
              ];
              if (duration) spawnArgs.push('--duration', String(duration));
              if (customWavPath) spawnArgs.push('--wav', customWavPath);

              const child = spawn(process.execPath, spawnArgs, { cwd: process.cwd() });
              child.stdout.on('data', (data) => {
                for (const line of data.toString().split(/\r?\n/)) {
                  const m = line.match(/^PROGRESS\s+(\d+\/\d+)\s+(\d+)%\s+(.+)$/);
                  if (m) {
                    job.frameInfo = `Frame ${m[1]} (${m[3]})`;
                    job.progress = Number(m[2]);
                  }
                }
              });

              let errLog = '';
              child.stderr.on('data', (d) => (errLog += d.toString()));
              child.on('close', (code) => {
                try { fs.unlinkSync(bpPath); } catch {}
                if (code === 0 && fs.existsSync(mp4Path)) {
                  job.status = 'done';
                  job.progress = 100;
                  job.frameInfo = 'Ready to download!';
                } else {
                  job.status = 'error';
                  job.error = errLog.slice(-400) || `Exit code ${code}`;
                }
              });

              res.setHeader('Content-Type', 'application/json');
              res.end(JSON.stringify({ jobId }));
            } catch (err) {
              res.statusCode = 400;
              res.end(JSON.stringify({ error: String(err) }));
            }
          });
          return;
        }

        if (req.method === 'GET' && req.url?.startsWith('/api/export-status/')) {
          const jobId = req.url.replace('/api/export-status/', '').split('?')[0];
          const job = jobs.get(jobId);
          if (!job) {
            res.statusCode = 404;
            res.end(JSON.stringify({ error: 'Not found' }));
            return;
          }
          res.setHeader('Content-Type', 'application/json');
          res.end(JSON.stringify({
            status: job.status,
            progress: job.progress,
            frameInfo: job.frameInfo,
            mp4Name: job.mp4Name,
            error: job.error,
          }));
          return;
        }

        if (req.method === 'GET' && req.url?.startsWith('/api/download/')) {
          const jobId = req.url.replace('/api/download/', '').split('?')[0];
          const job = jobs.get(jobId);
          if (!job || job.status !== 'done' || !fs.existsSync(job.mp4Path)) {
            res.statusCode = 404;
            res.end('Not ready');
            return;
          }
          const stat = fs.statSync(job.mp4Path);
          res.setHeader('Content-Type', 'video/mp4');
          res.setHeader('Content-Length', stat.size);
          res.setHeader('Content-Disposition', `attachment; filename="${job.mp4Name}"`);
          fs.createReadStream(job.mp4Path).pipe(res);
          return;
        }

        next();
      });
    },
    configurePreviewServer(server) {
      this.configureServer(server);
    },
  };
}

export default defineConfig({
  plugins: [mp4ExportPlugin()],
});

import { TikTokLiveConnection, WebcastEvent, ControlEvent, WebcastHttpClient, SignConfig } from 'tiktok-live-connector';
import { defineConfig } from 'vite';

// Patch upstream tiktok-live-connector@2.5.0 inverted isSecure(host) bug (forces http:// instead of https://)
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

function extractTikTokUsername(raw) {
  const s = (raw || '').trim();
  const m = s.match(/tiktok\.com\/@([A-Za-z0-9._-]+)/i);
  if (m) return m[1];
  if (/^https?:\/\//i.test(s)) return '';
  return s.replace(/^@+/, '').split(/[/?#\s]/)[0];
}

async function resolveTikTokUsername(raw) {
  const direct = extractTikTokUsername(raw);
  if (direct) return direct;
  const s = (raw || '').trim();
  if (/^https?:\/\//i.test(s)) {
    try {
      const resp = await fetch(s, { redirect: 'follow', headers: { 'User-Agent': 'Mozilla/5.0' } });
      const resolved = extractTikTokUsername(resp.url || '');
      if (resolved) return resolved;
    } catch {}
  }
  return '';
}

function extractUserHandle(data, fallback = 'viewer') {
  return (
    data?.user?.displayId ||
    data?.user?.uniqueId ||
    data?.user?.nickname ||
    data?.uniqueId ||
    fallback
  );
}

function tiktokLiveBridgePlugin() {
  // Singleton hub: ONE TikTok Live connection broadcasts to ALL open windows (Stage, Control, OBS)!
  const clients = new Set();
  let activeConn = null;
  let activeUsername = '';
  let activeSignKey = '';
  let reconnectTimer = null;
  let reconnectAttempt = 0;
  let manualStop = false;
  let lastInitState = null;
  let lastStatus = { type: 'status', state: 'idle', message: 'Ready — enter your TikTok @username and click Connect' };

  const broadcast = (obj) => {
    const payload = `data: ${JSON.stringify(obj)}\n\n`;
    for (const res of clients) {
      try {
        res.write(payload);
      } catch {
        clients.delete(res);
      }
    }
  };

  const clearReconnect = () => {
    if (reconnectTimer) {
      clearTimeout(reconnectTimer);
      reconnectTimer = null;
    }
  };

  const stopActiveTikTok = (silent = false) => {
    manualStop = true;
    clearReconnect();
    reconnectAttempt = 0;
    if (activeConn) {
      try { activeConn.disconnect(); } catch {}
      activeConn = null;
    }
    activeUsername = '';
    lastInitState = null;
    if (!silent) {
      lastStatus = { type: 'status', state: 'disconnected', message: 'Disconnected from TikTok Live.' };
      broadcast(lastStatus);
    }
  };

  const startTikTok = async (rawUsername, signApiKey, isRetry = false) => {
    const username = isRetry ? rawUsername : await resolveTikTokUsername(rawUsername);
    if (!username) {
      lastStatus = { type: 'status', state: 'error', message: 'Could not extract TikTok @username (try typing @username directly)' };
      broadcast(lastStatus);
      return;
    }

    clearReconnect();
    if (activeConn) {
      try { activeConn.disconnect(); } catch {}
      activeConn = null;
    }
    manualStop = false;
    activeUsername = username;
    activeSignKey = (signApiKey || '').trim();
    if (!isRetry) reconnectAttempt = 0;

    // Reset EulerStream cached client so newly pasted API keys take effect immediately
    if (SignConfig) {
      SignConfig.apiKey = activeSignKey || undefined;
      SignConfig.cachedInstance = undefined;
    }

    lastStatus = {
      type: 'status',
      state: 'connecting',
      message: isRetry ? `Reconnecting to @${username} (attempt ${reconnectAttempt})...` : `Connecting to @${username} on TikTok Live...`,
    };
    console.log(`[TikTokLive] ${lastStatus.message}`);
    broadcast(lastStatus);

    const tt = new TikTokLiveConnection(username, {
      signApiKey: activeSignKey || undefined,
      processInitialData: true,
      fetchRoomInfoOnConnect: true,
      enableExtendedGiftInfo: false,
    });
    activeConn = tt;

    tt.on(WebcastEvent.CHAT, (data) => {
      if (activeConn !== tt) return;
      const user = extractUserHandle(data, 'viewer');
      const text = data?.comment || data?.content || '';
      if (text) {
        console.log(`[TikTokLive] CHAT @${user}: ${text}`);
        broadcast({ type: 'chat', user: `@${user}`, text });
      }
    });

    tt.on(WebcastEvent.EMOTE, (data) => {
      if (activeConn !== tt) return;
      const user = extractUserHandle(data, 'viewer');
      broadcast({ type: 'chat', user: `@${user}`, text: '✨🎵' });
    });

    tt.on(WebcastEvent.LIKE, (data) => {
      if (activeConn !== tt) return;
      const user = extractUserHandle(data, 'viewer');
      const totalLikes = Number(data?.total ?? data?.totalLikeCount ?? 0);
      const count = Number(data?.count ?? data?.likeCount ?? 1);
      if (lastInitState && totalLikes > 0) lastInitState.likes = totalLikes;
      broadcast({
        type: 'like',
        user: `@${user}`,
        count,
        totalLikes,
      });
    });

    tt.on(WebcastEvent.FOLLOW, (data) => {
      if (activeConn !== tt) return;
      const user = extractUserHandle(data, 'follower');
      if (lastInitState) lastInitState.followers = (lastInitState.followers || 0) + 1;
      broadcast({ type: 'follow', user: `@${user}` });
    });

    tt.on(WebcastEvent.GIFT, (data) => {
      if (activeConn !== tt) return;
      const giftType = data?.gift?.type ?? data?.giftDetails?.giftType ?? data?.giftType;
      if (giftType === 1 && !data?.repeatEnd) return;
      const user = extractUserHandle(data, 'gifter');
      const giftName = data?.gift?.name || data?.giftDetails?.giftName || data?.extendedGiftInfo?.name || data?.giftName || 'Gift';
      const repeatCount = Number(data?.repeatCount || 1);
      broadcast({ type: 'gift', user: `@${user}`, giftName, repeatCount });
    });

    tt.on(WebcastEvent.ROOM_USER, (data) => {
      if (activeConn !== tt) return;
      const viewers = Number(data?.total ?? data?.viewerCount ?? 0);
      if (viewers > 0) {
        if (lastInitState) lastInitState.viewers = viewers;
        broadcast({ type: 'viewers', viewers });
      }
    });

    tt.on(WebcastEvent.SHARE, (data) => {
      if (activeConn !== tt) return;
      const user = extractUserHandle(data, 'viewer');
      broadcast({ type: 'share', user: `@${user}` });
    });

    tt.on(WebcastEvent.STREAM_END, () => {
      if (activeConn !== tt) return;
      manualStop = true;
      clearReconnect();
      lastStatus = { type: 'status', state: 'disconnected', message: `TikTok Live @${username} ended.` };
      broadcast(lastStatus);
    });

    if (ControlEvent?.DISCONNECTED) {
      tt.on(ControlEvent.DISCONNECTED, () => {
        if (activeConn !== tt || manualStop) return;
        reconnectAttempt++;
        if (reconnectAttempt <= 6) {
          const delayMs = Math.min(20000, 3500 * Math.pow(1.5, reconnectAttempt - 1));
          lastStatus = {
            type: 'status',
            state: 'connecting',
            message: `Socket dropped — reconnecting to @${username} in ${Math.round(delayMs / 1000)}s...`,
          };
          broadcast(lastStatus);
          reconnectTimer = setTimeout(() => {
            if (!manualStop && activeUsername === username) {
              startTikTok(username, activeSignKey, true);
            }
          }, delayMs);
        } else {
          lastStatus = { type: 'status', state: 'error', message: `Disconnected from @${username} after 6 retries.` };
          broadcast(lastStatus);
        }
      });
    }

    if (ControlEvent?.ERROR) {
      tt.on(ControlEvent.ERROR, (err) => {
        if (activeConn !== tt) return;
        const msg = err?.info || err?.exception?.message || err?.message || String(err);
        console.warn(`[TikTokLive] WARN @${username}:`, msg);
        broadcast({ type: 'status', state: 'warn', message: `TikTok warning: ${msg}` });
      });
    }

    tt.connect()
      .then((state) => {
        if (activeConn !== tt) return;
        reconnectAttempt = 0;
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
        lastInitState = {
          type: 'init',
          username,
          followers,
          likes,
          viewers,
          hostName: owner?.nickname || username,
          title: info?.title || '',
        };
        lastStatus = {
          type: 'status',
          state: 'connected',
          username,
          message: `Connected to @${username} (${followers.toLocaleString()} followers · ${likes.toLocaleString()} likes · ${viewers} watching)`,
        };
        broadcast(lastInitState);
        broadcast(lastStatus);
      })
      .catch((err) => {
        if (activeConn !== tt) return;
        const msg = err?.message || String(err);
        console.error(`[TikTokLive] CONNECT FAILED @${username}:`, msg);
        activeConn = null;
        lastStatus = {
          type: 'status',
          state: 'error',
          message: `Could not connect to @${username}: ${msg}`,
        };
        broadcast(lastStatus);
      });
  };

  const attachMiddleware = (server) => {
    server.middlewares.use((req, res, next) => {
      if (req.url === '/api/remote-events' || req.url === '/api/remote-cmd') {
        res.setHeader('Access-Control-Allow-Origin', '*');
        if (req.method === 'OPTIONS') {
          res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
          res.setHeader('Access-Control-Allow-Headers', 'Content-Type');
          res.statusCode = 204;
          res.end();
          return;
        }
      }
      // Unified Live Event Stream (TikTok Live events + Remote Control commands -> ALL open windows!)
      if (req.method === 'GET' && req.url === '/api/remote-events') {
        res.writeHead(200, {
          'Content-Type': 'text/event-stream',
          'Cache-Control': 'no-cache, no-transform',
          Connection: 'keep-alive',
          'X-Accel-Buffering': 'no',
          'Access-Control-Allow-Origin': '*',
        });
        if (typeof res.flushHeaders === 'function') res.flushHeaders();
        clients.add(res);

        // Immediately replay current TikTok Live stats & status to newly opened windows!
        if (lastInitState) {
          try { res.write(`data: ${JSON.stringify(lastInitState)}\n\n`); } catch {}
        }
        if (lastStatus) {
          try { res.write(`data: ${JSON.stringify(lastStatus)}\n\n`); } catch {}
        }

        const ping = setInterval(() => {
          try { res.write(': ping\n\n'); } catch {}
        }, 15000);
        req.on('close', () => {
          clearInterval(ping);
          clients.delete(res);
        });
        return;
      }

      // Remote commands & TikTok connect/disconnect
      if (req.method === 'POST' && req.url === '/api/remote-cmd') {
        let body = '';
        req.on('data', (c) => (body += c.toString()));
        req.on('end', () => {
          try {
            const cmd = JSON.parse(body || '{}');
            if (cmd.action === 'tiktok_connect') {
              startTikTok(cmd.username, cmd.signApiKey);
            } else if (cmd.action === 'tiktok_disconnect') {
              stopActiveTikTok(false);
            } else {
              broadcast({ type: 'cmd', ...cmd });
            }
            res.setHeader('Content-Type', 'application/json');
            res.end(JSON.stringify({ ok: true, clients: clients.size, activeUsername }));
          } catch (err) {
            res.statusCode = 400;
            res.end(JSON.stringify({ error: String(err) }));
          }
        });
        return;
      }

      next();
    });
  };

  return {
    name: 'tiktok-live-sse-bridge',
    configureServer: attachMiddleware,
    configurePreviewServer: attachMiddleware,
  };
}

export default defineConfig({
  plugins: [tiktokLiveBridgePlugin()],
  server: {
    port: 5179,
    host: '127.0.0.1',
  },
});

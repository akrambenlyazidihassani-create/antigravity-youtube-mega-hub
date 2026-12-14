/**
 * Interactive Live Studio Panel UI:
 * - Language Switcher: English (EN) / Français (FR) / العربية (AR) + Auto 5s cycle
 * - Interaction Mode: Real Only / Hybrid / Fictive
 * - Real-time TikTok Live Connector + Optional YouTube Live Chat Connector
 * - 1-Click Copy OBS / TikTok LIVE Studio Browser Source URL (NEVER freezes even when Chrome is closed!)
 * - Real-time Remote Control broadcast (/api/remote-cmd) to sync any open ?obs=1 Browser Source!
 */
export function initInteractiveLiveUI(container, engine, { onToggleObs, onAspectChange, isObsSource = false, isControlOnly = false } = {}) {
  container.innerHTML = `
    <div class="ctrl-section-label">📡 Interactive Live (TikTok &amp; YouTube)</div>
    <div class="fractal-row-2">
      <button id="live-btn-toggle" class="btn primary" type="button">▶ Start Live Engine</button>
      <button id="live-btn-obs" class="btn" type="button" title="Toggle clean 9:16 stage">📺 OBS Stage</button>
    </div>
    <button id="live-btn-copy-obs" class="btn magic" type="button" style="width:100%;" title="Paste this URL as a Browser Source (1080x1920) in TikTok LIVE Studio or OBS — NEVER freezes even if Chrome is closed!">
      📋 Copy Browser Source Link (Anti-Freeze OBS / TikTok)
    </button>

    <div class="ctrl-section-label" style="margin-top:6px;">📐 Format (9:16 / 16:9)</div>
    <div class="phrase-chips">
      <button class="chip-btn live-aspect-btn active" data-aspect="9:16" type="button">📱 9:16 (TikTok)</button>
      <button class="chip-btn live-aspect-btn" data-aspect="16:9" type="button">🖥️ 16:9 (YouTube / PC)</button>
    </div>

    <div class="ctrl-section-label" style="margin-top:6px;">🌍 Live Language (EN / FR / AR)</div>
    <div class="phrase-chips">
      <button class="chip-btn live-lang-btn active" data-lang="en" type="button">🇬🇧 English</button>
      <button class="chip-btn live-lang-btn" data-lang="fr" type="button">🇫🇷 Français</button>
      <button class="chip-btn live-lang-btn" data-lang="ar" type="button">🇲🇦 العربية</button>
      <button id="live-lang-auto" class="chip-btn" type="button" title="Cycle EN → FR → AR every 5 seconds">🔄 Auto 5s: OFF</button>
    </div>

    <div class="ctrl-section-label" style="margin-top:6px;">🎛️ Interaction Mode</div>
    <div class="phrase-chips">
      <button class="chip-btn live-mode-btn active" data-mode="real" type="button">🔴 Real Only</button>
      <button class="chip-btn live-mode-btn" data-mode="hybrid" type="button">🔀 Hybrid</button>
      <button class="chip-btn live-mode-btn" data-mode="fictive" type="button">🤖 Fictive</button>
    </div>

    <div class="ctrl-section-label" style="margin-top:8px;">🎵 Connect TikTok Live</div>
    <div class="text-music-row">
      <input id="live-tt-user" class="text-input" type="text" placeholder="@username or https://tiktok.com/@user/live" />
      <button id="live-btn-tt" class="btn magic" type="button">Connect</button>
    </div>
    <input id="live-tt-key" class="text-input" type="password" placeholder="Optional: EulerStream Sign API Key (if rate-limited)" style="margin-top:4px;font-size:12px;" />
    <div id="live-tt-status" class="mini-label" style="opacity:0.9;">Paste your TikTok Live link or @username and click Connect</div>

    <div class="ctrl-section-label" style="margin-top:8px;">💬 Test Chat &amp; Live Triggers</div>
    <div class="fractal-row-2">
      <input id="live-user" class="text-input" type="text" value="@viewer" placeholder="@username" />
      <input id="live-bpm" class="text-input" type="number" min="80" max="170" value="126" title="Live BPM" />
    </div>
    <div class="text-music-row">
      <input id="live-msg" class="text-input" type="text" maxlength="28" placeholder="Type name, DROP, دروب, or emoji..." />
      <button id="live-btn-send" class="btn" type="button">Send</button>
    </div>
    <div class="phrase-chips">
      <button id="live-trig-drop" class="chip-btn" type="button">🔥 DROP (+1)</button>
      <button id="live-trig-like" class="chip-btn" type="button">♥ +1 Like</button>
      <button id="live-trig-sub" class="chip-btn" type="button">🔔 +1 Follow</button>
      <button id="live-trig-gift" class="chip-btn" type="button">🎁 +1 Gift</button>
    </div>

    <details style="margin-top:8px;">
      <summary class="ctrl-section-label" style="cursor:pointer;">🔴 YouTube Live Chat (Optional API Key)</summary>
      <input id="live-yt-key" class="text-input" type="password" placeholder="YouTube Data API v3 Key" style="margin-top:6px;" />
      <div class="text-music-row" style="margin-top:4px;">
        <input id="live-yt-vid" class="text-input" type="text" placeholder="YouTube Live URL or Video ID" />
        <button id="live-btn-yt" class="btn" type="button">Connect</button>
      </div>
      <div id="live-yt-status" class="mini-label" style="opacity:0.8;">Optional YouTube Live Chat poller</div>
    </details>
  `;

  const btnToggle = container.querySelector('#live-btn-toggle');
  const btnObs = container.querySelector('#live-btn-obs');
  const btnCopyObs = container.querySelector('#live-btn-copy-obs');
  const aspectBtns = container.querySelectorAll('.live-aspect-btn');
  const langBtns = container.querySelectorAll('.live-lang-btn');
  const btnLangAuto = container.querySelector('#live-lang-auto');
  const modeBtns = container.querySelectorAll('.live-mode-btn');
  const inputTtUser = container.querySelector('#live-tt-user');
  const inputTtKey = container.querySelector('#live-tt-key');
  const btnTt = container.querySelector('#live-btn-tt');
  const ttStatus = container.querySelector('#live-tt-status');

  const inputUser = container.querySelector('#live-user');
  const inputBpm = container.querySelector('#live-bpm');
  const inputMsg = container.querySelector('#live-msg');
  const btnSend = container.querySelector('#live-btn-send');
  const btnDrop = container.querySelector('#live-trig-drop');
  const btnLike = container.querySelector('#live-trig-like');
  const btnSub = container.querySelector('#live-trig-sub');
  const btnGift = container.querySelector('#live-trig-gift');

  const inputYtKey = container.querySelector('#live-yt-key');
  const inputYtVid = container.querySelector('#live-yt-vid');
  const btnYt = container.querySelector('#live-btn-yt');
  const ytStatus = container.querySelector('#live-yt-status');

  const senderId = `win-${Math.random().toString(36).slice(2, 9)}`;
  const broadcastRemote = (payload) => {
    if (isObsSource) return;
    fetch('/api/remote-cmd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ...payload, senderId }),
    }).catch(() => {});
  };

  const ensureStarted = () => {
    if (isControlOnly) return; // Remote Control Deck never plays duplicate local audio!
    if (!engine.isRunning) {
      engine.start();
      btnToggle.textContent = '⏸ Stop Live Engine';
    }
  };

  if (isControlOnly) {
    btnToggle.textContent = '⏯ Toggle Stage Start / Pause';
    btnToggle.disabled = false;
    btnObs.textContent = '🚀 Open Stage';
  }

  btnToggle.addEventListener('click', () => {
    if (isControlOnly) {
      sendRemote({ action: 'toggle' });
      return;
    }
    if (engine.isRunning) {
      engine.stop();
      btnToggle.textContent = '▶ Start Live Engine';
    } else {
      engine.start();
      btnToggle.textContent = '⏸ Stop Live Engine';
    }
  });

  btnObs.addEventListener('click', () => {
    if (isControlOnly) {
      const q = new URLSearchParams({
        obs: '1',
        autostart: '1',
        aspect: engine.aspect || '9:16',
        lang: engine.lang || 'ar',
        mode: engine.interactionMode || 'hybrid',
      });
      const w = engine.aspect === '16:9' ? 1280 : 540;
      const h = engine.aspect === '16:9' ? 720 : 960;
      window.open(`/?${q.toString()}`, 'TikTokLiveStage', `width=${w},height=${h},menubar=no,toolbar=no,location=no,status=no`);
      return;
    }
    if (onToggleObs) onToggleObs();
  });

  // Aspect ratio switcher (9:16 Vertical / 16:9 Landscape)
  const setAspect = (aspect, fromUser = false) => {
    const val = aspect === '16:9' ? '16:9' : '9:16';
    aspectBtns.forEach((el) => el.classList.toggle('active', el.dataset.aspect === val));
    engine.setAspect(val);
    if (onAspectChange) onAspectChange(val);
    if (fromUser) broadcastRemote({ action: 'aspect', value: val });
  };

  aspectBtns.forEach((b) => {
    b.addEventListener('click', () => setAspect(b.dataset.aspect || '9:16', true));
  });

  // Language switcher (EN / FR / AR) + Auto-cycle every 5 seconds
  const LANG_ORDER = ['en', 'fr', 'ar'];
  let langAutoTimer = null;

  const setLang = (lang, fromUser = false) => {
    langBtns.forEach((el) => el.classList.toggle('active', el.dataset.lang === lang));
    engine.setLanguage(lang);
    if (fromUser) broadcastRemote({ action: 'lang', value: lang });
  };

  const setAuto5s = (enabled, fromUser = false) => {
    if (langAutoTimer) {
      clearInterval(langAutoTimer);
      langAutoTimer = null;
    }
    if (enabled) {
      btnLangAuto.textContent = '🔄 Auto 5s: ON';
      btnLangAuto.classList.add('active');
      langAutoTimer = setInterval(() => {
        const curIdx = LANG_ORDER.indexOf(engine.lang);
        const nextLang = LANG_ORDER[(curIdx + 1) % LANG_ORDER.length];
        setLang(nextLang, false);
      }, 5000);
    } else {
      btnLangAuto.textContent = '🔄 Auto 5s: OFF';
      btnLangAuto.classList.remove('active');
    }
    if (fromUser) broadcastRemote({ action: 'auto5s', value: enabled });
  };

  langBtns.forEach((b) => {
    b.addEventListener('click', () => {
      if (langAutoTimer) setAuto5s(false, true);
      setLang(b.dataset.lang || 'en', true);
    });
  });

  btnLangAuto.addEventListener('click', () => {
    setAuto5s(!langAutoTimer, true);
  });

  // Interaction Mode Switcher: Real Only | Hybrid | Fictive
  const setMode = (mode, fromUser = false) => {
    modeBtns.forEach((el) => el.classList.toggle('active', el.dataset.mode === mode));
    if (mode !== 'real') ensureStarted();
    engine.setInteractionMode(mode);
    if (fromUser) broadcastRemote({ action: 'mode', value: mode });
  };

  modeBtns.forEach((b) => {
    b.addEventListener('click', () => setMode(b.dataset.mode || 'real', true));
  });

  // 1-Click Copy OBS / TikTok LIVE Studio Browser Source URL
  btnCopyObs.addEventListener('click', async () => {
    const q = new URLSearchParams();
    q.set('obs', '1');
    q.set('autostart', '1');
    q.set('aspect', engine.aspect || '9:16');
    q.set('lang', engine.lang || 'en');
    q.set('mode', engine.interactionMode || 'hybrid');
    if (langAutoTimer) q.set('auto5s', '1');
    const tt = inputTtUser.value.trim();
    if (tt) q.set('tiktok', tt);
    const fullUrl = `${window.location.origin}/?${q.toString()}`;
    try {
      await navigator.clipboard.writeText(fullUrl);
      btnCopyObs.textContent = '✅ Copied! Paste in TikTok LIVE Studio → Browser Source';
      setTimeout(() => {
        btnCopyObs.textContent = '📋 Copy Browser Source Link (Anti-Freeze OBS / TikTok)';
      }, 2800);
    } catch {
      window.prompt('Copy this Browser Source URL into TikTok LIVE Studio / OBS:', fullUrl);
    }
  });

  inputBpm.addEventListener('change', () => {
    const v = Math.max(80, Math.min(170, Number(inputBpm.value) || 126));
    engine.bpm = v;
    inputBpm.value = String(v);
    broadcastRemote({ action: 'bpm', value: v });
  });

  const sendCurrent = () => {
    const msg = inputMsg.value.trim();
    if (!msg) return;
    const u = inputUser.value.trim() || '@viewer';
    ensureStarted();
    engine.handleChatMessage(u, msg, true);
    broadcastRemote({ action: 'chat', user: u, text: msg });
    inputMsg.value = '';
  };

  btnSend.addEventListener('click', sendCurrent);
  inputMsg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendCurrent();
  });

  btnDrop.addEventListener('click', () => {
    const u = inputUser.value.trim() || '@viewer';
    ensureStarted();
    engine.triggerDropVote(u);
    broadcastRemote({ action: 'drop', user: u });
  });

  btnLike.addEventListener('click', () => {
    ensureStarted();
    engine.triggerLike(1);
    broadcastRemote({ action: 'like' });
  });

  btnSub.addEventListener('click', () => {
    const u = inputUser.value.trim() || '@follower';
    ensureStarted();
    engine.triggerSubscribe(u);
    broadcastRemote({ action: 'sub', user: u });
  });

  btnGift.addEventListener('click', () => {
    const u = inputUser.value.trim() || '@gifter';
    ensureStarted();
    engine.triggerGift(u, 'Rose', 1);
    broadcastRemote({ action: 'gift', user: u, giftName: 'Rose' });
  });

  // --- SINGLETON SERVER-SIDE TIKTOK LIVE CONNECTOR (zero duplicate connections!) ---
  let ttConnected = false;

  function handleHubStatus(msg) {
    if (!msg) return;
    if (msg.state === 'connected') {
      ttConnected = true;
      btnTt.textContent = 'Disconnect';
      if (msg.username && !inputTtUser.value.trim()) inputTtUser.value = msg.username;
      ttStatus.textContent = `🟢 ${msg.message}`;
    } else if (msg.state === 'connecting') {
      ttConnected = true;
      btnTt.textContent = 'Disconnect';
      ttStatus.textContent = `⏳ ${msg.message}`;
    } else if (msg.state === 'error') {
      ttConnected = false;
      btnTt.textContent = 'Connect';
      ttStatus.textContent = `❌ ${msg.message}`;
    } else if (msg.state === 'disconnected') {
      ttConnected = false;
      btnTt.textContent = 'Connect';
      ttStatus.textContent = `ℹ️ ${msg.message}`;
    } else if (msg.state === 'chat') {
      ttStatus.textContent = msg.message;
    } else if (msg.message) {
      ttStatus.textContent = msg.message;
    }
  }

  function disconnectTikTok() {
    ttConnected = false;
    engine.isLiveConnected = false;
    btnTt.textContent = 'Connect';
    ttStatus.textContent = 'Disconnecting...';
    fetch('/api/remote-cmd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'tiktok_disconnect', senderId }),
    }).catch(() => {});
  }

  function connectTikTok(rawUser, rawSignKey = '') {
    const raw = (rawUser || '').trim();
    if (!raw) {
      ttStatus.textContent = '⚠️ Paste your TikTok @username or Live URL first';
      return;
    }
    inputTtUser.value = raw;
    ensureStarted();
    ttConnected = true;
    btnTt.textContent = 'Disconnect';
    ttStatus.textContent = `⏳ Connecting to @${raw}...`;
    fetch('/api/remote-cmd', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ action: 'tiktok_connect', username: raw, signApiKey: rawSignKey, senderId }),
    }).catch(() => {});
  }

  btnTt.addEventListener('click', () => {
    if (ttConnected) {
      disconnectTikTok();
    } else {
      connectTikTok(inputTtUser.value, inputTtKey?.value.trim() || '');
    }
  });

  // --- OPTIONAL YOUTUBE LIVE CHAT API POLLER ---
  let ytTimer = null;
  let ytChatId = null;
  let ytNextPageToken = '';
  let lastYtLikes = 0;

  function extractVideoId(raw) {
    const s = (raw || '').trim();
    const m = s.match(/(?:v=|\/live\/|youtu\.be\/)([A-Za-z0-9_-]{11})/);
    return m ? m[1] : s.slice(0, 11);
  }

  function disconnectYouTube() {
    if (ytTimer) {
      clearTimeout(ytTimer);
      ytTimer = null;
    }
    ytChatId = null;
    ytNextPageToken = '';
    btnYt.textContent = 'Connect';
    ytStatus.textContent = 'Disconnected from YouTube Live.';
  }

  async function pollYouTube(apiKey, videoId) {
    try {
      const chatUrl = `https://www.googleapis.com/youtube/v3/liveChat/messages?liveChatId=${encodeURIComponent(
        ytChatId
      )}&part=snippet,authorDetails&key=${encodeURIComponent(apiKey)}${
        ytNextPageToken ? `&pageToken=${encodeURIComponent(ytNextPageToken)}` : ''
      }`;
      const chatRes = await fetch(chatUrl);
      if (!chatRes.ok) throw new Error(`Chat API ${chatRes.status}`);
      const chatData = await chatRes.json();
      ytNextPageToken = chatData.nextPageToken || ytNextPageToken;
      for (const item of chatData.items || []) {
        const author = item.authorDetails?.displayName || 'viewer';
        const text = item.snippet?.displayMessage || '';
        if (text) engine.handleChatMessage(`@${author}`, text, true);
      }

      const vidRes = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,statistics&id=${encodeURIComponent(
          videoId
        )}&key=${encodeURIComponent(apiKey)}`
      );
      if (vidRes.ok) {
        const vj = await vidRes.json();
        const item = vj.items?.[0];
        const conc = Number(item?.liveStreamingDetails?.concurrentViewers || 0);
        const likes = Number(item?.statistics?.likeCount || 0);
        if (conc > 0) engine.setViewers(conc);
        if (likes > lastYtLikes && lastYtLikes > 0) {
          engine.triggerLike(Math.min(5, likes - lastYtLikes));
        }
        if (likes > 0) lastYtLikes = likes;
      }

      const waitMs = Math.max(2500, Number(chatData.pollingIntervalMillis) || 4000);
      ytStatus.textContent = `🟢 Connected · v(t)=${engine.viewers} · ♥ ${engine.likes}`;
      ytTimer = setTimeout(() => pollYouTube(apiKey, videoId), waitMs);
    } catch (err) {
      ytStatus.textContent = `❌ YT poll error: ${err.message}`;
      ytTimer = setTimeout(() => pollYouTube(apiKey, videoId), 6000);
    }
  }

  btnYt.addEventListener('click', async () => {
    if (ytTimer) {
      disconnectYouTube();
      return;
    }
    const apiKey = inputYtKey.value.trim();
    const videoId = extractVideoId(inputYtVid.value);
    if (!apiKey || !videoId) {
      ytStatus.textContent = '⚠️ Enter both API Key and Live Video ID/URL';
      return;
    }
    engine.setPlatform('youtube');
    ytStatus.textContent = '⏳ Connecting to YouTube Live Chat...';
    try {
      const res = await fetch(
        `https://www.googleapis.com/youtube/v3/videos?part=liveStreamingDetails,statistics&id=${encodeURIComponent(
          videoId
        )}&key=${encodeURIComponent(apiKey)}`
      );
      const data = await res.json();
      const liveChatId = data.items?.[0]?.liveStreamingDetails?.activeLiveChatId;
      if (!liveChatId) throw new Error('No active live chat found on this video');
      ytChatId = liveChatId;
      lastYtLikes = Number(data.items?.[0]?.statistics?.likeCount || 0);
      if (lastYtLikes > 0) engine.likes = lastYtLikes;
      ensureStarted();
      btnYt.textContent = 'Disconnect';
      pollYouTube(apiKey, videoId);
    } catch (err) {
      ytStatus.textContent = `❌ ${err.message}`;
    }
  });

  return {
    senderId,
    handleHubStatus,
    setAspect: (a) => setAspect(a, false),
    setLang: (l) => setLang(l, false),
    setAuto5s: (on) => setAuto5s(on, false),
    setMode: (m) => setMode(m, false),
    connectTikTok: (u, k) => connectTikTok(u, k),
    disconnectTikTok: () => disconnectTikTok(),
    syncButton: () => {
      btnToggle.textContent = engine.isRunning ? '⏸ Stop Live Engine' : '▶ Start Live Engine';
    },
  };
}

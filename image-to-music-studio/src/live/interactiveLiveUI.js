/**
 * Interactive Live Studio Panel UI:
 * - Language Switcher: English (EN) / Français (FR) / العربية (AR)
 * - Real-time TikTok Live Connector (NO API KEY — just paste @username or TikTok Live URL!)
 * - Optional YouTube Live Chat API v3 Connector
 * - Local simulator, Auto-Chat bot, 1-click triggers (DROP, Like, Follow, Gift), & OBS Clean Stage
 */
export function initInteractiveLiveUI(container, engine, { onToggleObs } = {}) {
  container.innerHTML = `
    <div class="ctrl-section-label">📡 Interactive Live (TikTok &amp; YouTube)</div>
    <div class="fractal-row-2">
      <button id="live-btn-toggle" class="btn primary" type="button">▶ Start Live Engine</button>
      <button id="live-btn-obs" class="btn" type="button" title="Toggle clean 9:16 OBS / TikTok Live Studio stage">📺 OBS Stage</button>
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
      <button class="chip-btn live-mode-btn active" data-mode="real" type="button" title="Only real TikTok/YouTube Live events & manual input">🔴 Real Only</button>
      <button class="chip-btn live-mode-btn" data-mode="hybrid" type="button" title="Real viewers take #1 priority; fictive comments auto-fill quiet lulls without touching real stats">🔀 Hybrid</button>
      <button class="chip-btn live-mode-btn" data-mode="fictive" type="button" title="Full simulated live stream for previewing & testing">🤖 Fictive</button>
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

  const ensureStarted = () => {
    if (!engine.isRunning) {
      engine.start();
      btnToggle.textContent = '⏸ Stop Live Engine';
    }
  };

  btnToggle.addEventListener('click', () => {
    if (engine.isRunning) {
      engine.stop();
      btnToggle.textContent = '▶ Start Live Engine';
    } else {
      engine.start();
      btnToggle.textContent = '⏸ Stop Live Engine';
    }
  });

  btnObs.addEventListener('click', () => {
    if (onToggleObs) onToggleObs();
  });

  // Language switcher (EN / FR / AR) + Auto-cycle every 5 seconds
  const LANG_ORDER = ['en', 'fr', 'ar'];
  let langAutoTimer = null;

  const applyLang = (lang) => {
    langBtns.forEach((el) => el.classList.toggle('active', el.dataset.lang === lang));
    engine.setLanguage(lang);
  };

  langBtns.forEach((b) => {
    b.addEventListener('click', () => {
      if (langAutoTimer) {
        clearInterval(langAutoTimer);
        langAutoTimer = null;
        btnLangAuto.textContent = '🔄 Auto 5s: OFF';
        btnLangAuto.classList.remove('active');
      }
      applyLang(b.dataset.lang || 'en');
    });
  });

  btnLangAuto.addEventListener('click', () => {
    if (langAutoTimer) {
      clearInterval(langAutoTimer);
      langAutoTimer = null;
      btnLangAuto.textContent = '🔄 Auto 5s: OFF';
      btnLangAuto.classList.remove('active');
    } else {
      btnLangAuto.textContent = '🔄 Auto 5s: ON';
      btnLangAuto.classList.add('active');
      langAutoTimer = setInterval(() => {
        const curIdx = LANG_ORDER.indexOf(engine.lang);
        const nextLang = LANG_ORDER[(curIdx + 1) % LANG_ORDER.length];
        applyLang(nextLang);
      }, 5000);
    }
  });

  inputBpm.addEventListener('change', () => {
    const v = Math.max(80, Math.min(170, Number(inputBpm.value) || 126));
    engine.bpm = v;
    inputBpm.value = String(v);
  });

  const sendCurrent = () => {
    const msg = inputMsg.value.trim();
    if (!msg) return;
    ensureStarted();
    engine.handleChatMessage(inputUser.value.trim() || '@viewer', msg);
    inputMsg.value = '';
  };

  btnSend.addEventListener('click', sendCurrent);
  inputMsg.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') sendCurrent();
  });

  btnDrop.addEventListener('click', () => {
    ensureStarted();
    engine.triggerDropVote(inputUser.value.trim() || '@viewer');
  });

  btnLike.addEventListener('click', () => {
    ensureStarted();
    engine.triggerLike(1);
  });

  btnSub.addEventListener('click', () => {
    ensureStarted();
    engine.triggerSubscribe(inputUser.value.trim() || '@follower');
  });

  // Interaction Mode Switcher: Real Only | Hybrid (Real + Auto-Fill) | Fictive
  modeBtns.forEach((b) => {
    b.addEventListener('click', () => {
      const mode = b.dataset.mode || 'real';
      modeBtns.forEach((el) => el.classList.toggle('active', el === b));
      if (mode !== 'real') ensureStarted();
      engine.setInteractionMode(mode);
    });
  });

  btnGift.addEventListener('click', () => {
    ensureStarted();
    engine.triggerGift(inputUser.value.trim() || '@gifter', 'Rose', 1);
  });

  // --- REAL TIKTOK LIVE SSE CONNECTOR (NO API KEY NEEDED!) ---
  let ttEventSource = null;

  function disconnectTikTok(keepStatus = false) {
    if (ttEventSource) {
      ttEventSource.close();
      ttEventSource = null;
    }
    engine.isLiveConnected = false;
    btnTt.textContent = 'Connect';
    if (!keepStatus) ttStatus.textContent = 'Disconnected from TikTok Live.';
  }

  btnTt.addEventListener('click', () => {
    if (ttEventSource) {
      disconnectTikTok(false);
      return;
    }
    const raw = inputTtUser.value.trim();
    if (!raw) {
      ttStatus.textContent = '⚠️ Paste your TikTok @username or Live URL first';
      return;
    }
    engine.setPlatform('tiktok');
    ensureStarted();
    ttStatus.textContent = '⏳ Connecting to TikTok Live...';
    btnTt.textContent = 'Disconnect';

    const signKey = inputTtKey?.value.trim() || '';
    const url = `/api/tiktok-live?username=${encodeURIComponent(raw)}${signKey ? `&signApiKey=${encodeURIComponent(signKey)}` : ''}`;
    let lastErrorText = '';
    ttEventSource = new EventSource(url);
    ttEventSource.onmessage = (ev) => {
      try {
        const msg = JSON.parse(ev.data);
        if (msg.type === 'init') {
          engine.isLiveConnected = true;
          if (typeof msg.followers === 'number' && msg.followers >= 0) engine.subscribers = msg.followers;
          if (typeof msg.likes === 'number' && msg.likes >= 0) engine.likes = msg.likes;
          if (typeof msg.viewers === 'number' && msg.viewers > 0) engine.setViewers(msg.viewers);
          engine.render();
        } else if (msg.type === 'chat') {
          engine.handleChatMessage(msg.user, msg.text, true);
          ttStatus.textContent = `💬 ${msg.user}: ${msg.text.slice(0, 26)}`;
        } else if (msg.type === 'like') {
          const delta = Math.max(1, Number(msg.count || 1));
          engine.triggerLike(Math.min(3, Math.max(1, Math.round(delta / 3))));
          if (typeof msg.totalLikes === 'number' && msg.totalLikes > 0) {
            engine.likes = msg.totalLikes;
          }
        } else if (msg.type === 'follow') {
          engine.triggerSubscribe(msg.user);
        } else if (msg.type === 'share') {
          engine.triggerLike(1);
        } else if (msg.type === 'gift') {
          engine.triggerGift(msg.user, msg.giftName, msg.repeatCount);
        } else if (msg.type === 'viewers') {
          engine.setViewers(msg.viewers);
        } else if (msg.type === 'status') {
          if (msg.state === 'connected') {
            ttStatus.textContent = `🟢 ${msg.message}`;
          } else if (msg.state === 'error') {
            lastErrorText = `❌ ${msg.message}`;
            ttStatus.textContent = lastErrorText;
            disconnectTikTok(true);
          } else if (msg.state === 'warn') {
            ttStatus.textContent = `⚠️ ${msg.message}`;
          } else {
            ttStatus.textContent = `ℹ️ ${msg.message}`;
          }
        }
      } catch {}
    };
    ttEventSource.onerror = () => {
      if (!lastErrorText) {
        ttStatus.textContent = '❌ TikTok connection dropped (user offline or sign server rate limit — try adding a free EulerStream key).';
      }
      disconnectTikTok(true);
    };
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
        if (text) engine.handleChatMessage(`@${author}`, text);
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
    syncButton: () => {
      btnToggle.textContent = engine.isRunning ? '⏸ Stop Live Engine' : '▶ Start Live Engine';
    },
    cleanup: () => {
      if (langAutoTimer) {
        clearInterval(langAutoTimer);
        langAutoTimer = null;
        btnLangAuto.textContent = '🔄 Auto 5s: OFF';
        btnLangAuto.classList.remove('active');
      }
      if (ttEventSource) disconnectTikTok(true);
      if (ytTimer) disconnectYouTube();
    },
  };
}

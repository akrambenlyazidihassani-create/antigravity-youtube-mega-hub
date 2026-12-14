(() => {
  const manifest = window.TRAINING_MANIFEST;
  if (!manifest) {
    console.error("TRAINING_MANIFEST not loaded!");
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const RECORD_MODE = params.get("record") === "1";
  if (RECORD_MODE) {
    document.body.classList.add("record-mode");
  }

  // DOM References
  const stageContainer = document.getElementById("stageContainer");
  const chapterPillsEl = document.getElementById("chapterPills");
  const topTimeBadge = document.getElementById("topTimeBadge");
  const introScreen = document.getElementById("introScreen");
  const outroScreen = document.getElementById("outroScreen");
  const tabAccueil = document.getElementById("tabAccueil");
  const tabInsertion = document.getElementById("tabInsertion");
  const ribbonAccueil = document.getElementById("ribbonAccueil");
  const ribbonInsertion = document.getElementById("ribbonInsertion");
  const btnBold = document.getElementById("btnBold");
  const btnBorders = document.getElementById("btnBorders");
  const btnFill = document.getElementById("btnFill");
  const btnFontColor = document.getElementById("btnFontColor");
  const btnCurrency = document.getElementById("btnCurrency");
  const btnAutoFit = document.getElementById("btnAutoFit");
  const btnAutoSum = document.getElementById("btnAutoSum");
  const btnInsertChart = document.getElementById("btnInsertChart");
  const numFormatBox = document.getElementById("numFormatBox");
  const btnSaveQat = document.getElementById("btnSaveQat");
  const savedTag = document.getElementById("savedTag");
  const nameBox = document.getElementById("nameBox");
  const formulaBar = document.getElementById("formulaBar");
  const colGroup = document.getElementById("colGroup");
  const tableHead = document.getElementById("tableHead");
  const tableBody = document.getElementById("tableBody");
  const selectionBox = document.getElementById("selectionBox");
  const fillDragBox = document.getElementById("fillDragBox");
  const refBox1 = document.getElementById("refBox1");
  const refBox2 = document.getElementById("refBox2");
  const chartCard = document.getElementById("chartCard");
  const chartSvg = document.getElementById("chartSvg");
  const statusSum = document.getElementById("statusSum");
  const highlightRing = document.getElementById("highlightRing");
  const calloutBadge = document.getElementById("calloutBadge");
  const shortcutToast = document.getElementById("shortcutToast");
  const shortcutKey = document.getElementById("shortcutKey");
  const shortcutDesc = document.getElementById("shortcutDesc");
  const saveToast = document.getElementById("saveToast");
  const simCursor = document.getElementById("simCursor");
  const clickRipple = document.getElementById("clickRipple");
  const subtitleWrap = document.getElementById("subtitleWrap");
  const subtitlePill = document.getElementById("subtitlePill");

  // Player Controls
  const btnPlayPause = document.getElementById("btnPlayPause");
  const btnPrev = document.getElementById("btnPrev");
  const btnNext = document.getElementById("btnNext");
  const scrubber = document.getElementById("scrubber");
  const playerTime = document.getElementById("playerTime");
  const speedSelect = document.getElementById("speedSelect");
  const btnSubToggle = document.getElementById("btnSubToggle");
  const btnMute = document.getElementById("btnMute");

  // Grid Constants
  const COLS = ["A", "B", "C", "D", "E", "F", "G", "H"];
  const NUM_ROWS = 12;
  const ROW_HDR_W = 56;
  const COL_HDR_H = 36;
  const ROW_H = 48;
  const BASE_WIDTHS = [180, 130, 155, 165, 220, 310, 310, 322]; // sum + 56 = 1848
  const FIT_WIDTHS  = [225, 145, 195, 185, 250, 260, 260, 272]; // sum + 56 = 1848

  // Build Table Skeleton Once
  const colEls = [];
  const colHdrEls = [];
  const rowHdrEls = [];
  const cellEls = [];

  function initGrid() {
    const rhCol = document.createElement("col");
    rhCol.style.width = ROW_HDR_W + "px";
    colGroup.appendChild(rhCol);

    const trHead = document.createElement("tr");
    const cornerTh = document.createElement("th");
    cornerTh.textContent = "◢";
    cornerTh.style.color = "#94A3B8";
    trHead.appendChild(cornerTh);

    COLS.forEach((c, idx) => {
      const col = document.createElement("col");
      col.style.width = BASE_WIDTHS[idx] + "px";
      colGroup.appendChild(col);
      colEls.push(col);

      const th = document.createElement("th");
      th.textContent = c;
      trHead.appendChild(th);
      colHdrEls.push(th);
    });
    tableHead.appendChild(trHead);

    for (let r = 0; r < NUM_ROWS; r++) {
      const tr = document.createElement("tr");
      const rth = document.createElement("td");
      rth.className = "row-header";
      rth.textContent = String(r + 1);
      tr.appendChild(rth);
      rowHdrEls.push(rth);

      const rowArr = [];
      for (let c = 0; c < COLS.length; c++) {
        const td = document.createElement("td");
        tr.appendChild(td);
        rowArr.push(td);
      }
      cellEls.push(rowArr);
      tableBody.appendChild(tr);
    }
  }

  // Build Chapter Pills
  const pillEls = [];
  function initChapterPills() {
    manifest.scenes.forEach((sc, idx) => {
      const pill = document.createElement("div");
      pill.className = "chapter-pill";
      pill.textContent = sc.short_title;
      pill.addEventListener("click", () => {
        if (!RECORD_MODE) {
          seekTo(sc.start_time);
          playAudio();
        }
      });
      chapterPillsEl.appendChild(pill);
      pillEls.push(pill);
    });
  }

  // Utilities
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * clamp(t, 0, 1);
  const easeOutCubic = (t) => 1 - Math.pow(1 - clamp(t, 0, 1), 3);
  const easeInOutCubic = (t) => {
    const x = clamp(t, 0, 1);
    return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
  };

  function formatTime(sec) {
    const s = Math.max(0, Math.floor(sec));
    const m = Math.floor(s / 60);
    const r = s % 60;
    return `${String(m).padStart(2, "0")}:${String(r).padStart(2, "0")}`;
  }

  function getCellRect(c1, r1, c2, r2, widths) {
    let left = ROW_HDR_W;
    for (let i = 0; i < c1; i++) left += widths[i];
    let width = 0;
    for (let i = c1; i <= c2; i++) width += widths[i];
    const top = COL_HDR_H + r1 * ROW_H;
    const height = (r2 - r1 + 1) * ROW_H;
    return { left, top, width, height };
  }

  function placeBox(el, rect, show = true) {
    if (!show || !rect) {
      el.style.display = "none";
      return;
    }
    el.style.display = "block";
    el.style.left = rect.left + "px";
    el.style.top = rect.top + "px";
    el.style.width = rect.width + "px";
    el.style.height = rect.height + "px";
  }

  function formatFormulaHTML(str, showCursor = false) {
    if (!str) return "";
    const esc = (s) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    let html;
    if (str.startsWith("=")) {
      const tokenRe = /("[^"]*"|\b(?:SOMME|MOYENNE|SI)\b|\b(?:D2:D5|B2|D2)\b|\bC2\b|^=)/g;
      let last = 0;
      html = "";
      let m;
      while ((m = tokenRe.exec(str)) !== null) {
        if (m.index > last) html += esc(str.slice(last, m.index));
        const tok = m[0];
        let cls = "";
        if (tok === "=") cls = "f-eq";
        else if (tok.startsWith('"')) cls = "f-str";
        else if (tok === "SOMME" || tok === "MOYENNE" || tok === "SI") cls = "f-fn";
        else if (tok === "C2") cls = "f-ref2";
        else cls = "f-ref1";
        html += `<span class="${cls}">${esc(tok)}</span>`;
        last = tokenRe.lastIndex;
      }
      if (last < str.length) html += esc(str.slice(last));
    } else {
      html = esc(str);
    }
    if (showCursor) html += '<span class="f-cursor"></span>';
    return html;
  }

  function setCursor(x, y, visible = true, clickProgress = -1) {
    if (!visible) {
      simCursor.style.display = "none";
      clickRipple.style.display = "none";
      return;
    }
    simCursor.style.display = "block";
    simCursor.style.left = x + "px";
    simCursor.style.top = y + "px";
    if (clickProgress >= 0 && clickProgress <= 1) {
      const e = easeOutCubic(clickProgress);
      clickRipple.style.display = "block";
      clickRipple.style.left = (x + 4) + "px";
      clickRipple.style.top = (y + 4) + "px";
      clickRipple.style.opacity = String(1 - e);
      clickRipple.style.transform = `translate(-50%, -50%) scale(${0.4 + e * 1.15})`;
    } else {
      clickRipple.style.display = "none";
    }
  }

  function showCallout(ringRect, badgePos, title, sub) {
    if (ringRect) {
      highlightRing.style.display = "block";
      highlightRing.style.left = ringRect.left + "px";
      highlightRing.style.top = ringRect.top + "px";
      highlightRing.style.width = ringRect.width + "px";
      highlightRing.style.height = ringRect.height + "px";
    } else {
      highlightRing.style.display = "none";
    }
    if (badgePos && title) {
      calloutBadge.style.display = "block";
      calloutBadge.style.left = badgePos.left + "px";
      calloutBadge.style.top = badgePos.top + "px";
      calloutBadge.innerHTML = `${title}${sub ? `<span class="cb-sub">${sub}</span>` : ""}`;
    } else {
      calloutBadge.style.display = "none";
    }
  }

  function showShortcut(keyText, descText) {
    if (!keyText) {
      shortcutToast.style.display = "none";
      return;
    }
    shortcutToast.style.display = "flex";
    shortcutKey.textContent = keyText;
    shortcutDesc.textContent = descText;
  }

  // Render SVG Bar Chart
  function renderChart(progress, highlightFirst = false) {
    const data = [
      { label: "Ordinateur", val: 1700, display: "1 700 €", color: "#107C41" },
      { label: "Écran",      val: 1280, display: "1 280 €", color: "#16A34A" },
      { label: "Clavier",    val: 520,  display: "520 €",   color: "#22C55E" },
      { label: "Souris",     val: 375,  display: "375 €",   color: "#4ADE80" },
    ];
    const maxVal = 2000;
    const chartLeft = 68;
    const chartRight = 595;
    const chartTop = 26;
    const chartBottom = 312;
    const chartH = chartBottom - chartTop;

    let svg = "";
    // Gridlines
    [0, 500, 1000, 1500, 2000].forEach((v) => {
      const y = chartBottom - (v / maxVal) * chartH;
      svg += `<line x1="${chartLeft}" y1="${y}" x2="${chartRight}" y2="${y}" stroke="#E2E8F0" stroke-width="1.5" />`;
      svg += `<text x="${chartLeft - 10}" y="${y + 5}" text-anchor="end" fill="#64748B" font-size="13" font-weight="600">${v === 0 ? "0 €" : v.toLocaleString("fr-FR") + " €"}</text>`;
    });

    // Bars
    const slotW = (chartRight - chartLeft) / data.length;
    const barW = 78;
    data.forEach((d, idx) => {
      const delay = idx * 0.12;
      const localP = easeOutCubic((progress - delay) / 0.55);
      const h = (d.val / maxVal) * chartH * localP;
      const x = chartLeft + idx * slotW + (slotW - barW) / 2;
      const y = chartBottom - h;
      const isHi = highlightFirst && idx === 0;

      if (isHi) {
        svg += `<rect x="${x - 6}" y="${y - 6}" width="${barW + 12}" height="${h + 6}" rx="10" fill="none" stroke="#F59E0B" stroke-width="4" />`;
      }
      svg += `<rect x="${x}" y="${y}" width="${barW}" height="${Math.max(0, h)}" rx="7" fill="${isHi ? "#0B5C2F" : d.color}" />`;
      if (localP > 0.35) {
        svg += `<text x="${x + barW / 2}" y="${y - 10}" text-anchor="middle" fill="#0F172A" font-size="15" font-weight="800" opacity="${clamp((localP - 0.35) * 2, 0, 1)}">${d.display}</text>`;
      }
      svg += `<text x="${x + barW / 2}" y="${chartBottom + 26}" text-anchor="middle" fill="#334155" font-size="15.5" font-weight="700">${d.label}</text>`;
    });

    // Base axis
    svg += `<line x1="${chartLeft}" y1="${chartBottom}" x2="${chartRight}" y2="${chartBottom}" stroke="#94A3B8" stroke-width="2" />`;
    chartSvg.innerHTML = svg;
  }

  // Raw Data Definitions
  const HEADERS = ["Produit", "Quantité", "Prix unitaire", "Total"];
  const ROWS_DATA = [
    ["Ordinateur", "2",  "850", "1 700 €", "Objectif atteint"],
    ["Souris",     "15", "25",  "375 €",   "À améliorer"],
    ["Clavier",    "8",  "65",  "520 €",   "À améliorer"],
    ["Écran",      "4",  "320", "1 280 €", "Objectif atteint"],
  ];

  // Reset all visual states before rendering frame
  function resetFrameState() {
    introScreen.style.display = "none";
    introScreen.style.opacity = "0";
    outroScreen.style.display = "none";
    outroScreen.style.opacity = "0";

    tabAccueil.classList.add("active");
    tabInsertion.classList.remove("active");
    ribbonAccueil.style.display = "flex";
    ribbonInsertion.style.display = "none";

    [btnBold, btnBorders, btnFill, btnFontColor, btnCurrency, btnAutoFit, btnAutoSum, btnInsertChart].forEach((b) =>
      b.classList.remove("active-btn")
    );
    btnSaveQat.classList.remove("highlight-pulse");
    savedTag.style.display = "none";
    numFormatBox.textContent = "Standard ▾";

    colHdrEls.forEach((th) => th.classList.remove("col-active"));
    rowHdrEls.forEach((td) => td.classList.remove("row-active"));

    for (let r = 0; r < NUM_ROWS; r++) {
      for (let c = 0; c < COLS.length; c++) {
        const td = cellEls[r][c];
        td.className = "";
        td.textContent = "";
      }
    }

    placeBox(selectionBox, null, false);
    placeBox(fillDragBox, null, false);
    placeBox(refBox1, null, false);
    placeBox(refBox2, null, false);
    chartCard.style.opacity = "0";
    chartCard.style.transform = "scale(0.92) translateY(16px)";
    saveToast.style.display = "none";
    showCallout(null, null, null, null);
    showShortcut(null, null);
    setCursor(0, 0, false);
    statusSum.textContent = "0 €";
    nameBox.textContent = "A1";
    formulaBar.innerHTML = "";
  }

  function applyColumnWidths(fitAlpha) {
    const widths = BASE_WIDTHS.map((w, i) => lerp(w, FIT_WIDTHS[i], easeInOutCubic(fitAlpha)));
    widths.forEach((w, i) => {
      colEls[i].style.width = w.toFixed(1) + "px";
    });
    return widths;
  }

  function highlightHeaders(c1, r1, c2 = c1, r2 = r1) {
    for (let c = c1; c <= c2; c++) colHdrEls[c].classList.add("col-active");
    for (let r = r1; r <= r2; r++) rowHdrEls[r].classList.add("row-active");
  }

  function populateBaseTable({
    showHeaders = true,
    showData = true,
    formatHeader = false,
    formatBorders = false,
    formatCurrency = false,
    showTotalD2 = false,
    showTotalD3to5 = false,
    showSumRow = false,
    showAvgRow = false,
    showStatusHeader = false,
    showStatusE2 = false,
    showStatusE3to5 = false,
  }) {
    if (showHeaders) {
      HEADERS.forEach((h, c) => {
        cellEls[0][c].textContent = h;
        if (formatHeader) cellEls[0][c].classList.add("fmt-header");
      });
    }
    if (showStatusHeader) {
      cellEls[0][4].textContent = "Statut";
      if (formatHeader) cellEls[0][4].classList.add("fmt-header");
    }

    if (showData) {
      ROWS_DATA.forEach((row, idx) => {
        const r = idx + 1;
        cellEls[r][0].textContent = row[0];
        cellEls[r][1].textContent = row[1];
        cellEls[r][1].classList.add("cell-num");
        cellEls[r][2].textContent = formatCurrency ? `${row[2]} €` : row[2];
        cellEls[r][2].classList.add("cell-num");

        const maxCol = showStatusHeader ? 4 : 3;
        if (formatBorders) {
          for (let c = 0; c <= maxCol; c++) {
            cellEls[r][c].classList.add("fmt-data");
            if (idx % 2 === 1) cellEls[r][c].classList.add("fmt-stripe");
          }
        }

        if ((idx === 0 && showTotalD2) || (idx > 0 && showTotalD3to5)) {
          cellEls[r][3].textContent = row[3];
          cellEls[r][3].classList.add("cell-num");
        }

        if ((idx === 0 && showStatusE2) || (idx > 0 && showStatusE3to5)) {
          const isOk = row[4] === "Objectif atteint";
          cellEls[r][4].innerHTML = `<span class="status-pill ${isOk ? "ok" : "warn"}">${row[4]}</span>`;
          cellEls[r][4].classList.add("cell-center");
        }
      });
    }

    if (showSumRow) {
      cellEls[5][0].textContent = "Total général";
      for (let c = 0; c <= 2; c++) cellEls[5][c].classList.add("fmt-total-label");
      cellEls[5][3].textContent = "3 875 €";
      cellEls[5][3].classList.add("cell-num", "fmt-total-val");
      statusSum.textContent = "3 875 €";
    } else if (showTotalD3to5) {
      statusSum.textContent = "3 875 €";
    } else if (showTotalD2) {
      statusSum.textContent = "1 700 €";
    }

    if (showAvgRow) {
      cellEls[6][0].textContent = "Moyenne";
      for (let c = 0; c <= 2; c++) cellEls[6][c].classList.add("fmt-avg-label");
      cellEls[6][3].textContent = "968,75 €";
      cellEls[6][3].classList.add("cell-num", "fmt-avg-val");
    }
  }

  // Find active scene & subtitle at time t
  function findSceneAt(t) {
    const clamped = clamp(t, 0, manifest.total_duration - 0.001);
    for (let i = 0; i < manifest.scenes.length; i++) {
      const sc = manifest.scenes[i];
      if (clamped >= sc.start_time && clamped < sc.end_time) {
        return { index: i, scene: sc, localT: clamped - sc.start_time };
      }
    }
    const lastIdx = manifest.scenes.length - 1;
    const lastSc = manifest.scenes[lastIdx];
    return { index: lastIdx, scene: lastSc, localT: lastSc.duration };
  }

  function getSubtitleAt(scene, localT) {
    const subs = scene.subtitles || [];
    for (let i = subs.length - 1; i >= 0; i--) {
      if (localT >= subs[i].offset - 0.05) {
        return subs[i].text;
      }
    }
    return subs[0] ? subs[0].text : scene.title;
  }

  // =========================================================================
  // MAIN DETERMINISTIC RENDER FUNCTION (drives both live player & MP4 export)
  // =========================================================================
  function renderAtTime(t) {
    const total = manifest.total_duration;
    const safeT = clamp(t, 0, total);
    const { index, scene, localT } = findSceneAt(safeT);
    const p = clamp(localT / Math.max(0.1, scene.audio_duration), 0, 1);

    // Update top header & chapter pills
    topTimeBadge.textContent = `${formatTime(safeT)} / ${formatTime(total)}`;
    pillEls.forEach((pill, i) => {
      pill.classList.toggle("active", i === index);
      pill.classList.toggle("done", i < index);
    });

    // Update subtitle
    subtitlePill.textContent = getSubtitleAt(scene, localT);

    // Reset stage
    resetFrameState();

    // ---------------- SCENE 1: INTRO ----------------
    if (index === 0) {
      applyColumnWidths(0);
      introScreen.style.display = "flex";
      const fadeOut = localT > scene.duration - 0.5 ? 1 - (localT - (scene.duration - 0.5)) / 0.5 : 1;
      introScreen.style.opacity = String(clamp(fadeOut, 0, 1));

      const cardTimes = [0.22, 0.36, 0.50, 0.65, 0.80];
      cardTimes.forEach((ct, i) => {
        const el = document.getElementById(`rc${i}`);
        const a = easeOutCubic((p - ct) / 0.12);
        el.style.opacity = String(a);
        el.style.transform = `translateY(${(1 - a) * 26}px)`;
      });
      return;
    }

    // ---------------- SCENE 2: INTERFACE ----------------
    if (index === 1) {
      const widths = applyColumnWidths(0);

      if (p < 0.28) {
        showCallout(
          { left: 40, top: 68, width: 1840, height: 138 },
          { left: 680, top: 222 },
          "1. Le Ruban (Ribbon)",
          "Regroupe tous vos outils par onglets : Accueil, Insertion, Formules, Données..."
        );
      } else if (p < 0.44) {
        nameBox.textContent = "A1";
        showCallout(
          { left: 44, top: 204, width: 124, height: 42 },
          { left: 192, top: 210 },
          "2. La Zone Nom",
          "Affiche l'adresse exacte de la cellule active (ex. A1, B2)"
        );
      } else if (p < 0.62) {
        nameBox.textContent = "A1";
        formulaBar.innerHTML = formatFormulaHTML("=SOMME(D2:D5)", false);
        showCallout(
          { left: 172, top: 204, width: 1704, height: 42 },
          { left: 660, top: 264 },
          "3. La Barre de formule (fx)",
          "Affiche et permet de modifier le contenu ou les formules de la cellule"
        );
      } else if (p < 0.76) {
        highlightHeaders(0, 0, 7, 0);
        rowHdrEls[0].classList.remove("row-active");
        showCallout(
          { left: 92, top: 248, width: 1790, height: 40 },
          { left: 680, top: 312 },
          "4. Les Colonnes (A, B, C...)",
          "Identifiées par des lettres en haut de la feuille de calcul"
        );
      } else if (p < 0.87) {
        for (let r = 0; r < NUM_ROWS; r++) rowHdrEls[r].classList.add("row-active");
        showCallout(
          { left: 36, top: 284, width: 60, height: 576 },
          { left: 128, top: 430 },
          "5. Les Lignes (1, 2, 3...)",
          "Identifiées par des chiffres sur le côté gauche"
        );
      } else {
        // Select B2!
        const rectB2 = getCellRect(1, 1, 1, 1, widths);
        highlightHeaders(1, 1);
        placeBox(selectionBox, rectB2, true);
        nameBox.textContent = "B2";
        const clickP = (p - 0.87) / 0.05;
        setCursor(36 + rectB2.left + rectB2.width * 0.5, 248 + rectB2.top + rectB2.height * 0.5, true, clickP <= 1 ? clickP : -1);
        showCallout(
          { left: 36 + rectB2.left - 4, top: 248 + rectB2.top - 4, width: rectB2.width + 8, height: rectB2.height + 8 },
          { left: 36 + rectB2.left + rectB2.width + 26, top: 248 + rectB2.top - 12 },
          "6. La Cellule B2",
          "Intersection de la colonne B et de la ligne 2"
        );
      }
      return;
    }

    // ---------------- SCENE 3: SAISIE DES DONNÉES ----------------
    if (index === 2) {
      const widths = applyColumnWidths(0);
      const entries = [
        // Headers
        { c: 0, r: 0, text: "Produit" },
        { c: 1, r: 0, text: "Quantité" },
        { c: 2, r: 0, text: "Prix unitaire" },
        { c: 3, r: 0, text: "Total" },
        // Rows
        { c: 0, r: 1, text: "Ordinateur" },
        { c: 1, r: 1, text: "2", num: true },
        { c: 2, r: 1, text: "850", num: true },
        { c: 0, r: 2, text: "Souris" },
        { c: 1, r: 2, text: "15", num: true },
        { c: 2, r: 2, text: "25", num: true },
        { c: 0, r: 3, text: "Clavier" },
        { c: 1, r: 3, text: "8", num: true },
        { c: 2, r: 3, text: "65", num: true },
        { c: 0, r: 4, text: "Écran" },
        { c: 1, r: 4, text: "4", num: true },
        { c: 2, r: 4, text: "320", num: true },
      ];

      const startP = 0.06;
      const endP = 0.78;
      const span = (endP - startP) / entries.length;
      let activeEntry = entries[entries.length - 1];

      entries.forEach((ent, idx) => {
        const s = startP + idx * span;
        const e = s + span;
        if (p >= e) {
          cellEls[ent.r][ent.c].textContent = ent.text;
          if (ent.num) cellEls[ent.r][ent.c].classList.add("cell-num");
        } else if (p >= s) {
          const lp = (p - s) / span;
          const nChars = Math.max(1, Math.ceil(lp * ent.text.length));
          const partial = ent.text.slice(0, nChars);
          cellEls[ent.r][ent.c].textContent = partial;
          if (ent.num) cellEls[ent.r][ent.c].classList.add("cell-num");
          activeEntry = { ...ent, partial, typing: true };
        }
      });

      if (p >= startP) {
        const rect = getCellRect(activeEntry.c, activeEntry.r, activeEntry.c, activeEntry.r, widths);
        highlightHeaders(activeEntry.c, activeEntry.r);
        placeBox(selectionBox, rect, true);
        nameBox.textContent = `${COLS[activeEntry.c]}${activeEntry.r + 1}`;
        formulaBar.innerHTML = formatFormulaHTML(activeEntry.partial || activeEntry.text, Boolean(activeEntry.typing));
      }

      if (p >= 0.78 && p < 0.90) {
        showShortcut("Entrée ↵", "Valider la cellule et descendre à la ligne suivante");
      } else if (p >= 0.90) {
        showShortcut("Tab ⇥", "Valider la cellule et passer à la colonne suivante");
      }
      return;
    }

    // ---------------- SCENE 4: MISE EN FORME ----------------
    if (index === 3) {
      const formatHeader = p >= 0.24;
      const formatBorders = p >= 0.48;
      const formatCurrency = p >= 0.68;
      const fitAlpha = clamp((p - 0.80) / 0.14, 0, 1);
      const widths = applyColumnWidths(fitAlpha);

      populateBaseTable({
        showHeaders: true,
        showData: true,
        formatHeader,
        formatBorders,
        formatCurrency,
      });

      if (p < 0.36) {
        // Select header row & click Bold + Fill + Font color
        const rect = getCellRect(0, 0, 3, 0, widths);
        highlightHeaders(0, 0, 3, 0);
        placeBox(selectionBox, rect, true);
        nameBox.textContent = "A1:D1";
        if (p >= 0.16) btnBold.classList.add("active-btn");
        if (p >= 0.22) btnFill.classList.add("active-btn");
        if (p >= 0.26) btnFontColor.classList.add("active-btn");
        const cx = lerp(240, 360, (p - 0.08) / 0.22);
        setCursor(cx, 162, true, p >= 0.22 && p <= 0.28 ? (p - 0.22) / 0.06 : -1);
      } else if (p < 0.56) {
        // Borders on A1:D5
        const rect = getCellRect(0, 0, 3, 4, widths);
        highlightHeaders(0, 0, 3, 4);
        placeBox(selectionBox, rect, true);
        nameBox.textContent = "A1:D5";
        if (p >= 0.45) btnBorders.classList.add("active-btn");
        setCursor(322, 162, true, p >= 0.46 && p <= 0.52 ? (p - 0.46) / 0.06 : -1);
      } else if (p < 0.78) {
        // Currency format on C2:C5
        const rect = getCellRect(2, 1, 2, 4, widths);
        highlightHeaders(2, 1, 2, 4);
        placeBox(selectionBox, rect, true);
        nameBox.textContent = "C2:C5";
        if (formatCurrency) {
          btnCurrency.classList.add("active-btn");
          numFormatBox.textContent = "Monétaire (€) ▾";
        }
        setCursor(555, 162, true, p >= 0.66 && p <= 0.72 ? (p - 0.66) / 0.06 : -1);
      } else {
        // Auto-fit columns
        const rect = getCellRect(0, 0, 3, 4, widths);
        highlightHeaders(0, 0, 3, 4);
        placeBox(selectionBox, rect, true);
        nameBox.textContent = "A1:D5";
        btnAutoFit.classList.add("active-btn");
        setCursor(714, 148, true, p >= 0.80 && p <= 0.86 ? (p - 0.80) / 0.06 : -1);
      }
      return;
    }

    // ---------------- SCENE 5: FORMULES & SOMME ----------------
    if (index === 4) {
      const widths = applyColumnWidths(1);
      const d2Done = p >= 0.44;
      const d3to5Done = p >= 0.72;
      const sumDone = p >= 0.92;

      populateBaseTable({
        showHeaders: true,
        showData: true,
        formatHeader: true,
        formatBorders: true,
        formatCurrency: true,
        showTotalD2: d2Done,
        showTotalD3to5: d3to5Done,
        showSumRow: sumDone,
      });

      if (p < 0.17) {
        const rectD2 = getCellRect(3, 1, 3, 1, widths);
        highlightHeaders(3, 1);
        placeBox(selectionBox, rectD2, true);
        nameBox.textContent = "D2";
        showCallout(
          null,
          { left: 820, top: 310 },
          "Règle d'or d'Excel",
          "Une formule commence toujours par le signe = (égal)"
        );
      } else if (p < 0.44) {
        // Typing =B2*C2 in D2
        const rectD2 = getCellRect(3, 1, 3, 1, widths);
        highlightHeaders(3, 1);
        placeBox(selectionBox, rectD2, true);
        nameBox.textContent = "D2";
        const fText = "=B2*C2";
        const lp = clamp((p - 0.18) / 0.20, 0, 1);
        const partial = fText.slice(0, Math.max(1, Math.ceil(lp * fText.length)));
        cellEls[1][3].innerHTML = formatFormulaHTML(partial, true);
        formulaBar.innerHTML = formatFormulaHTML(partial, true);
        if (partial.includes("B2")) placeBox(refBox1, getCellRect(1, 1, 1, 1, widths), true);
        if (partial.includes("C2")) placeBox(refBox2, getCellRect(2, 1, 2, 1, widths), true);
      } else if (p < 0.72) {
        // Fill handle drag from D2 down to D5!
        const rectD2 = getCellRect(3, 1, 3, 1, widths);
        highlightHeaders(3, 1);
        placeBox(selectionBox, rectD2, true);
        nameBox.textContent = "D2";
        formulaBar.innerHTML = formatFormulaHTML("=B2*C2", false);

        const dragStartP = 0.54;
        const dragP = easeInOutCubic((p - dragStartP) / 0.16);
        const handleX = 36 + rectD2.left + rectD2.width;
        const handleY = 248 + rectD2.top + rectD2.height;

        if (p < dragStartP) {
          setCursor(handleX, handleY, true, -1);
          showCallout(
            { left: handleX - 16, top: handleY - 16, width: 32, height: 32 },
            { left: handleX + 26, top: handleY - 34 },
            "Poignée de recopie",
            "Glissez ce petit carré vert vers le bas pour recopier la formule !"
          );
        } else {
          const curH = lerp(ROW_H, ROW_H * 4, dragP);
          placeBox(fillDragBox, { left: rectD2.left, top: rectD2.top, width: rectD2.width, height: curH }, true);
          setCursor(handleX, 248 + rectD2.top + curH, true, -1);
        }
      } else {
        // Typing =SOMME(D2:D5) in D6
        cellEls[5][0].textContent = "Total général";
        for (let c = 0; c <= 2; c++) cellEls[5][c].classList.add("fmt-total-label");
        const rectD6 = getCellRect(3, 5, 3, 5, widths);
        highlightHeaders(3, 5);
        placeBox(selectionBox, rectD6, true);
        nameBox.textContent = "D6";
        btnAutoSum.classList.add("active-btn");

        if (!sumDone) {
          const fText = "=SOMME(D2:D5)";
          const lp = clamp((p - 0.74) / 0.16, 0, 1);
          const partial = fText.slice(0, Math.max(1, Math.ceil(lp * fText.length)));
          cellEls[5][3].innerHTML = formatFormulaHTML(partial, true);
          formulaBar.innerHTML = formatFormulaHTML(partial, true);
          if (partial.includes("D2")) placeBox(refBox1, getCellRect(3, 1, 3, 4, widths), true);
        } else {
          formulaBar.innerHTML = formatFormulaHTML("=SOMME(D2:D5)", false);
        }
      }
      return;
    }

    // ---------------- SCENE 6: MOYENNE & SI ----------------
    if (index === 5) {
      const widths = applyColumnWidths(1);
      const avgDone = p >= 0.27;
      const showStatusHeader = p >= 0.34;
      const statusE2Done = p >= 0.78;
      const statusAllDone = p >= 0.93;

      populateBaseTable({
        showHeaders: true,
        showData: true,
        formatHeader: true,
        formatBorders: true,
        formatCurrency: true,
        showTotalD2: true,
        showTotalD3to5: true,
        showSumRow: true,
        showAvgRow: avgDone,
        showStatusHeader,
        showStatusE2: statusE2Done,
        showStatusE3to5: statusAllDone,
      });

      if (p < 0.33) {
        // Typing =MOYENNE(D2:D5) in D7
        cellEls[6][0].textContent = "Moyenne";
        for (let c = 0; c <= 2; c++) cellEls[6][c].classList.add("fmt-avg-label");
        const rectD7 = getCellRect(3, 6, 3, 6, widths);
        highlightHeaders(3, 6);
        placeBox(selectionBox, rectD7, true);
        nameBox.textContent = "D7";
        if (!avgDone) {
          const fText = "=MOYENNE(D2:D5)";
          const lp = clamp((p - 0.05) / 0.19, 0, 1);
          const partial = fText.slice(0, Math.max(1, Math.ceil(lp * fText.length)));
          cellEls[6][3].innerHTML = formatFormulaHTML(partial, true);
          formulaBar.innerHTML = formatFormulaHTML(partial, true);
          if (partial.includes("D2")) placeBox(refBox1, getCellRect(3, 1, 3, 4, widths), true);
        } else {
          formulaBar.innerHTML = formatFormulaHTML("=MOYENNE(D2:D5)", false);
        }
      } else if (p < 0.45) {
        // Highlight new Statut header E1
        const rectE1 = getCellRect(4, 0, 4, 0, widths);
        highlightHeaders(4, 0);
        placeBox(selectionBox, rectE1, true);
        nameBox.textContent = "E1";
        formulaBar.textContent = "Statut";
      } else if (p < 0.80) {
        // Typing =SI(D2>=1000;"Objectif atteint";"À améliorer") in E2
        const rectE2 = getCellRect(4, 1, 4, 1, widths);
        highlightHeaders(4, 1);
        placeBox(selectionBox, rectE2, true);
        nameBox.textContent = "E2";
        const fText = '=SI(D2>=1000;"Objectif atteint";"À améliorer")';
        if (!statusE2Done) {
          const lp = clamp((p - 0.46) / 0.29, 0, 1);
          const partial = fText.slice(0, Math.max(1, Math.ceil(lp * fText.length)));
          cellEls[1][4].innerHTML = formatFormulaHTML(partial, true);
          formulaBar.innerHTML = formatFormulaHTML(partial, true);
          if (partial.includes("D2")) placeBox(refBox1, getCellRect(3, 1, 3, 1, widths), true);
        } else {
          formulaBar.innerHTML = formatFormulaHTML(fText, false);
        }
      } else {
        // Drag fill handle E2 -> E5
        const rectE2 = getCellRect(4, 1, 4, 1, widths);
        highlightHeaders(4, 1);
        placeBox(selectionBox, rectE2, true);
        nameBox.textContent = "E2";
        formulaBar.innerHTML = formatFormulaHTML('=SI(D2>=1000;"Objectif atteint";"À améliorer")', false);

        if (!statusAllDone) {
          const dragP = easeInOutCubic((p - 0.81) / 0.11);
          const curH = lerp(ROW_H, ROW_H * 4, dragP);
          placeBox(fillDragBox, { left: rectE2.left, top: rectE2.top, width: rectE2.width, height: curH }, true);
          setCursor(36 + rectE2.left + rectE2.width, 248 + rectE2.top + curH, true, -1);
        }
      }
      return;
    }

    // ---------------- SCENE 7: GRAPHIQUE ----------------
    if (index === 6) {
      const widths = applyColumnWidths(1);
      populateBaseTable({
        showHeaders: true,
        showData: true,
        formatHeader: true,
        formatBorders: true,
        formatCurrency: true,
        showTotalD2: true,
        showTotalD3to5: true,
        showSumRow: true,
        showAvgRow: true,
        showStatusHeader: true,
        showStatusE2: true,
        showStatusE3to5: true,
      });

      // Highlight product & total columns
      placeBox(refBox1, getCellRect(0, 0, 0, 4, widths), true);
      placeBox(selectionBox, getCellRect(3, 0, 3, 4, widths), true);
      highlightHeaders(0, 0, 0, 4);
      highlightHeaders(3, 0, 3, 4);
      nameBox.textContent = "A1:A5;D1:D5";

      if (p >= 0.24) {
        tabAccueil.classList.remove("active");
        tabInsertion.classList.add("active");
        ribbonAccueil.style.display = "none";
        ribbonInsertion.style.display = "flex";
      }

      if (p >= 0.18 && p < 0.34) {
        setCursor(235, 88, true, p >= 0.24 && p <= 0.30 ? (p - 0.24) / 0.06 : -1);
      } else if (p >= 0.34 && p < 0.50) {
        btnInsertChart.classList.add("active-btn");
        setCursor(356, 146, true, p >= 0.41 && p <= 0.47 ? (p - 0.41) / 0.06 : -1);
      }

      if (p >= 0.46) {
        const cardA = easeOutCubic((p - 0.46) / 0.12);
        chartCard.style.opacity = String(cardA);
        chartCard.style.transform = `scale(${lerp(0.92, 1, cardA)}) translateY(${lerp(18, 0, cardA)}px)`;
        const barP = clamp((p - 0.50) / 0.28, 0, 1);
        renderChart(barP, p >= 0.72);
      }
      return;
    }

    // ---------------- SCENE 8: SAUVEGARDE & OUTRO ----------------
    if (index === 7) {
      const widths = applyColumnWidths(1);
      populateBaseTable({
        showHeaders: true,
        showData: true,
        formatHeader: true,
        formatBorders: true,
        formatCurrency: true,
        showTotalD2: true,
        showTotalD3to5: true,
        showSumRow: true,
        showAvgRow: true,
        showStatusHeader: true,
        showStatusE2: true,
        showStatusE3to5: true,
      });

      chartCard.style.opacity = "1";
      chartCard.style.transform = "scale(1) translateY(0)";
      renderChart(1, false);

      if (p < 0.44) {
        btnSaveQat.classList.add("highlight-pulse");
        showShortcut("Ctrl + S", "Enregistrer rapidement votre classeur (.xlsx)");
        if (p >= 0.16) {
          savedTag.style.display = "inline-block";
          saveToast.style.display = "flex";
        }
      } else {
        const outroA = easeOutCubic((p - 0.44) / 0.12);
        outroScreen.style.display = "flex";
        outroScreen.style.opacity = String(outroA);
      }
    }
  }

  // Expose deterministic hook for headless recording
  window.renderAtTime = renderAtTime;
  window.TRAINING_TOTAL_DURATION = manifest.total_duration;

  // Responsive stage scaling (for interactive viewing)
  function fitStage() {
    if (RECORD_MODE) {
      stageContainer.style.transform = "scale(1)";
      return;
    }
    const padX = 24;
    const padY = 86;
    const scale = Math.min((window.innerWidth - padX) / 1920, (window.innerHeight - padY) / 1080);
    stageContainer.style.transform = `scale(${Math.max(0.2, scale)}) translateY(-28px)`;
  }

  // Interactive Audio Player
  let audio = null;
  let rafId = null;
  let showSubtitles = true;

  function initPlayer() {
    if (RECORD_MODE) return;

    audio = new Audio("audio/full_narration.m4a");
    audio.preload = "auto";

    function tick() {
      if (audio) {
        const t = audio.currentTime || 0;
        renderAtTime(t);
        scrubber.value = String(Math.round((t / manifest.total_duration) * 1000));
        playerTime.textContent = `${formatTime(t)} / ${formatTime(manifest.total_duration)}`;
        if (!audio.paused && !audio.ended) {
          rafId = requestAnimationFrame(tick);
        } else {
          btnPlayPause.textContent = audio.ended ? "↻ Revoir" : "▶ Lecture";
        }
      }
    }

    window.playAudio = function playAudio() {
      if (audio.ended) audio.currentTime = 0;
      audio.play().then(() => {
        btnPlayPause.textContent = "⏸ Pause";
        cancelAnimationFrame(rafId);
        rafId = requestAnimationFrame(tick);
      }).catch((err) => {
        console.warn("Autoplay blocked:", err);
      });
    };

    window.seekTo = function seekTo(sec) {
      audio.currentTime = clamp(sec, 0, manifest.total_duration - 0.05);
      renderAtTime(audio.currentTime);
      scrubber.value = String(Math.round((audio.currentTime / manifest.total_duration) * 1000));
      playerTime.textContent = `${formatTime(audio.currentTime)} / ${formatTime(manifest.total_duration)}`;
    };

    btnPlayPause.addEventListener("click", () => {
      if (audio.paused || audio.ended) {
        playAudio();
      } else {
        audio.pause();
        btnPlayPause.textContent = "▶ Lecture";
      }
    });

    btnPrev.addEventListener("click", () => {
      const { index } = findSceneAt(audio.currentTime || 0);
      const target = manifest.scenes[Math.max(0, index - 1)].start_time;
      seekTo(target);
    });

    btnNext.addEventListener("click", () => {
      const { index } = findSceneAt(audio.currentTime || 0);
      const target = manifest.scenes[Math.min(manifest.scenes.length - 1, index + 1)].start_time;
      seekTo(target);
    });

    scrubber.addEventListener("input", () => {
      const t = (Number(scrubber.value) / 1000) * manifest.total_duration;
      seekTo(t);
    });

    speedSelect.addEventListener("change", () => {
      audio.playbackRate = Number(speedSelect.value);
    });

    btnSubToggle.addEventListener("click", () => {
      showSubtitles = !showSubtitles;
      subtitleWrap.classList.toggle("hidden", !showSubtitles);
      btnSubToggle.style.opacity = showSubtitles ? "1" : "0.45";
    });

    btnMute.addEventListener("click", () => {
      audio.muted = !audio.muted;
      btnMute.textContent = audio.muted ? "🔇" : "🔊";
    });

    window.addEventListener("keydown", (e) => {
      if (e.code === "Space") {
        e.preventDefault();
        btnPlayPause.click();
      } else if (e.code === "ArrowRight") {
        btnNext.click();
      } else if (e.code === "ArrowLeft") {
        btnPrev.click();
      }
    });
  }

  // Boot
  initGrid();
  initChapterPills();
  fitStage();
  window.addEventListener("resize", fitStage);
  initPlayer();
  renderAtTime(0);
})();

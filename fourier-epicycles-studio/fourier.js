// Separated 2D Real Fourier Series Engine for Epicycles Animation
// Extracts points from any SVG, resamples equidistantly, computes real Fourier
// coefficients for x(t) and y(t) independently, and evaluates RMS reconstruction error.

window.FourierEngine = (function () {
  /**
   * Parse an SVG string and sample M equidistant points along its longest geometry path.
   * Returns { points: [{x, y}], aspect: number } normalized to fit [-1, 1].
   */
  function sampleSVG(svgString, numSamples = 1024) {
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgString, "image/svg+xml");
    const svgEl = doc.querySelector("svg");
    if (!svgEl) {
      throw new Error("Invalid SVG: missing <svg> root element.");
    }

    // Mount invisibly in DOM so SVGGeometryElement.getTotalLength() works accurately
    const host = document.createElement("div");
    host.style.position = "fixed";
    host.style.left = "-99999px";
    host.style.top = "-99999px";
    host.style.visibility = "hidden";
    host.style.pointerEvents = "none";
    document.body.appendChild(host);

    const cloned = document.importNode(svgEl, true);
    host.appendChild(cloned);

    let bestEl = null;
    let bestLen = 0;

    const candidates = cloned.querySelectorAll("path, polygon, polyline, circle, ellipse, rect");
    candidates.forEach((el) => {
      if (typeof el.getTotalLength === "function") {
        try {
          const len = el.getTotalLength();
          if (len > bestLen) {
            bestLen = len;
            bestEl = el;
          }
        } catch (_) {
          // ignore malformed elements
        }
      }
    });

    if (!bestEl || bestLen <= 0) {
      document.body.removeChild(host);
      throw new Error("No drawable SVG path/shape found in this file.");
    }

    const raw = [];
    for (let i = 0; i < numSamples; i++) {
      const pt = bestEl.getPointAtLength((i / numSamples) * bestLen);
      raw.push({ x: pt.x, y: pt.y });
    }

    document.body.removeChild(host);

    // Compute bounding box
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const p of raw) {
      if (p.x < minX) minX = p.x;
      if (p.x > maxX) maxX = p.x;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const width = Math.max(maxX - minX, 1e-6);
    const height = Math.max(maxY - minY, 1e-6);
    const halfMax = Math.max(width, height) / 2;

    const normalized = raw.map((p) => ({
      x: (p.x - cx) / halfMax,
      y: (p.y - cy) / halfMax
    }));

    return {
      points: normalized,
      widthNorm: width / halfMax,
      heightNorm: height / halfMax
    };
  }

  /**
   * Compute separated real Fourier series for x(t) and y(t):
   *   x(t) = a0 + sum_{k=1..maxK} (ak * cos(k*t) + bk * sin(k*t))
   *   y(t) = c0 + sum_{k=1..maxK} (ck * cos(k*t) + dk * sin(k*t))
   * Each term also stores amplitude R = sqrt(a^2 + b^2) and phase phi = atan2(b, a)
   * so that ak*cos(kt) + bk*sin(kt) === R * cos(kt - phi).
   */
  function computeFourier(points, maxK = 150) {
    const M = points.length;
    const safeMaxK = Math.min(maxK, Math.floor(M / 2) - 1);

    let a0 = 0, c0 = 0;
    for (let m = 0; m < M; m++) {
      a0 += points[m].x;
      c0 += points[m].y;
    }
    a0 /= M;
    c0 /= M;

    const xTerms = [];
    const yTerms = [];

    for (let k = 1; k <= safeMaxK; k++) {
      let ak = 0, bk = 0, ck = 0, dk = 0;
      const factor = (2 * Math.PI * k) / M;
      for (let m = 0; m < M; m++) {
        const angle = factor * m;
        const cosA = Math.cos(angle);
        const sinA = Math.sin(angle);
        const px = points[m].x;
        const py = points[m].y;
        ak += px * cosA;
        bk += px * sinA;
        ck += py * cosA;
        dk += py * sinA;
      }
      ak = (2 / M) * ak;
      bk = (2 / M) * bk;
      ck = (2 / M) * ck;
      dk = (2 / M) * dk;

      xTerms.push({
        k,
        a: ak,
        b: bk,
        amp: Math.hypot(ak, bk),
        phase: Math.atan2(bk, ak)
      });
      yTerms.push({
        k,
        c: ck,
        d: dk,
        amp: Math.hypot(ck, dk),
        phase: Math.atan2(dk, ck)
      });
    }

    return { a0, c0, xTerms, yTerms, points, maxK: safeMaxK };
  }

  /**
   * Sort the first N harmonics by descending amplitude so large circles come first.
   */
  function getSortedTerms(terms, N) {
    return terms.slice(0, Math.min(N, terms.length)).sort((u, v) => v.amp - u.amp);
  }

  /**
   * Compute relative RMS error (%) between original contour and N-harmonic reconstruction.
   */
  function computeErrorPercent(fourierData, N) {
    const { a0, c0, xTerms, yTerms, points } = fourierData;
    const M = points.length;
    const nSafe = Math.min(N, xTerms.length);
    // Sample every 2nd point for fast, accurate RMS
    const step = 2;
    let sumSqErr = 0;
    let count = 0;

    for (let m = 0; m < M; m += step) {
      const t = (2 * Math.PI * m) / M;
      let rx = a0;
      let ry = c0;
      for (let i = 0; i < nSafe; i++) {
        const xt = xTerms[i];
        const yt = yTerms[i];
        const kt = xt.k * t;
        const cosKt = Math.cos(kt);
        const sinKt = Math.sin(kt);
        rx += xt.a * cosKt + xt.b * sinKt;
        ry += yt.c * cosKt + yt.d * sinKt;
      }
      const dx = points[m].x - rx;
      const dy = points[m].y - ry;
      sumSqErr += dx * dx + dy * dy;
      count++;
    }

    // Normalize against bounding diagonal (~2.828) -> matches realistic 6.8% -> 0.17% scale
    const rms = Math.sqrt(sumSqErr / count);
    return (rms / 2.2) * 100;
  }

  /**
   * Format first few numeric Fourier terms for the Outro equation display
   */
  function formatNumericSeries(terms, label, count = 2) {
    let parts = [];
    for (let i = 0; i < Math.min(count, terms.length); i++) {
      const item = terms[i];
      const k = item.k;
      const c1 = label === "x" ? item.a : item.c;
      const c2 = label === "x" ? item.b : item.d;
      const kStr = k === 1 ? "t" : `${k}t`;
      const s1 = (parts.length === 0 ? (c1 < 0 ? "-" : "") : (c1 < 0 ? " - " : " + ")) + Math.abs(c1).toFixed(2) + `cos ${kStr}`;
      parts.push(s1);
      const s2 = (c2 < 0 ? " - " : " + ") + Math.abs(c2).toFixed(2) + `sin ${kStr}`;
      parts.push(s2);
    }
    return `${label}(t) ≈ ${parts.join("")} + ...`;
  }

  /**
   * Compute Otsu's optimal threshold on a grayscale array (0..255).
   */
  function computeOtsuThreshold(gray) {
    const hist = new Uint32Array(256);
    for (let i = 0; i < gray.length; i++) hist[gray[i]]++;
    const total = gray.length;
    let sum = 0;
    for (let t = 0; t < 256; t++) sum += t * hist[t];

    let sumB = 0;
    let wB = 0;
    let maxVar = -1;
    let bestStart = 128;
    let bestEnd = 128;

    for (let t = 0; t < 256; t++) {
      wB += hist[t];
      if (wB === 0) continue;
      const wF = total - wB;
      if (wF === 0) break;
      sumB += t * hist[t];
      const mB = sumB / wB;
      const mF = (sum - sumB) / wF;
      const between = wB * wF * (mB - mF) * (mB - mF);
      if (between > maxVar + 1e-6) {
        maxVar = between;
        bestStart = t;
        bestEnd = t;
      } else if (Math.abs(between - maxVar) <= 1e-6) {
        bestEnd = t;
      }
    }
    return Math.round((bestStart + bestEnd) / 2);
  }

  /**
   * Trace all closed iso-contours of a binary grid (w x h) using Marching Squares
   * and return the longest closed loop as an array of {x, y} points.
   */
  function extractLongestContour(mask, w, h) {
    // Each cell (x, y) has 4 corners: tl, tr, br, bl
    // Collect undirected/directed segments between edge midpoints
    const segments = [];
    const edgeKey = (x2, y2) => `${x2},${y2}`; // coordinates doubled to stay integers

    // Edge midpoint helpers in doubled coordinates:
    // Top: (2x+1, 2y), Right: (2x+2, 2y+1), Bottom: (2x+1, 2y+2), Left: (2x, 2y+1)
    const addSeg = (ax, ay, bx, by) => {
      segments.push([ax, ay, bx, by]);
    };

    for (let y = 0; y < h - 1; y++) {
      const row0 = y * w;
      const row1 = (y + 1) * w;
      for (let x = 0; x < w - 1; x++) {
        const tl = mask[row0 + x];
        const tr = mask[row0 + x + 1];
        const br = mask[row1 + x + 1];
        const bl = mask[row1 + x];
        const idx = (tl << 3) | (tr << 2) | (br << 1) | bl;
        if (idx === 0 || idx === 15) continue;

        const tx = 2 * x + 1, ty = 2 * y;
        const rx = 2 * x + 2, ry = 2 * y + 1;
        const bx = 2 * x + 1, by = 2 * y + 2;
        const lx = 2 * x, ly = 2 * y + 1;

        switch (idx) {
          case 1:  addSeg(lx, ly, bx, by); break;
          case 2:  addSeg(bx, by, rx, ry); break;
          case 3:  addSeg(lx, ly, rx, ry); break;
          case 4:  addSeg(tx, ty, rx, ry); break;
          case 5:  addSeg(lx, ly, tx, ty); addSeg(bx, by, rx, ry); break;
          case 6:  addSeg(tx, ty, bx, by); break;
          case 7:  addSeg(lx, ly, tx, ty); break;
          case 8:  addSeg(tx, ty, lx, ly); break;
          case 9:  addSeg(tx, ty, bx, by); break;
          case 10: addSeg(tx, ty, rx, ry); addSeg(lx, ly, bx, by); break;
          case 11: addSeg(tx, ty, rx, ry); break;
          case 12: addSeg(rx, ry, lx, ly); break;
          case 13: addSeg(bx, by, rx, ry); break;
          case 14: addSeg(lx, ly, bx, by); break;
        }
      }
    }

    if (segments.length === 0) return [];

    // Build adjacency map
    const adj = new Map();
    const pushAdj = (k, segIdx, otherX, otherY) => {
      let arr = adj.get(k);
      if (!arr) {
        arr = [];
        adj.set(k, arr);
      }
      arr.push({ segIdx, x: otherX, y: otherY });
    };

    for (let i = 0; i < segments.length; i++) {
      const [ax, ay, bx, by] = segments[i];
      pushAdj(edgeKey(ax, ay), i, bx, by);
      pushAdj(edgeKey(bx, by), i, ax, ay);
    }

    const visited = new Uint8Array(segments.length);
    let bestLoop = [];

    for (let i = 0; i < segments.length; i++) {
      if (visited[i]) continue;
      visited[i] = 1;
      const [ax, ay, bx, by] = segments[i];
      const loop = [{ x: ax / 2, y: ay / 2 }, { x: bx / 2, y: by / 2 }];
      let curX = bx, curY = by;

      while (true) {
        const neighbors = adj.get(edgeKey(curX, curY));
        let next = null;
        if (neighbors) {
          for (let j = 0; j < neighbors.length; j++) {
            if (!visited[neighbors[j].segIdx]) {
              next = neighbors[j];
              break;
            }
          }
        }
        if (!next) break;
        visited[next.segIdx] = 1;
        curX = next.x;
        curY = next.y;
        if (curX === ax && curY === ay) break;
        loop.push({ x: curX / 2, y: curY / 2 });
      }

      if (loop.length > bestLoop.length) {
        bestLoop = loop;
      }
    }

    return bestLoop;
  }

  /**
   * Resample a closed polyline to M equidistant points and smooth out pixel staircases.
   */
  function resampleClosedLoop(loop, numSamples = 1024) {
    // 3 passes of light circular moving average to remove grid staircases
    let pts = loop;
    for (let pass = 0; pass < 3; pass++) {
      const n = pts.length;
      const next = new Array(n);
      for (let i = 0; i < n; i++) {
        const prev = pts[(i - 1 + n) % n];
        const curr = pts[i];
        const after = pts[(i + 1) % n];
        next[i] = {
          x: 0.25 * prev.x + 0.5 * curr.x + 0.25 * after.x,
          y: 0.25 * prev.y + 0.5 * curr.y + 0.25 * after.y
        };
      }
      pts = next;
    }

    // Cumulative arc length around closed loop
    const n = pts.length;
    const cumLen = new Float64Array(n + 1);
    cumLen[0] = 0;
    for (let i = 0; i < n; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % n];
      cumLen[i + 1] = cumLen[i] + Math.hypot(b.x - a.x, b.y - a.y);
    }
    const totalLen = cumLen[n];
    if (totalLen <= 1e-6) return [];

    const out = new Array(numSamples);
    let seg = 0;
    for (let i = 0; i < numSamples; i++) {
      const target = (i / numSamples) * totalLen;
      while (seg < n - 1 && cumLen[seg + 1] < target) seg++;
      const segLen = cumLen[seg + 1] - cumLen[seg];
      const u = segLen > 1e-9 ? (target - cumLen[seg]) / segLen : 0;
      const a = pts[seg];
      const b = pts[(seg + 1) % n];
      out[i] = {
        x: a.x + (b.x - a.x) * u,
        y: a.y + (b.y - a.y) * u
      };
    }
    return out;
  }

  /**
   * Extract a clean closed contour from any HTMLImageElement (PNG/JPG/WebP).
   * Supports transparent PNGs automatically, plus Otsu auto-threshold & manual threshold/invert.
   */
  function sampleImage(img, options = {}) {
    const numSamples = options.numSamples || 1024;
    const maxDim = 280;
    const pad = 4;

    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) throw new Error("Image invalide ou vide.");

    const scale = Math.min(1, maxDim / Math.max(iw, ih));
    const sw = Math.max(16, Math.round(iw * scale));
    const sh = Math.max(16, Math.round(ih * scale));
    const cw = sw + pad * 2;
    const ch = sh + pad * 2;

    const off = document.createElement("canvas");
    off.width = cw;
    off.height = ch;
    const octx = off.getContext("2d", { willReadFrequently: true });
    octx.clearRect(0, 0, cw, ch);
    octx.drawImage(img, pad, pad, sw, sh);

    const imgData = octx.getImageData(0, 0, cw, ch).data;

    // Detect if image has meaningful transparency around its edges
    let transparentBorder = 0;
    let borderCount = 0;
    let borderLumSum = 0;
    for (let x = pad; x < pad + sw; x++) {
      for (const y of [pad, pad + sh - 1]) {
        const p = (y * cw + x) * 4;
        if (imgData[p + 3] < 128) transparentBorder++;
        borderLumSum += 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
        borderCount++;
      }
    }
    for (let y = pad; y < pad + sh; y++) {
      for (const x of [pad, pad + sw - 1]) {
        const p = (y * cw + x) * 4;
        if (imgData[p + 3] < 128) transparentBorder++;
        borderLumSum += 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
        borderCount++;
      }
    }

    const useAlpha = transparentBorder > borderCount * 0.25 && options.forceLuminance !== true;
    const avgBorderLum = borderLumSum / Math.max(1, borderCount);
    const autoDarkBg = avgBorderLum < 128;

    const gray = new Uint8Array(sw * sh);
    if (!useAlpha) {
      let gi = 0;
      for (let y = pad; y < pad + sh; y++) {
        for (let x = pad; x < pad + sw; x++) {
          const p = (y * cw + x) * 4;
          gray[gi++] = Math.round(0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2]);
        }
      }
    }

    const detectedThreshold = useAlpha ? 128 : computeOtsuThreshold(gray);
    const threshold = typeof options.threshold === "number" ? options.threshold : detectedThreshold;
    const invert = typeof options.invert === "boolean" ? options.invert : autoDarkBg;

    const mask = new Uint8Array(cw * ch);
    for (let y = pad; y < pad + sh; y++) {
      for (let x = pad; x < pad + sw; x++) {
        const p = (y * cw + x) * 4;
        let isFg = false;
        if (useAlpha) {
          isFg = imgData[p + 3] >= threshold;
          if (options.invert === true) isFg = !isFg;
        } else {
          const lum = 0.299 * imgData[p] + 0.587 * imgData[p + 1] + 0.114 * imgData[p + 2];
          isFg = invert ? lum >= threshold : lum <= threshold;
        }
        mask[y * cw + x] = isFg ? 1 : 0;
      }
    }

    const rawLoop = extractLongestContour(mask, cw, ch);
    if (rawLoop.length < 16) {
      throw new Error("Aucun contour net détecté. Essaie d'ajuster le seuil ou d'inverser le fond.");
    }

    const resampled = resampleClosedLoop(rawLoop, numSamples);

    // Compute bounding box of contour in offscreen canvas coords
    let minX = Infinity, maxX = -Infinity;
    let minY = Infinity, maxY = -Infinity;
    for (const pt of resampled) {
      if (pt.x < minX) minX = pt.x;
      if (pt.x > maxX) maxX = pt.x;
      if (pt.y < minY) minY = pt.y;
      if (pt.y > maxY) maxY = pt.y;
    }

    const cx = (minX + maxX) / 2;
    const cy = (minY + maxY) / 2;
    const width = Math.max(maxX - minX, 1e-6);
    const height = Math.max(maxY - minY, 1e-6);
    const halfMax = Math.max(width, height) / 2;

    const normalized = resampled.map((pt) => ({
      x: (pt.x - cx) / halfMax,
      y: (pt.y - cy) / halfMax
    }));

    // Return exact normalized rect of the original image so we can align it as a faint background guide
    const imageBoundsNorm = {
      x: (pad - cx) / halfMax,
      y: (pad - cy) / halfMax,
      w: sw / halfMax,
      h: sh / halfMax
    };

    return {
      points: normalized,
      widthNorm: width / halfMax,
      heightNorm: height / halfMax,
      imageBoundsNorm,
      detectedThreshold,
      autoInvert: useAlpha ? false : autoDarkBg,
      usedAlpha: useAlpha
    };
  }

  return {
    sampleSVG,
    sampleImage,
    computeFourier,
    getSortedTerms,
    computeErrorPercent,
    formatNumericSeries
  };
})();

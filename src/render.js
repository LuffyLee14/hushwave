/* HUSHWAVE slide renderer. Draws five 1080 × 1350 slides on canvas. */
(function () {
  'use strict';

  const W = 1080;
  const H = 1350;
  const TAU = Math.PI * 2;
  const FONTS = {
    display: '"Anton", "Arial Narrow", Impact, sans-serif',
    serif: '"Instrument Serif", Georgia, "Times New Roman", serif',
    mono: '"DM Mono", "Courier New", monospace',
    sans: '"Manrope", "Helvetica Neue", Arial, sans-serif'
  };

  const PALETTES = [
    { id: 'volt', short: 'Volt', name: 'Voltage', bg: '#0C0D0A', ink: '#F3F0E5', accent: '#D8FF45', accent2: '#FF6B4A' },
    { id: 'glow', short: 'Glow', name: 'Afterglow', bg: '#1B0B17', ink: '#FFEAF1', accent: '#FF8E72', accent2: '#FFC2E4' },
    { id: 'ultra', short: 'Ultra', name: 'Ultraviolet', bg: '#0B0A1E', ink: '#EEEBFF', accent: '#B7A0FF', accent2: '#70F0FF' },
    { id: 'ember', short: 'Ember', name: 'Ember', bg: '#170D08', ink: '#FFF1DD', accent: '#FF7A2F', accent2: '#FFD166' },
    { id: 'tide', short: 'Tide', name: 'Low Tide', bg: '#06130F', ink: '#EAFFF8', accent: '#5DF2C0', accent2: '#F4E76E' }
  ];

  const SLIDES = [
    { id: 'cover', name: 'Cover', file: 'cover' },
    { id: 'wave', name: 'Waveform', file: 'waveform' },
    { id: 'quote', name: 'Quiet line', file: 'quiet-line' },
    { id: 'notes', name: 'Track notes', file: 'track-notes' },
    { id: 'cta', name: 'Out now', file: 'out-now' }
  ];

  const FORMATS = [
    { id: '4x5', short: '4:5', slug: 'post', name: 'Post', note: '1080 × 1350', w: 1080, h: 1350 },
    { id: '9x16', short: '9:16', slug: 'story', name: 'Story / Reel', note: '1080 × 1920', w: 1080, h: 1920 },
    { id: '1x1', short: '1:1', slug: 'square', name: 'Feed', note: '1080 × 1080', w: 1080, h: 1080 }
  ];

  /* ---------- small utilities ---------- */

  function clamp(v, lo, hi) { return Math.max(lo, Math.min(hi, v)); }

  function pad2(n) { return String(n).padStart(2, '0'); }

  function rgba(hex, alpha) {
    const h = hex.replace('#', '');
    const full = h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h;
    const num = parseInt(full, 16);
    const r = (num >> 16) & 255;
    const g = (num >> 8) & 255;
    const b = num & 255;
    return 'rgba(' + r + ', ' + g + ', ' + b + ', ' + alpha + ')';
  }

  function mulberry32(seed) {
    let a = seed >>> 0;
    return function () {
      a |= 0;
      a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function rrPath(ctx, x, y, w, h, r) {
    const rad = Math.max(0, Math.min(r, w / 2, h / 2));
    ctx.beginPath();
    ctx.moveTo(x + rad, y);
    ctx.arcTo(x + w, y, x + w, y + h, rad);
    ctx.arcTo(x + w, y + h, x, y + h, rad);
    ctx.arcTo(x, y + h, x, y, rad);
    ctx.arcTo(x, y, x + w, y, rad);
    ctx.closePath();
  }

  function fillBg(ctx, color) {
    ctx.fillStyle = color;
    ctx.fillRect(0, 0, W, H);
  }

  function normaliseHex(value) {
    const raw = String(value == null ? '' : value).trim();
    const m = raw.match(/^#?([0-9a-f]{3}|[0-9a-f]{6})$/i);
    if (!m) return '';
    let hex = m[1];
    if (hex.length === 3) hex = hex.split('').map(function (c) { return c + c; }).join('');
    return '#' + hex.toUpperCase();
  }

  function inkFor(bg) {
    const hex = normaliseHex(bg);
    if (!hex) return '#F3F0E5';
    const r = parseInt(hex.slice(1, 3), 16);
    const g = parseInt(hex.slice(3, 5), 16);
    const b = parseInt(hex.slice(5, 7), 16);
    const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return lum > 0.58 ? '#121310' : '#F3F0E5';
  }

  function formatDuration(seconds) {
    const total = Math.max(0, Math.floor(Number(seconds) || 0));
    const h = Math.floor(total / 3600);
    const m = Math.floor((total % 3600) / 60);
    const s = total % 60;
    return h > 0 ? h + ':' + pad2(m) + ':' + pad2(s) : m + ':' + pad2(s);
  }

  function formatSampleRate(sr) {
    return (Number(sr) / 1000).toFixed(1) + ' KHZ';
  }

  function formatChannels(ch) {
    const n = Number(ch) || 0;
    if (n === 1) return 'MONO';
    if (n === 2) return 'STEREO';
    return n + ' CHANNELS';
  }

  /* ---------- text helpers ---------- */

  function fontString(family, weight, size) {
    return weight + ' ' + size + 'px ' + family;
  }

  function trackedWidth(ctx, text, opt) {
    ctx.save();
    ctx.font = fontString(opt.family || FONTS.mono, opt.weight || 500, opt.size || 20);
    const chars = Array.from(String(text));
    let total = 0;
    for (let i = 0; i < chars.length; i++) total += ctx.measureText(chars[i]).width;
    total += (opt.tracking || 0) * Math.max(0, chars.length - 1);
    ctx.restore();
    return total;
  }

  function drawTracked(ctx, text, x, y, opt) {
    const o = opt || {};
    const size = o.size || 20;
    const tracking = o.tracking || 0;
    const family = o.family || FONTS.mono;
    const weight = o.weight || 500;
    const chars = Array.from(String(text));
    ctx.save();
    ctx.font = fontString(family, weight, size);
    ctx.fillStyle = o.color || '#fff';
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let total = 0;
    const widths = [];
    for (let i = 0; i < chars.length; i++) {
      const w = ctx.measureText(chars[i]).width;
      widths.push(w);
      total += w;
    }
    total += tracking * Math.max(0, chars.length - 1);
    let cursor = x;
    if (o.align === 'right') cursor = x - total;
    else if (o.align === 'center') cursor = x - total / 2;
    for (let i = 0; i < chars.length; i++) {
      ctx.fillText(chars[i], cursor, y);
      cursor += widths[i] + tracking;
    }
    ctx.restore();
    return total;
  }

  function drawMono(ctx, text, x, y, opt) {
    return drawTracked(ctx, text, x, y, Object.assign({ family: FONTS.mono, weight: 500 }, opt || {}));
  }

  function drawSerif(ctx, text, x, baseline, size, color) {
    ctx.save();
    ctx.font = 'italic 400 ' + size + 'px ' + FONTS.serif;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText(String(text), x, baseline);
    ctx.restore();
  }

  function displayCapRatio(ctx) {
    ctx.save();
    ctx.font = '400 200px ' + FONTS.display;
    const m = ctx.measureText('H');
    const ratio = (m.actualBoundingBoxAscent || 146) / 200;
    ctx.restore();
    return ratio;
  }

  function fitDisplay(ctx, text, opt) {
    const maxWidth = opt.maxWidth || 920;
    const maxHeight = opt.maxHeight || 280;
    const maxSize = opt.maxSize || 200;
    const minSize = opt.minSize || 40;
    const maxLines = Math.max(1, Math.min(opt.maxLines || 2, 4));
    const mode = opt.mode || 'auto';
    const linePenalty = opt.linePenalty == null ? 8 : opt.linePenalty;
    const clean = String(text == null ? '' : text).trim().toUpperCase() || 'UNTITLED';
    const words = clean.split(/\s+/);
    const capRatio = displayCapRatio(ctx);
    const advanceRatio = 0.86;

    const partitions = [];
    (function build(start, lines) {
      if (start === words.length) {
        partitions.push(lines.slice());
        return;
      }
      if (lines.length >= maxLines) return;
      for (let end = start + 1; end <= words.length; end++) {
        lines.push(words.slice(start, end).join(' '));
        build(end, lines);
        lines.pop();
      }
    })(0, []);

    let best = null;
    for (let p = 0; p < partitions.length; p++) {
      const lines = partitions[p];
      if (!lines.length) continue;
      let lo = minSize;
      let hi = maxSize;
      let bestSize = 0;
      while (lo <= hi) {
        const mid = Math.floor((lo + hi) / 2);
        ctx.save();
        ctx.font = '400 ' + mid + 'px ' + FONTS.display;
        let widest = 0;
        for (let i = 0; i < lines.length; i++) widest = Math.max(widest, ctx.measureText(lines[i]).width);
        ctx.restore();
        const height = mid * capRatio + (lines.length - 1) * mid * advanceRatio;
        if (widest <= maxWidth && height <= maxHeight) {
          bestSize = mid;
          lo = mid + 1;
        } else {
          hi = mid - 1;
        }
      }
      if (bestSize < minSize) continue;
      const score = mode === 'stack'
        ? bestSize + (lines.length - 1) * 10
        : bestSize - (lines.length - 1) * linePenalty;
      if (!best || score > best.score + 0.001 || (Math.abs(score - best.score) <= 0.001 && lines.length < best.lines.length)) {
        best = {
          lines: lines.slice(),
          size: bestSize,
          score: score,
          cap: bestSize * capRatio,
          advance: bestSize * advanceRatio,
          height: bestSize * capRatio + (lines.length - 1) * bestSize * advanceRatio
        };
      }
    }

    if (!best) {
      ctx.save();
      ctx.font = '400 ' + minSize + 'px ' + FONTS.display;
      const widest = Math.max(1, ctx.measureText(clean).width);
      ctx.restore();
      const size = Math.max(24, Math.min(minSize, Math.floor(minSize * maxWidth / widest)));
      best = {
        lines: [clean],
        size: size,
        score: 0,
        cap: size * capRatio,
        advance: size * advanceRatio,
        height: size * capRatio
      };
    }
    return best;
  }

  function drawTitle(ctx, fit, x, topY, color) {
    ctx.save();
    ctx.font = '400 ' + fit.size + 'px ' + FONTS.display;
    ctx.fillStyle = color;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    let baseline = topY + fit.cap;
    for (let i = 0; i < fit.lines.length; i++) {
      ctx.fillText(fit.lines[i], x, baseline);
      baseline += fit.advance;
    }
    ctx.restore();
    return topY + fit.height;
  }

  function fitQuote(ctx, text, opt) {
    const maxWidth = opt.maxWidth || 900;
    const maxHeight = opt.maxHeight || 560;
    const maxSize = opt.maxSize || 116;
    const minSize = opt.minSize || 44;
    const maxLines = opt.maxLines || 5;
    const clean = String(text == null ? '' : text).trim() || 'Made for headphones and empty rooms.';
    const words = clean.split(/\s+/);
    let best = null;

    for (let size = maxSize; size >= minSize; size -= 2) {
      ctx.save();
      ctx.font = 'italic 400 ' + size + 'px ' + FONTS.serif;
      const lines = [];
      let cur = '';
      let tooWide = false;
      for (let i = 0; i < words.length; i++) {
        const word = words[i];
        const test = cur ? cur + ' ' + word : word;
        if (ctx.measureText(test).width <= maxWidth) {
          cur = test;
        } else {
          if (cur) lines.push(cur);
          if (ctx.measureText(word).width > maxWidth) {
            tooWide = true;
            break;
          }
          cur = word;
        }
      }
      if (tooWide) { ctx.restore(); continue; }
      if (cur) lines.push(cur);
      if (lines.length > maxLines) { ctx.restore(); continue; }
      const asc = ctx.measureText('Hxg').actualBoundingBoxAscent || size * 0.72;
      const desc = ctx.measureText('Hxg').actualBoundingBoxDescent || size * 0.2;
      const advance = size * 0.97;
      const height = asc + (lines.length - 1) * advance + desc;
      ctx.restore();
      if (height <= maxHeight) {
        best = { size: size, lines: lines, asc: asc, desc: desc, advance: advance, height: height };
        break;
      }
    }

    if (!best) {
      const size = minSize;
      ctx.save();
      ctx.font = 'italic 400 ' + size + 'px ' + FONTS.serif;
      const asc = ctx.measureText('Hxg').actualBoundingBoxAscent || size * 0.72;
      const desc = ctx.measureText('Hxg').actualBoundingBoxDescent || size * 0.2;
      ctx.restore();
      const advance = size * 0.97;
      best = { size: size, lines: [clean], asc: asc, desc: desc, advance: advance, height: asc + desc };
    }
    return best;
  }

  function drawQuote(ctx, fit, x, topY, color, align) {
    ctx.save();
    ctx.font = 'italic 400 ' + fit.size + 'px ' + FONTS.serif;
    ctx.fillStyle = color;
    ctx.textAlign = align === 'center' ? 'center' : 'left';
    ctx.textBaseline = 'alphabetic';
    let baseline = topY + fit.asc;
    for (let i = 0; i < fit.lines.length; i++) {
      ctx.fillText(fit.lines[i], x, baseline);
      baseline += fit.advance;
    }
    ctx.restore();
  }

  /* ---------- waveform helpers ---------- */

  function samplePeaks(peaks, count, opt) {
    const o = opt || {};
    const n = peaks.length;
    const out = [];
    for (let i = 0; i < count; i++) {
      let t = o.full ? i / Math.max(1, count - 1) : i / count;
      t = (o.offset || 0) + t * (o.span == null ? 1 : o.span);
      t = clamp(t, 0, 0.999999);
      const pos = t * (n - 1);
      const lo = Math.floor(pos);
      const hi = Math.min(n - 1, lo + 1);
      const f = pos - lo;
      out.push(clamp(peaks[lo] * (1 - f) + peaks[hi] * f, 0, 1));
    }
    return out;
  }

  function peakAt(peaks, t) {
    const n = peaks.length;
    const p = ((t % 1) + 1) % 1;
    const pos = p * (n - 1);
    const lo = Math.floor(pos);
    const hi = Math.min(n - 1, lo + 1);
    const f = pos - lo;
    return clamp(peaks[lo] * (1 - f) + peaks[hi] * f, 0, 1);
  }

  function drawWaveBars(ctx, peaks, opt) {
    const o = opt || {};
    const count = o.count || 64;
    const gap = o.gap == null ? 0.42 : o.gap;
    const min = o.min == null ? 0.04 : o.min;
    const barW = o.w / (count + (count - 1) * gap);
    const step = barW * (1 + gap);
    const values = samplePeaks(peaks, count, { full: true, offset: o.offset || 0 });
    const centerY = o.y + o.h / 2;
    ctx.save();
    ctx.globalAlpha = o.alpha == null ? 1 : o.alpha;
    for (let i = 0; i < count; i++) {
      const pv = Math.pow(values[i], 1);
      const full = Math.max(barW, o.h * (min + (1 - min) * pv));
      let yy;
      let hh;
      if (o.mode === 'bottom') {
        hh = full;
        yy = o.y + o.h - hh;
      } else {
        hh = full;
        yy = centerY - hh / 2;
      }
      const highlight = o.color2 && o.highlightMod && i > 2 && i % o.highlightMod === 0;
      ctx.fillStyle = highlight ? o.color2 : o.color;
      rrPath(ctx, o.x + i * step, yy, barW, hh, Math.min(barW / 2, 8));
      ctx.fill();
    }
    ctx.restore();
  }

  /* ---------- shared slide furniture ---------- */

  function drawTop(ctx, fg, artist, number, alpha) {
    drawMono(ctx, artist.toUpperCase(), 76, 92, {
      size: 20, tracking: 2.2, color: fg, alpha: alpha == null ? 0.82 : alpha
    });
    drawMono(ctx, pad2(number) + ' / 05', 1004, 92, {
      size: 20, tracking: 2.2, color: fg, alpha: alpha == null ? 0.82 : alpha, align: 'right'
    });
  }

  function drawChevron(ctx, x1, x2, y, color, alpha) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.globalAlpha = alpha == null ? 1 : alpha;
    ctx.lineWidth = 2.2;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(x1, y - 7);
    ctx.lineTo(x2, y);
    ctx.lineTo(x1, y + 7);
    ctx.stroke();
    ctx.restore();
  }

  function drawFooter(ctx, fg, handle, right) {
    ctx.save();
    ctx.fillStyle = rgba(fg, 0.22);
    ctx.fillRect(76, 1242, 928, 1.4);
    ctx.restore();
    if (handle) {
      drawMono(ctx, handle, 76, 1288, { size: 19, tracking: 1.6, color: fg, alpha: 0.82 });
    }
    if (right === 'SWIPE') {
      drawMono(ctx, 'SWIPE', 970, 1288, { size: 19, tracking: 1.8, color: fg, alpha: 0.82, align: 'right' });
      drawChevron(ctx, 980, 1002, 1281, fg, 0.82);
    } else if (right) {
      drawMono(ctx, right, 1004, 1288, { size: 19, tracking: 1.8, color: fg, alpha: 0.82, align: 'right' });
    }
  }

  function drawSparkle(ctx, cx, cy, r, color, rotation) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(rotation || 0);
    ctx.fillStyle = color;
    ctx.beginPath();
    for (let i = 0; i < 8; i++) {
      const ang = (i * Math.PI) / 4 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.26;
      const x = Math.cos(ang) * rad;
      const y = Math.sin(ang) * rad;
      if (i === 0) ctx.moveTo(x, y);
      else ctx.lineTo(x, y);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  /* ---------- grain ---------- */

  let grainPattern = null;
  let suppressBaseGrain = false;
  function applyGrain(ctx, width, height) {
    if (suppressBaseGrain) return;
    if (!grainPattern) {
      const size = 200;
      const c = document.createElement('canvas');
      c.width = size;
      c.height = size;
      const g = c.getContext('2d');
      const img = g.createImageData(size, size);
      const rand = mulberry32(9871);
      for (let i = 0; i < img.data.length; i += 4) {
        const white = rand() > 0.5;
        const v = white ? 255 : 0;
        img.data[i] = v;
        img.data[i + 1] = v;
        img.data[i + 2] = v;
        img.data[i + 3] = 22;
      }
      g.putImageData(img, 0, 0);
      grainPattern = ctx.createPattern(c, 'repeat');
    }
    ctx.save();
    ctx.globalAlpha = 0.8;
    ctx.fillStyle = grainPattern;
    ctx.fillRect(0, 0, width || W, height || H);
    ctx.restore();
  }

  /* ---------- cover art ---------- */

  function drawCoverArt(ctx, p, peaks, variation) {
    const cx = 696;
    const cy = 468;
    const R = 166;
    const rays = 114;
    const maxLen = 120;
    const style = variation % 3;

    // soft aura
    const glow = ctx.createRadialGradient(cx, cy, R * 0.4, cx, cy, R + maxLen + 230);
    glow.addColorStop(0, rgba(p.accent, 0.34));
    glow.addColorStop(0.52, rgba(p.accent2, 0.11));
    glow.addColorStop(1, rgba(p.bg, 0));
    ctx.save();
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // outer thin ring
    ctx.save();
    ctx.strokeStyle = rgba(p.ink, 0.16);
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, R + maxLen + 52, 0, TAU);
    ctx.stroke();
    ctx.restore();

    // corona bars
    const rot = -Math.PI * 0.95 + variation * 0.53;
    const span = TAU * 0.925;
    const start = 0.06 + ((variation * 0.137) % 0.6);
    const grad = ctx.createLinearGradient(cx - R - maxLen, cy - R - maxLen, cx + R + maxLen, cy + R + maxLen);
    grad.addColorStop(0, p.accent);
    grad.addColorStop(1, p.accent2);
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < rays; i++) {
      const t = i / (rays - 1);
      const ang = rot + t * span;
      const pv = peakAt(peaks, start + t * 0.86);
      const inner = R + 23;
      const outer = inner + 8 + Math.pow(pv, 0.9) * maxLen;
      const cos = Math.cos(ang);
      const sin = Math.sin(ang);
      const tick = i % 19 === 0;
      ctx.strokeStyle = tick ? rgba(p.ink, 0.72) : grad;
      ctx.lineWidth = tick ? 4.2 : 5.4;
      ctx.beginPath();
      ctx.moveTo(cx + cos * inner, cy + sin * inner);
      ctx.lineTo(cx + cos * outer, cy + sin * outer);
      ctx.stroke();
    }
    ctx.restore();

    // disc shadow
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, .46)';
    ctx.shadowBlur = 46;
    ctx.shadowOffsetY = 22;
    ctx.fillStyle = p.bg;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();
    ctx.restore();

    // disc
    const disc = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    disc.addColorStop(0, p.accent);
    disc.addColorStop(1, p.accent2);
    ctx.save();
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, TAU);
    ctx.fill();

    if (style === 1) {
      // eclipse cut
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(cx + R * 0.27, cy - R * 0.13, R * 0.85, 0, TAU);
      ctx.fill();
      ctx.fillStyle = p.accent;
      ctx.beginPath();
      ctx.arc(cx - R * 0.34, cy + R * 0.2, R * 0.14, 0, TAU);
      ctx.fill();
    } else if (style === 2) {
      // vinyl rings
      ctx.strokeStyle = p.bg;
      ctx.lineWidth = R * 0.22;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.58, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.12, 0, TAU);
      ctx.fill();
    } else {
      // sun rings
      ctx.strokeStyle = rgba(p.bg, 0.28);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.72, 0, TAU);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.44, 0, TAU);
      ctx.stroke();
      ctx.fillStyle = p.bg;
      ctx.beginPath();
      ctx.arc(cx, cy, R * 0.075, 0, TAU);
      ctx.fill();
    }

    // top-left highlight
    ctx.strokeStyle = rgba(p.ink, 0.34);
    ctx.lineWidth = 2.4;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.arc(cx, cy, R - 10, -2.38, -1.12);
    ctx.stroke();
    ctx.restore();

    drawSparkle(ctx, 966 - (variation % 3) * 9, 862, 21 + (variation % 2) * 3, p.accent, variation * 0.37);
  }

  /* ---------- normalise input ---------- */

  function makeDemoPeaks(count) {
    const n = count || 512;
    const rand = mulberry32(1437);
    const raw = new Array(n);
    let smooth = 0.5;
    for (let i = 0; i < n; i++) {
      const t = i / (n - 1);
      let env;
      if (t < 0.10) env = 0.20 + (t / 0.10) * 0.22;
      else if (t < 0.22) env = 0.42 + ((t - 0.10) / 0.12) * 0.34;
      else if (t < 0.44) env = 0.98 - ((t - 0.22) / 0.22) * 0.14;
      else if (t < 0.55) env = 0.30 + Math.sin(((t - 0.44) / 0.11) * Math.PI) * 0.14;
      else if (t < 0.65) env = 0.44 + ((t - 0.55) / 0.10) * 0.34;
      else if (t < 0.88) env = 0.99 - ((t - 0.65) / 0.23) * 0.17;
      else env = Math.max(0.10, 0.82 * (1 - (t - 0.88) / 0.12));
      const beat = 0.76 + 0.24 * Math.pow(Math.abs(Math.sin(t * Math.PI * 2 * 34)), 1.3);
      const r = rand();
      smooth = smooth * 0.58 + r * 0.42;
      raw[i] = env * beat * (0.60 + 0.55 * smooth);
    }
    const sorted = raw.slice().sort(function (a, b) { return a - b; });
    const ref = sorted[Math.floor(n * 0.97)] || 1;
    return raw.map(function (v) { return Math.max(0.02, Math.min(1, v / ref)); });
  }

  function normalise(input) {
    const s = input || {};
    const a = s.audio || {};
    const peaks = Array.isArray(a.peaks) && a.peaks.length > 1 ? a.peaks : makeDemoPeaks(512);
    const variation = Math.abs(Math.floor(Number(s.variation) || 0));
    return {
      artist: String(s.artist == null ? '' : s.artist).trim() || 'Your Name',
      title: String(s.title == null ? '' : s.title).trim() || 'Untitled Track',
      line: String(s.line == null ? '' : s.line).trim() || 'Made for headphones and empty rooms.',
      release: String(s.release == null ? '' : s.release).trim() || 'OUT NOW',
      handle: String(s.handle == null ? '' : s.handle).trim(),
      variation: variation,
      paletteId: s.paletteId,
      artBg: normaliseHex(s.artBg),
      coverArt: s.coverArt && s.coverArt.img ? { img: s.coverArt.img } : null,
      audio: {
        duration: Number(a.duration) || 0,
        sampleRate: Number(a.sampleRate) || 44100,
        channels: Number(a.channels) || 2,
        source: String(a.source || 'DEMO SIGNAL').toUpperCase(),
        peaks: peaks
      }
    };
  }

  /* ---------- the five slides ---------- */

  function drawArtwork(ctx, img, x, y, w, h, r, fg) {
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (!iw || !ih) return;
    ctx.save();
    ctx.shadowColor = 'rgba(0, 0, 0, .34)';
    ctx.shadowBlur = 44;
    ctx.shadowOffsetY = 20;
    rrPath(ctx, x, y, w, h, r);
    ctx.fillStyle = '#000';
    ctx.fill();
    ctx.restore();

    const scale = Math.max(w / iw, h / ih);
    const sw = w / scale;
    const sh = h / scale;
    const sx = (iw - sw) / 2;
    const sy = (ih - sh) / 2;
    ctx.save();
    rrPath(ctx, x, y, w, h, r);
    ctx.clip();
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
    ctx.restore();

    ctx.save();
    rrPath(ctx, x, y, w, h, r);
    ctx.strokeStyle = rgba(fg, 0.22);
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();
  }

  function renderCoverArtwork(ctx, s, p) {
    const bg = s.artBg || p.bg;
    const fg = inkFor(bg);
    fillBg(ctx, bg);
    drawTop(ctx, fg, s.artist, 1, 0.8);

    const fit = fitDisplay(ctx, s.title, {
      maxWidth: 928, maxHeight: 250, maxSize: 184, minSize: 54, maxLines: 2, mode: 'auto'
    });
    const bottomY = 1198;
    const topY = bottomY - fit.height;
    const serifBase = topY - 24;
    const regionTop = 138;
    const regionBottom = serifBase - 66;
    const avail = Math.max(180, regionBottom - regionTop);
    const size = Math.min(740, 928, avail);
    const x = Math.round((W - size) / 2);
    const y = Math.round(regionTop + Math.max(0, (regionBottom - regionTop - size) / 2));
    drawArtwork(ctx, s.coverArt.img, x, y, size, size, 28, fg);

    drawSerif(ctx, s.artist, 74, serifBase, 58, fg);
    drawTitle(ctx, fit, 76, topY, fg);
    drawFooter(ctx, fg, s.handle, 'SWIPE');
    applyGrain(ctx);
  }

  function renderCTAArtwork(ctx, s, p) {
    const bg = s.artBg || p.accent2;
    const fg = inkFor(bg);
    fillBg(ctx, bg);
    drawTop(ctx, fg, s.artist, 5, 0.8);

    const artSize = 560;
    const artX = Math.round((W - artSize) / 2);
    drawArtwork(ctx, s.coverArt.img, artX, 130, artSize, artSize, 28, fg);

    drawSerif(ctx, s.artist, 76, 762, 56, fg);
    const fit = fitDisplay(ctx, s.release, {
      maxWidth: 928, maxHeight: 230, maxSize: 230, minSize: 72, maxLines: 2, mode: 'stack'
    });
    const regionTop = 790;
    const regionBottom = 1010;
    const topY = regionTop + Math.max(0, (regionBottom - regionTop - fit.height) / 2);
    const bottomY = drawTitle(ctx, fit, 76, topY, fg);

    const pillText = 'STREAMING EVERYWHERE  /  LINK IN BIO';
    const tw = trackedWidth(ctx, pillText, { family: FONTS.mono, weight: 500, size: 19, tracking: 1.7 });
    const pillX = 76;
    const pillY = Math.min(bottomY + 30, 1044);
    const pillH = 52;
    const pillW = Math.min(928, tw + 44);
    ctx.save();
    rrPath(ctx, pillX, pillY, pillW, pillH, 26);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
    drawMono(ctx, pillText, pillX + 22, pillY + 33, {
      size: 19, tracking: 1.7, color: bg, weight: 500
    });

    const waveTop = pillY + pillH + 38;
    if (waveTop <= 1150) {
      drawWaveBars(ctx, s.audio.peaks, {
        x: 78, y: waveTop, w: 924, h: 56, count: 72, gap: 0.5, min: 0.07,
        color: fg, color2: fg, highlightMod: 9, mode: 'center', alpha: 0.86
      });
    }

    drawFooter(ctx, fg, s.handle, 'SAVE + SHARE');
    applyGrain(ctx);
  }

  function renderCover(ctx, s, p) {
    if (s.coverArt) {
      renderCoverArtwork(ctx, s, p);
      return;
    }
    fillBg(ctx, p.bg);
    drawCoverArt(ctx, p, s.audio.peaks, s.variation);
    drawTop(ctx, p.ink, s.artist, 1);
    const fit = fitDisplay(ctx, s.title, {
      maxWidth: 928, maxHeight: 268, maxSize: 196, minSize: 54, maxLines: 2, mode: 'auto'
    });
    const bottomY = 1198;
    const topY = bottomY - fit.height;
    drawSerif(ctx, s.artist, 74, topY - 26, 62, p.ink);
    drawTitle(ctx, fit, 76, topY, p.ink);
    drawFooter(ctx, p.ink, s.handle, 'SWIPE');
    applyGrain(ctx);
  }

  function renderWave(ctx, s, p) {
    const fg = p.bg;
    fillBg(ctx, p.accent);
    drawTop(ctx, fg, s.artist, 2, 0.78);
    drawMono(ctx, 'NOW PLAYING', 76, 190, { size: 19, tracking: 2.2, color: fg, alpha: 0.72 });
    drawMono(ctx, formatDuration(s.audio.duration), 1004, 190, { size: 19, tracking: 2.2, color: fg, alpha: 0.72, align: 'right' });

    ctx.save();
    ctx.fillStyle = rgba(fg, 0.22);
    ctx.fillRect(76, 526, 928, 1.4);
    ctx.restore();

    drawWaveBars(ctx, s.audio.peaks, {
      x: 76, y: 256, w: 928, h: 540, count: 56, gap: 0.46, min: 0.035,
      color: fg, color2: p.accent2, highlightMod: 9, mode: 'center'
    });

    drawMono(ctx, '0:00', 76, 862, { size: 16, tracking: 1.5, color: fg, alpha: 0.62 });
    drawMono(ctx, formatDuration(s.audio.duration), 1004, 862, { size: 16, tracking: 1.5, color: fg, alpha: 0.62, align: 'right' });

    const fit = fitDisplay(ctx, s.title, {
      maxWidth: 928, maxHeight: 238, maxSize: 168, minSize: 52, maxLines: 2, mode: 'auto'
    });
    const topY = 1198 - fit.height;
    drawSerif(ctx, s.artist, 74, topY - 26, 58, fg);
    drawTitle(ctx, fit, 76, topY, fg);
    drawFooter(ctx, fg, s.handle, 'SWIPE');
    applyGrain(ctx);
  }

  function renderQuote(ctx, s, p) {
    const fg = p.bg;
    fillBg(ctx, p.ink);

    ctx.save();
    ctx.fillStyle = p.accent2;
    ctx.font = 'italic 400 260px ' + FONTS.serif;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('\u201C', 62, 360);
    ctx.restore();
    drawSparkle(ctx, 940, 214, 31, p.accent2, 0.2 + s.variation * 0.25);
    drawTop(ctx, fg, s.artist, 3, 0.74);

    const fit = fitQuote(ctx, s.line, {
      maxWidth: 908, maxHeight: 600, maxSize: 116, minSize: 44, maxLines: 5
    });
    const regionTop = 380;
    const regionBottom = 1010;
    const topY = regionTop + Math.max(0, (regionBottom - regionTop - fit.height) / 2);
    drawQuote(ctx, fit, 84, topY, fg);

    ctx.save();
    ctx.fillStyle = rgba(fg, 0.22);
    ctx.fillRect(76, 1076, 928, 1.4);
    ctx.restore();
    drawMono(ctx, s.title.toUpperCase(), 76, 1122, { size: 21, tracking: 2.2, color: fg, alpha: 0.9 });
    drawWaveBars(ctx, s.audio.peaks, {
      x: 756, y: 1092, w: 248, h: 36, count: 34, gap: 0.38, min: 0.08,
      color: fg, alpha: 0.55, mode: 'center'
    });
    drawFooter(ctx, fg, s.handle, 'SWIPE');
    applyGrain(ctx);
  }

  function renderNotes(ctx, s, p) {
    const fg = p.ink;
    fillBg(ctx, p.bg);
    drawTop(ctx, fg, s.artist, 4);

    ctx.save();
    ctx.fillStyle = p.accent;
    ctx.fillRect(76, 170, 30, 2.6);
    ctx.restore();
    drawMono(ctx, 'TRACK NOTES', 118, 177, { size: 19, tracking: 2.4, color: p.accent });

    const fit = fitDisplay(ctx, s.title, {
      maxWidth: 928, maxHeight: 236, maxSize: 148, minSize: 48, maxLines: 2, mode: 'auto'
    });
    drawTitle(ctx, fit, 76, 452 - fit.height, fg);

    drawMono(ctx, 'FULL TRACK WAVE', 76, 506, { size: 16, tracking: 2, color: fg, alpha: 0.55 });
    drawMono(ctx, 'AUDIO / SHAPE', 1004, 506, { size: 16, tracking: 2, color: fg, alpha: 0.55, align: 'right' });

    ctx.save();
    rrPath(ctx, 76, 524, 928, 238, 18);
    ctx.fillStyle = rgba(fg, 0.035);
    ctx.fill();
    ctx.strokeStyle = rgba(fg, 0.17);
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = rgba(fg, 0.10);
    ctx.fillRect(110, 642, 860, 1.5);
    ctx.restore();

    drawWaveBars(ctx, s.audio.peaks, {
      x: 110, y: 552, w: 860, h: 184, count: 86, gap: 0.5, min: 0.03,
      color: p.accent, color2: p.accent2, highlightMod: 13, mode: 'center'
    });

    const rows = [
      ['DURATION', formatDuration(s.audio.duration)],
      ['SAMPLE RATE', formatSampleRate(s.audio.sampleRate)],
      ['CHANNELS', formatChannels(s.audio.channels)],
      ['SOURCE', s.audio.source]
    ];
    let y = 808;
    const rowH = 82;
    for (let i = 0; i < rows.length; i++) {
      ctx.save();
      ctx.fillStyle = rgba(fg, 0.17);
      ctx.fillRect(76, y, 928, 1.4);
      ctx.restore();
      drawMono(ctx, rows[i][0], 76, y + 51, { size: 18, tracking: 2.2, color: fg, alpha: 0.55 });
      drawTracked(ctx, rows[i][1], 1004, y + 53, {
        family: FONTS.sans, weight: 700, size: 27, tracking: 1.2, color: fg, align: 'right'
      });
      y += rowH;
    }
    ctx.save();
    ctx.fillStyle = rgba(fg, 0.17);
    ctx.fillRect(76, y, 928, 1.4);
    ctx.restore();

    drawFooter(ctx, fg, s.handle, 'SWIPE');
    applyGrain(ctx);
  }

  function renderCTA(ctx, s, p) {
    if (s.coverArt) {
      renderCTAArtwork(ctx, s, p);
      return;
    }
    const fg = p.bg;
    fillBg(ctx, p.accent2);

    const vx = s.variation % 3;
    const rcx = 872 + (vx - 1) * 24;
    const rcy = 516 + (vx === 1 ? 18 : 0);
    ctx.save();
    ctx.strokeStyle = rgba(fg, 0.14);
    ctx.lineWidth = 1.6;
    const radii = [210, 330, 450];
    for (let i = 0; i < radii.length; i++) {
      ctx.beginPath();
      ctx.arc(rcx, rcy, radii[i], 0, TAU);
      ctx.stroke();
    }
    ctx.restore();

    drawSparkle(ctx, 940, 242 - vx * 10, 31, p.accent, 0.2 + s.variation * 0.2);
    drawTop(ctx, fg, s.artist, 5, 0.8);
    drawSerif(ctx, s.artist, 76, 246, 62, fg);

    const fit = fitDisplay(ctx, s.release, {
      maxWidth: 928, maxHeight: 470, maxSize: 330, minSize: 76, maxLines: 3, mode: 'stack'
    });
    const regionTop = 292;
    const regionBottom = 905;
    const topY = regionTop + Math.max(0, (regionBottom - regionTop - fit.height) / 2);
    const bottomY = drawTitle(ctx, fit, 76, topY, fg);

    const pillText = 'STREAMING EVERYWHERE  /  LINK IN BIO';
    const tw = trackedWidth(ctx, pillText, { family: FONTS.mono, weight: 500, size: 19, tracking: 1.7 });
    const pillX = 76;
    const pillY = Math.min(bottomY + 40, 962);
    const pillH = 56;
    const pillW = Math.min(928, tw + 44);
    ctx.save();
    rrPath(ctx, pillX, pillY, pillW, pillH, 28);
    ctx.fillStyle = fg;
    ctx.fill();
    ctx.restore();
    drawMono(ctx, pillText, pillX + 22, pillY + 35, {
      size: 19, tracking: 1.7, color: p.accent2, weight: 500
    });

    const waveTop = Math.max(pillY + pillH + 44, 1024);
    drawWaveBars(ctx, s.audio.peaks, {
      x: 78, y: waveTop, w: 924, h: 74, count: 72, gap: 0.5, min: 0.07,
      color: fg, color2: p.accent, highlightMod: 9, mode: 'center', alpha: 0.92
    });

    drawFooter(ctx, fg, s.handle, 'SAVE + SHARE');
    applyGrain(ctx);
  }

  /* ---------- custom image slides ---------- */

  function renderCustomSlide(canvas, img) {
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#121310';
    ctx.fillRect(0, 0, w, h);
    const iw = img.naturalWidth || img.width || 0;
    const ih = img.naturalHeight || img.height || 0;
    if (iw > 0 && ih > 0) {
      const scale = Math.max(w / iw, h / ih);
      const sw = w / scale;
      const sh = h / scale;
      const sx = (iw - sw) / 2;
      const sy = (ih - sh) / 2;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, sx, sy, sw, sh, 0, 0, w, h);
    }
    ctx.restore();
    return canvas;
  }

  let baseCanvas = null;
  function getBaseCanvas() {
    if (!baseCanvas) {
      baseCanvas = document.createElement('canvas');
      baseCanvas.width = W;
      baseCanvas.height = H;
    }
    return baseCanvas;
  }

  function formatForSize(w, h) {
    for (let i = 0; i < FORMATS.length; i++) {
      if (FORMATS[i].w === w && FORMATS[i].h === h) return FORMATS[i];
    }
    return FORMATS[0];
  }

  function getFormat(formatId) {
    for (let i = 0; i < FORMATS.length; i++) {
      if (FORMATS[i].id === formatId) return FORMATS[i];
    }
    return null;
  }

  function composeToFormat(ctx, base, bg, fmt) {
    const w = fmt.w;
    const h = fmt.h;
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    if (w === W && h === H) {
      ctx.drawImage(base, 0, 0);
    } else if (h > w) {
      ctx.drawImage(base, 0, Math.round((h - H) / 2));
    } else {
      const scale = Math.min(w / W, h / H);
      const dw = Math.round(W * scale);
      const dh = Math.round(H * scale);
      ctx.drawImage(base, Math.round((w - dw) / 2), Math.round((h - dh) / 2), dw, dh);
    }
    ctx.restore();
  }

  function slideBackgroundColor(index, s, p) {
    if (s.coverArt && s.artBg && (index === 0 || index === 4)) return s.artBg;
    if (index === 0 || index === 3) return p.bg;
    if (index === 1) return p.accent;
    if (index === 2) return p.ink;
    return p.accent2;
  }

  function drawCustomPlaceholderBase(ctx, p, fmt) {
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, W, H);
    fillBg(ctx, p.bg);
    drawMono(ctx, 'YOUR SLIDE', 76, 92, { size: 20, tracking: 2.2, color: p.ink, alpha: 0.78 });
    drawMono(ctx, fmt.note, 1004, 92, { size: 20, tracking: 2.2, color: p.ink, alpha: 0.78, align: 'right' });
    drawSparkle(ctx, 952, 190, 28, p.accent, 0.25);

    ctx.save();
    rrPath(ctx, 100, 250, 880, 750, 34);
    ctx.strokeStyle = rgba(p.ink, 0.26);
    ctx.lineWidth = 2;
    ctx.setLineDash([16, 14]);
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.fillStyle = p.accent;
    ctx.beginPath();
    ctx.arc(540, 565, 72, 0, TAU);
    ctx.fill();
    ctx.strokeStyle = p.bg;
    ctx.lineWidth = 8;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(540, 531);
    ctx.lineTo(540, 599);
    ctx.moveTo(506, 565);
    ctx.lineTo(574, 565);
    ctx.stroke();
    ctx.restore();

    drawMono(ctx, 'ADD AN IMAGE TO BEGIN', 540, 735, { size: 19, tracking: 2.4, color: p.accent, align: 'center' });
    ctx.save();
    ctx.fillStyle = rgba(p.ink, 0.2);
    ctx.fillRect(460, 778, 160, 1.4);
    ctx.restore();
    drawMono(ctx, 'JPG / PNG / WEBP', 540, 840, { size: 16, tracking: 2.2, color: p.ink, alpha: 0.45, align: 'center' });

    ctx.save();
    ctx.fillStyle = p.ink;
    ctx.font = 'italic 400 48px ' + FONTS.serif;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'alphabetic';
    ctx.fillText('Then add a WAV or MP3 for each slide.', 540, 1136);
    ctx.restore();
    drawMono(ctx, 'YOUR IMAGES STAY IN YOUR BROWSER', 540, 1288, { size: 16, tracking: 2.2, color: p.ink, alpha: 0.5, align: 'center' });
    applyGrain(ctx);
    ctx.restore();
  }

  function renderCustomPlaceholder(canvas, paletteId) {
    let p = PALETTES[0];
    for (let i = 0; i < PALETTES.length; i++) {
      if (PALETTES[i].id === paletteId) { p = PALETTES[i]; break; }
    }
    const w = canvas.width || W;
    const h = canvas.height || H;
    const fmt = formatForSize(w, h);
    const base = getBaseCanvas();
    suppressBaseGrain = fmt.id !== '4x5';
    drawCustomPlaceholderBase(base.getContext('2d'), p, fmt);
    suppressBaseGrain = false;
    const tctx = canvas.getContext('2d');
    composeToFormat(tctx, base, p.bg, fmt);
    if (fmt.id !== '4x5') applyGrain(tctx, fmt.w, fmt.h);
  }

  const RENDERERS = [renderCover, renderWave, renderQuote, renderNotes, renderCTA];

  function renderSlides(input, canvases, formatId) {
    const s = normalise(input);
    let palette = PALETTES[0];
    for (let i = 0; i < PALETTES.length; i++) {
      if (PALETTES[i].id === s.paletteId) { palette = PALETTES[i]; break; }
    }
    const first = canvases[0];
    const fmt = getFormat(formatId) || formatForSize(first && first.width, first && first.height);
    const base = getBaseCanvas();
    const bctx = base.getContext('2d');
    for (let i = 0; i < RENDERERS.length; i++) {
      bctx.save();
      bctx.setTransform(1, 0, 0, 1, 0, 0);
      bctx.globalAlpha = 1;
      bctx.globalCompositeOperation = 'source-over';
      bctx.clearRect(0, 0, W, H);
      suppressBaseGrain = fmt.id !== '4x5';
      RENDERERS[i](bctx, s, palette);
      suppressBaseGrain = false;
      bctx.restore();
      const target = canvases[i];
      if (!target) continue;
      if (target.width !== fmt.w) target.width = fmt.w;
      if (target.height !== fmt.h) target.height = fmt.h;
      const tctx = target.getContext('2d');
      composeToFormat(tctx, base, slideBackgroundColor(i, s, palette), fmt);
      if (fmt.id !== '4x5') applyGrain(tctx, fmt.w, fmt.h);
    }
    return canvases;
  }

  function ensureFonts() {
    if (!document.fonts || !document.fonts.load) return Promise.resolve();
    const specs = [
      '400 100px Anton',
      'italic 400 100px "Instrument Serif"',
      '400 100px "Instrument Serif"',
      '500 20px "DM Mono"',
      '400 20px "DM Mono"',
      '500 20px Manrope',
      '600 20px Manrope',
      '700 20px Manrope',
      '800 20px Manrope'
    ];
    return Promise.all(specs.map(function (spec) {
      return document.fonts.load(spec).catch(function () {});
    })).then(function () {
      return document.fonts.ready;
    }).catch(function () {});
  }

  window.Hushwave = {
    W: W,
    H: H,
    PALETTES: PALETTES,
    SLIDES: SLIDES,
    FORMATS: FORMATS,
    getFormat: getFormat,
    normaliseHex: normaliseHex,
    inkFor: inkFor,
    makeDemoPeaks: makeDemoPeaks,
    formatDuration: formatDuration,
    formatSampleRate: formatSampleRate,
    formatChannels: formatChannels,
    renderSlides: renderSlides,
    renderCustomSlide: renderCustomSlide,
    renderCustomPlaceholder: renderCustomPlaceholder,
    ensureFonts: ensureFonts
  };
})();

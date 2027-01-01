/* HUSHWAVE app: auto slides, custom image + audio slides, and sharing. */
(function () {
  'use strict';

  const H = window.Hushwave;
  if (!H) {
    console.error('Hushwave renderer did not load.');
    return;
  }

  function $(id) { return document.getElementById(id); }
  function pad2(n) { return String(n).padStart(2, '0'); }

  const els = {
    uploadArea: $('uploadArea'),
    fileInput: $('fileInput'),
    dropzone: $('dropzone'),
    dropTitle: $('dropTitle'),
    dropHint: $('dropHint'),
    trackCard: $('trackCard'),
    trackName: $('trackName'),
    trackFacts: $('trackFacts'),
    replaceBtn: $('replaceBtn'),
    playBtn: $('playBtn'),
    progressFill: $('progressFill'),
    playerTime: $('playerTime'),
    uploadError: $('uploadError'),
    artistInput: $('artistInput'),
    titleInput: $('titleInput'),
    lineInput: $('lineInput'),
    releaseInput: $('releaseInput'),
    handleInput: $('handleInput'),
    shuffleBtn: $('shuffleBtn'),
    paletteGrid: $('paletteGrid'),
    sourceBadge: $('sourceBadge'),
    previewSub: $('previewSub'),
    previewCanvas: $('previewCanvas'),
    prevBtn: $('prevBtn'),
    nextBtn: $('nextBtn'),
    slideName: $('slideName'),
    slideIndex: $('slideIndex'),
    slideTotal: $('slideTotal'),
    filmstrip: $('filmstrip'),
    downloadAllBtn: $('downloadAllBtn'),
    downloadAllLabel: $('downloadAllLabel'),
    downloadOneBtn: $('downloadOneBtn'),
    reelBtn: $('reelBtn'),
    reelLabel: $('reelLabel'),
    shareBtn: $('shareBtn'),
    shareLabel: $('shareLabel'),
    copyCaptionBtn: $('copyCaptionBtn'),
    captionText: $('captionText'),
    resetPostTextBtn: $('resetPostTextBtn'),
    altList: $('altList'),
    postCustomHint: $('postCustomHint'),
    sizeBadge: $('sizeBadge'),
    formatCorner: $('formatCorner'),
    customTip: $('customTip'),
    previewStepNo: $('previewStepNo'),
    formatBtns: Array.from(document.querySelectorAll('.format-btn')),
    artInput: $('artInput'),
    artDropzone: $('artDropzone'),
    artDropTitle: $('artDropTitle'),
    artHint: $('artHint'),
    artCard: $('artCard'),
    artThumb: $('artThumb'),
    artName: $('artName'),
    artReplaceBtn: $('artReplaceBtn'),
    artRemoveBtn: $('artRemoveBtn'),
    artBgInput: $('artBgInput'),
    artBgHex: $('artBgHex'),
    artBgReset: $('artBgReset'),
    artError: $('artError'),
    toast: $('toast'),
    audioEl: $('audioEl'),
    customAudioEl: $('customAudioEl'),
    modeAuto: $('modeAuto'),
    modeCustom: $('modeCustom'),
    modeHint: $('modeHint'),
    customTabCount: $('customTabCount'),
    autoStudio: $('autoStudio'),
    customStudio: $('customStudio'),
    customMax: $('customMax'),
    imageInput: $('imageInput'),
    slideAudioInput: $('slideAudioInput'),
    imageDropzone: $('imageDropzone'),
    imageDropTitle: $('imageDropTitle'),
    imageDropHint: $('imageDropHint'),
    customError: $('customError'),
    customList: $('customList'),
    customPlayer: $('customPlayer'),
    customPlayBtn: $('customPlayBtn'),
    customAudioName: $('customAudioName'),
    customProgressFill: $('customProgressFill'),
    customTime: $('customTime')
  };

  const MAX_CUSTOM_SLIDES = 15;
  const DROP_TITLE = 'Drop your track here';
  const DROP_HINT = 'or click to browse — MP3, WAV, M4A, OGG';
  const IMAGE_DROP_TITLE = 'Drop your images here';
  const IMAGE_DROP_HINT = 'or click to browse — JPG, PNG, WebP, GIF. Add many at once.';
  const ART_DROP_TITLE = 'Add cover art';
  const ART_DROP_HINT = 'JPG, PNG, WebP or GIF. Shown on slides 1 and 5.';
  const PLAY_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M7 4.5v15l13-7.5-13-7.5Z"/></svg>';
  const PAUSE_ICON = '<svg viewBox="0 0 24 24" width="13" height="13" fill="currentColor" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>';
  const PALETTE_LOOKS = {
    volt: 'a near-black background with lime green and coral accents',
    glow: 'a deep plum background with peach and pink accents',
    ultra: 'a dark navy background with lavender and cyan accents',
    ember: 'a dark brown background with orange and yellow accents',
    tide: 'a deep green background with mint and yellow accents'
  };
  const KIT_KEY = 'hushwave-kit-v1';

  function readKit() {
    try {
      const raw = window.localStorage.getItem(KIT_KEY);
      if (!raw) return null;
      const kit = JSON.parse(raw);
      return kit && typeof kit === 'object' ? kit : null;
    } catch (_) {
      return null;
    }
  }

  function writeKit() {
    try {
      window.localStorage.setItem(KIT_KEY, JSON.stringify({
        artist: state.artist,
        handle: state.handle,
        line: state.line,
        paletteId: state.paletteId,
        formatId: state.formatId
      }));
    } catch (_) {
      /* Storage may be blocked or full. The studio still works. */
    }
  }

  const state = {
    mode: 'auto',
    slide: 0,
    artist: els.artistInput.value,
    title: els.titleInput.value,
    line: els.lineInput.value,
    release: els.releaseInput.value,
    handle: els.handleInput.value,
    paletteId: H.PALETTES[0].id,
    variation: 0,
    formatId: '4x5',
    coverArt: null,
    artBg: H.PALETTES[0].bg,
    artBgTouched: false,
    audio: {
      isDemo: true,
      fileName: 'Demo Signal',
      duration: 198,
      sampleRate: 44100,
      channels: 2,
      source: 'DEMO SIGNAL',
      peaks: H.makeDemoPeaks(512),
      url: null
    },
    customSlides: []
  };

  const savedKit = readKit();
  if (savedKit) {
    if (typeof savedKit.artist === 'string') {
      state.artist = savedKit.artist.slice(0, 26);
      els.artistInput.value = state.artist;
    }
    if (typeof savedKit.handle === 'string') {
      state.handle = savedKit.handle.slice(0, 24);
      els.handleInput.value = state.handle;
    }
    if (typeof savedKit.line === 'string') {
      state.line = savedKit.line.slice(0, 110);
      els.lineInput.value = state.line;
    }
    for (let i = 0; i < H.PALETTES.length; i++) {
      if (H.PALETTES[i].id === savedKit.paletteId) {
        state.paletteId = H.PALETTES[i].id;
        state.artBg = H.PALETTES[i].bg;
        break;
      }
    }
    if (H.getFormat(savedKit.formatId)) state.formatId = savedKit.formatId;
  }

  /* ---------- canvases ---------- */

  const autoCanvases = H.SLIDES.map(function () { return document.createElement('canvas'); });
  const placeholderCanvas = document.createElement('canvas');
  const previewCtx = els.previewCanvas.getContext('2d');
  const thumbCanvases = [];

  function currentFormat() {
    return H.getFormat(state.formatId) || H.FORMATS[0];
  }

  function syncCanvasSizes() {
    const fmt = currentFormat();
    autoCanvases.forEach(function (c) {
      if (c.width !== fmt.w || c.height !== fmt.h) { c.width = fmt.w; c.height = fmt.h; }
    });
    if (placeholderCanvas.width !== fmt.w || placeholderCanvas.height !== fmt.h) {
      placeholderCanvas.width = fmt.w;
      placeholderCanvas.height = fmt.h;
    }
    if (els.previewCanvas.width !== fmt.w || els.previewCanvas.height !== fmt.h) {
      els.previewCanvas.width = fmt.w;
      els.previewCanvas.height = fmt.h;
    }
    state.customSlides.forEach(function (slide) {
      if (slide.canvas.width !== fmt.w || slide.canvas.height !== fmt.h) {
        slide.canvas.width = fmt.w;
        slide.canvas.height = fmt.h;
        H.renderCustomSlide(slide.canvas, slide.image.img);
      }
    });
  }

  function makeCanvas() {
    const fmt = currentFormat();
    const c = document.createElement('canvas');
    c.width = fmt.w;
    c.height = fmt.h;
    return c;
  }

  /* ---------- active carousel helpers ---------- */

  function activeCount() {
    return state.mode === 'auto' ? H.SLIDES.length : state.customSlides.length;
  }

  function activeMeta() {
    if (state.mode === 'auto') return H.SLIDES;
    return state.customSlides.map(function (_, i) {
      return { id: 'custom-' + i, name: 'Photo', file: 'custom-' + (i + 1) };
    });
  }

  function activeCanvasAt(index) {
    if (state.mode === 'auto') return autoCanvases[index] || autoCanvases[0];
    const slide = state.customSlides[index];
    return slide ? slide.canvas : null;
  }

  /* ---------- palettes ---------- */

  function syncPaletteUI() {
    Array.from(els.paletteGrid.children).forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.palette === state.paletteId));
    });
  }

  H.PALETTES.forEach(function (p) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'palette';
    btn.dataset.palette = p.id;
    btn.title = p.name + ' palette';
    btn.setAttribute('aria-label', p.name + ' palette');
    btn.setAttribute('aria-pressed', String(p.id === state.paletteId));
    btn.innerHTML =
      '<span class="palette-swatch" style="background:linear-gradient(135deg,' + p.bg + ' 0 46%,' + p.accent + ' 46% 76%,' + p.accent2 + ' 76% 100%)">' +
        '<span class="palette-check"><svg viewBox="0 0 24 24" width="10" height="10" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg></span>' +
      '</span>' +
      '<span class="palette-name">' + p.short + '</span>';
    btn.addEventListener('click', function () {
      state.paletteId = p.id;
      syncPaletteUI();
      writeKit();
      if (!state.artBgTouched) {
        state.artBg = p.bg;
        syncArtBgUI();
      }
      H.renderCustomPlaceholder(placeholderCanvas, state.paletteId);
      if (state.mode === 'auto') renderNow();
      else copyToPreview();
    });
    els.paletteGrid.appendChild(btn);
  });

  /* ---------- filmstrip + preview ---------- */

  function buildFilmstrip() {
    els.filmstrip.innerHTML = '';
    thumbCanvases.length = 0;
    const list = activeMeta();
    list.forEach(function (slide, i) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'thumb';
      btn.dataset.index = String(i);
      btn.setAttribute('aria-label', 'Show slide ' + (i + 1) + ': ' + slide.name);
      const fmt = currentFormat();
      const c = document.createElement('canvas');
      c.width = 160;
      c.height = Math.round(160 * fmt.h / fmt.w);
      const label = document.createElement('span');
      label.className = 'thumb-label';
      label.innerHTML = '<b>' + pad2(i + 1) + '</b> ' + slide.name;
      btn.appendChild(c);
      btn.appendChild(label);
      btn.addEventListener('click', function () { goSlide(i); });
      els.filmstrip.appendChild(btn);
      thumbCanvases.push(c);
    });
  }

  function refreshThumbs() {
    for (let i = 0; i < thumbCanvases.length; i++) {
      const c = thumbCanvases[i];
      const x = c.getContext('2d');
      x.clearRect(0, 0, c.width, c.height);
      const src = activeCanvasAt(i);
      if (!src) continue;
      x.imageSmoothingEnabled = true;
      x.imageSmoothingQuality = 'high';
      x.drawImage(src, 0, 0, c.width, c.height);
    }
  }

  function copyToPreview() {
    const count = activeCount();
    let src;
    if (state.mode === 'auto') {
      src = autoCanvases[state.slide] || autoCanvases[0];
    } else if (count > 0) {
      src = activeCanvasAt(state.slide) || placeholderCanvas;
    } else {
      src = placeholderCanvas;
    }
    previewCtx.save();
    previewCtx.setTransform(1, 0, 0, 1, 0, 0);
    previewCtx.globalAlpha = 1;
    previewCtx.clearRect(0, 0, els.previewCanvas.width, els.previewCanvas.height);
    if (src) previewCtx.drawImage(src, 0, 0);
    previewCtx.restore();

    const metaList = activeMeta();
    const meta = metaList[state.slide];
    let label;
    if (state.mode === 'custom') {
      label = count > 0
        ? 'Slide ' + (state.slide + 1) + ' of ' + count + ': your uploaded image.'
        : 'No custom slides yet. Add an image to begin.';
    } else {
      label = 'Slide ' + (state.slide + 1) + ' of ' + count + ': ' + (meta ? meta.name : '') + '.';
    }
    els.previewCanvas.setAttribute('aria-label', label);
  }

  function scrollActiveThumb() {
    const btn = els.filmstrip.children[state.slide];
    if (!btn || els.filmstrip.scrollWidth <= els.filmstrip.clientWidth + 1) return;
    const b = btn.getBoundingClientRect();
    const s = els.filmstrip.getBoundingClientRect();
    if (b.left < s.left + 4) els.filmstrip.scrollLeft += b.left - s.left - 10;
    else if (b.right > s.right - 4) els.filmstrip.scrollLeft += b.right - s.right + 10;
  }

  function updateSourceUI() {
    if (state.mode === 'custom') {
      const n = state.customSlides.length;
      els.sourceBadge.textContent = 'YOUR SLIDES';
      els.sourceBadge.className = n > 0 ? 'badge live' : 'badge demo';
      els.previewSub.textContent = n > 0
        ? n + (n === 1 ? ' slide' : ' slides') + ' ready. Each slide can play its own sound.'
        : 'Add images on the left, then give each slide a WAV or MP3.';
      return;
    }
    const live = !state.audio.isDemo;
    els.sourceBadge.textContent = live ? 'YOUR TRACK' : 'DEMO PREVIEW';
    els.sourceBadge.className = live ? 'badge live' : 'badge demo';
    els.previewSub.textContent = live
      ? 'Drawn from your waveform. Edit the words or look on the left.'
      : 'Demo preview. Upload your track to make it yours.';
  }

  function updateModeUI() {
    const custom = state.mode === 'custom';
    els.modeAuto.setAttribute('aria-pressed', String(!custom));
    els.modeCustom.setAttribute('aria-pressed', String(custom));
    if (els.previewStepNo) els.previewStepNo.textContent = custom ? '03' : '05';
    els.autoStudio.hidden = custom;
    els.customStudio.hidden = !custom;
    els.customPlayer.hidden = !custom;
    els.customTabCount.textContent = String(state.customSlides.length);
    els.customMax.textContent = state.customSlides.length + ' / ' + MAX_CUSTOM_SLIDES;
    if (custom) {
      const n = state.customSlides.length;
      els.modeHint.textContent = n > 0
        ? n + (n === 1 ? ' slide' : ' slides') + '. Each slide has its own sound.'
        : 'Add images, then give each slide its own WAV or MP3.';
    } else {
      els.modeHint.textContent = 'Five quick slides drawn from your track.';
    }
  }

  function updateSlideUI() {
    const count = activeCount();
    const has = count > 0;
    if (state.slide >= count) state.slide = has ? count - 1 : 0;
    if (state.slide < 0) state.slide = 0;
    const metaList = activeMeta();
    const meta = metaList[state.slide];

    els.slideIndex.textContent = has ? pad2(state.slide + 1) : '00';
    els.slideTotal.textContent = pad2(count);
    if (!has) els.slideName.textContent = state.mode === 'custom' ? 'Your slides' : 'Cover';
    else els.slideName.textContent = state.mode === 'auto' ? meta.name : 'Your slide';

    els.prevBtn.disabled = !has || state.slide === 0;
    els.nextBtn.disabled = !has || state.slide >= count - 1;
    els.downloadOneBtn.disabled = !has || reelBusy;
    els.downloadAllBtn.disabled = !has || downloadingAll || reelBusy;
    els.shareBtn.disabled = !has || reelBusy;
    if (els.reelBtn) els.reelBtn.disabled = !has || reelBusy || downloadingAll;
    els.downloadAllLabel.textContent = has ? 'Download ZIP (' + count + ')' : 'Download ZIP';

    if (has) {
      if (state.mode === 'auto') {
        els.downloadOneBtn.setAttribute('aria-label', 'Download slide ' + (state.slide + 1) + ': ' + meta.name + ' as PNG');
        els.shareBtn.setAttribute('aria-label', 'Share slide ' + (state.slide + 1) + ' to Instagram or your photo album');
      } else {
        els.downloadOneBtn.setAttribute('aria-label', 'Download slide ' + (state.slide + 1) + ' as PNG');
        els.shareBtn.setAttribute('aria-label', 'Share slide ' + (state.slide + 1) + ' to Instagram or your photo album');
      }
    } else {
      els.downloadOneBtn.setAttribute('aria-label', 'Download slide as PNG');
      els.shareBtn.setAttribute('aria-label', 'Share to Instagram or your photo album');
    }

    Array.from(els.filmstrip.children).forEach(function (btn, i) {
      btn.setAttribute('aria-current', i === state.slide ? 'true' : 'false');
    });
    Array.from(els.customList.querySelectorAll('.slide-card')).forEach(function (card, i) {
      card.classList.toggle('is-current', state.mode === 'custom' && i === state.slide);
    });
    scrollActiveThumb();
  }

  /* ---------- auto rendering ---------- */

  let renderTimer = null;
  let autoDirty = true;

  function renderAutoCanvases() {
    const fmt = currentFormat();
    for (let i = 0; i < autoCanvases.length; i++) {
      if (autoCanvases[i].width !== fmt.w || autoCanvases[i].height !== fmt.h) {
        autoCanvases[i].width = fmt.w;
        autoCanvases[i].height = fmt.h;
      }
    }
    H.renderSlides({
      artist: state.artist,
      title: state.title,
      line: state.line,
      release: state.release,
      handle: state.handle,
      paletteId: state.paletteId,
      variation: state.variation,
      coverArt: state.coverArt ? { img: state.coverArt.img } : null,
      artBg: state.artBg,
      audio: state.audio
    }, autoCanvases, state.formatId);
    autoDirty = false;
  }

  function refreshAutoView() {
    copyToPreview();
    refreshThumbs();
    updatePostText();
  }

  function drawAll() {
    renderTimer = null;
    renderAutoCanvases();
    if (state.mode === 'auto') refreshAutoView();
  }

  function renderNow() {
    autoDirty = true;
    if (renderTimer) {
      clearTimeout(renderTimer);
      renderTimer = null;
    }
    renderAutoCanvases();
    if (state.mode === 'auto') refreshAutoView();
  }

  function scheduleRender() {
    autoDirty = true;
    if (renderTimer) clearTimeout(renderTimer);
    renderTimer = setTimeout(drawAll, 70);
  }

  function ensureAutoFresh() {
    if (autoDirty || renderTimer) renderNow();
  }

  function goSlide(index, opts) {
    const count = activeCount();
    const next = count === 0 ? 0 : Math.max(0, Math.min(count - 1, index));
    const changed = next !== state.slide;
    const wasPlaying = state.mode === 'custom' && !els.customAudioEl.paused && !els.customAudioEl.ended;
    state.slide = next;

    if (state.mode === 'auto') {
      ensureAutoFresh();
      copyToPreview();
    } else {
      copyToPreview();
    }
    updateSlideUI();
    if (state.mode === 'custom' && (changed || (opts && opts.resyncAudio))) {
      loadCustomAudioForSlide(wasPlaying && changed);
    }
  }

  /* ---------- mode switch ---------- */

  function stopAllAudio() {
    cancelAnimationFrame(customRaf);
    els.customAudioEl.pause();
    els.customAudioEl.removeAttribute('src');
    delete els.customAudioEl.dataset.slideId;
    try { els.customAudioEl.load(); } catch (_) { /* ignore */ }
    cancelAnimationFrame(rafId);
    els.audioEl.pause();
  }

  function setMode(mode) {
    if (mode !== 'auto' && mode !== 'custom') return;
    if (reelBusy || mode === state.mode) return;
    stopAllAudio();
    if (renderTimer) {
      clearTimeout(renderTimer);
      renderTimer = null;
    }
    state.mode = mode;
    state.slide = 0;
    if (mode === 'auto' && autoDirty) renderAutoCanvases();
    buildFilmstrip();
    refreshThumbs();
    updateModeUI();
    updateSourceUI();
    copyToPreview();
    updateSlideUI();
    updatePostText();
    if (mode === 'custom') loadCustomAudioForSlide(false);
    else updateCustomPlayerUI();
  }

  els.modeAuto.addEventListener('click', function () { setMode('auto'); });
  els.modeCustom.addEventListener('click', function () { setMode('custom'); });

  /* ---------- export size ---------- */

  function syncFormatUI() {
    const fmt = currentFormat();
    els.formatBtns.forEach(function (btn) {
      btn.setAttribute('aria-pressed', String(btn.dataset.format === fmt.id));
    });
    els.sizeBadge.textContent = fmt.w + ' × ' + fmt.h;
    els.formatCorner.textContent = fmt.short;
    els.customTip.textContent = 'Slides crop to ' + fmt.short + ' (' + fmt.w + ' × ' + fmt.h + '). Each slide can play its own WAV or MP3. Up to 15 slides.';
  }

  function applyFormat() {
    syncCanvasSizes();
    H.renderCustomPlaceholder(placeholderCanvas, state.paletteId);
    syncFormatUI();
    renderAutoCanvases();
    buildFilmstrip();
    refreshThumbs();
    copyToPreview();
    updateSlideUI();
  }

  function setFormat(formatId) {
    if (!H.getFormat(formatId) || formatId === state.formatId) return;
    state.formatId = formatId;
    writeKit();
    applyFormat();
    const fmt = currentFormat();
    showToast('Size: ' + fmt.short + ' (' + fmt.w + ' × ' + fmt.h + ').');
  }

  els.formatBtns.forEach(function (btn) {
    btn.addEventListener('click', function () {
      if (downloadingAll || reelBusy) return;
      setFormat(btn.dataset.format);
    });
  });

  /* ---------- auto text inputs ---------- */

  [
    ['artistInput', 'artist'],
    ['titleInput', 'title'],
    ['lineInput', 'line'],
    ['releaseInput', 'release'],
    ['handleInput', 'handle']
  ].forEach(function (pair) {
    const el = els[pair[0]];
    el.addEventListener('input', function () {
      state[pair[1]] = el.value;
      scheduleRender();
      if (pair[1] === 'artist' || pair[1] === 'line' || pair[1] === 'handle') writeKit();
    });
  });

  els.shuffleBtn.addEventListener('click', function () {
    state.variation = (state.variation + 1) % 300;
    renderNow();
    const styles = ['Corona sun', 'Eclipse cut', 'Vinyl ring'];
    showToast('Artwork shuffled: ' + styles[state.variation % 3] + '.');
  });

  /* ---------- auto upload ---------- */

  let decodeBusy = false;

  function showError(message) {
    els.uploadError.textContent = message;
    els.uploadError.hidden = false;
  }

  function clearError() {
    els.uploadError.hidden = true;
    els.uploadError.textContent = '';
  }

  function setLoading(loading) {
    els.uploadArea.classList.toggle('is-loading', loading);
    els.uploadArea.setAttribute('aria-busy', String(loading));
    els.dropzone.disabled = loading;
    if (loading) {
      els.dropTitle.textContent = 'Reading your track…';
      els.dropHint.textContent = 'Analysing the waveform in your browser';
      els.trackCard.hidden = true;
      els.dropzone.hidden = false;
    } else {
      els.dropTitle.textContent = DROP_TITLE;
      els.dropHint.textContent = DROP_HINT;
    }
  }

  function refreshUploadView() {
    els.dropTitle.textContent = DROP_TITLE;
    els.dropHint.textContent = DROP_HINT;
    const loaded = !state.audio.isDemo;
    els.trackCard.hidden = !loaded;
    els.dropzone.hidden = loaded;
  }

  function fileKind(file) {
    const parts = String(file.name || '').split('.');
    if (parts.length < 2) return 'AUDIO';
    const ext = parts.pop().toUpperCase();
    return /^[A-Z0-9]{2,5}$/.test(ext) ? ext : 'AUDIO';
  }

  function titleFromFile(name) {
    let base = String(name || '').replace(/\.[^.]+$/, '').replace(/_+/g, ' ').replace(/\s+/g, ' ').trim();
    if (!base) base = 'Untitled Track';
    return base.slice(0, 40).trim();
  }

  function looksLikeAudio(file) {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    if (type.indexOf('audio/') === 0) return true;
    if (/^(video|image|text)\//.test(type)) return false;
    return /\.(mp3|wav|m4a|aac|ogg|oga|flac|opus|webm)$/i.test(file.name || '');
  }

  async function analyseFile(file) {
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) throw new Error('Web Audio is not supported in this browser.');
    const ctx = new AudioCtx();
    let buffer;
    try {
      const data = await file.arrayBuffer();
      buffer = await ctx.decodeAudioData(data);
    } finally {
      try { await ctx.close(); } catch (_) { /* ignore */ }
    }
    if (!buffer || !buffer.length) throw new Error('Empty audio file.');

    const N = 512;
    const peaks = new Array(N).fill(0);
    const channelCount = Math.min(buffer.numberOfChannels, 2);
    const channels = [];
    for (let c = 0; c < channelCount; c++) channels.push(buffer.getChannelData(c));
    const len = buffer.length;

    for (let b = 0; b < N; b++) {
      const start = Math.floor((b * len) / N);
      const end = Math.max(start + 1, Math.floor(((b + 1) * len) / N));
      const step = Math.max(1, Math.floor((end - start) / 1536));
      let max = 0;
      for (let c = 0; c < channelCount; c++) {
        const d = channels[c];
        for (let i = start; i < end; i += step) {
          const v = d[i];
          const av = v < 0 ? -v : v;
          if (av > max) max = av;
        }
      }
      peaks[b] = max;
    }

    const sorted = peaks.slice().sort(function (a, b) { return a - b; });
    const ref = sorted[Math.floor(N * 0.98)] || sorted[N - 1] || 1;
    const shaped = peaks.map(function (v) {
      return Math.max(0.02, Math.min(1, Math.pow(Math.min(1, v / ref), 0.72)));
    });

    return {
      peaks: shaped,
      duration: buffer.duration,
      sampleRate: buffer.sampleRate,
      channels: buffer.numberOfChannels
    };
  }

  async function handleFile(file) {
    if (decodeBusy || !file) return;
    if (!looksLikeAudio(file)) {
      showError('That file is not audio. Try an MP3, WAV, M4A or OGG file.');
      els.fileInput.value = '';
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      showError('That file is larger than 200 MB. Try a shorter or smaller file.');
      els.fileInput.value = '';
      return;
    }

    decodeBusy = true;
    clearError();
    setLoading(true);

    try {
      const info = await analyseFile(file);
      stopPlayback();

      if (state.audio.url) URL.revokeObjectURL(state.audio.url);
      const url = URL.createObjectURL(file);
      state.audio = {
        isDemo: false,
        fileName: file.name,
        duration: info.duration,
        sampleRate: info.sampleRate,
        channels: info.channels,
        source: fileKind(file),
        peaks: info.peaks,
        url: url
      };
      els.audioEl.src = url;
      els.audioEl.load();

      const title = titleFromFile(file.name);
      state.title = title;
      els.titleInput.value = title;

      setLoading(false);
      refreshUploadView();
      updateTrackCard();
      resetPlayerUI();
      updateSourceUI();
      renderNow();
      state.slide = 0;
      copyToPreview();
      updateSlideUI();
      showToast('Track loaded. Your 5 slides are ready.');
    } catch (err) {
      console.warn('Hushwave: could not decode audio', err);
      setLoading(false);
      refreshUploadView();
      showError('We could not read this audio file. Try an MP3, WAV, M4A or OGG file.');
    } finally {
      decodeBusy = false;
      els.fileInput.value = '';
    }
  }

  function updateTrackCard() {
    const a = state.audio;
    els.trackName.textContent = a.fileName;
    els.trackFacts.textContent = H.formatDuration(a.duration) + ' · ' + (a.sampleRate / 1000).toFixed(1) + ' kHz · ' + (a.channels === 1 ? 'mono' : 'stereo');
  }

  els.dropzone.addEventListener('click', function () { els.fileInput.click(); });
  els.replaceBtn.addEventListener('click', function () { els.fileInput.click(); });
  els.fileInput.addEventListener('change', function () {
    const file = els.fileInput.files && els.fileInput.files[0];
    if (file) handleFile(file);
  });

  function isFileDrag(e) {
    return !!(e.dataTransfer && Array.from(e.dataTransfer.types || []).indexOf('Files') !== -1);
  }

  ['dragenter', 'dragover'].forEach(function (type) {
    els.uploadArea.addEventListener(type, function (e) {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      els.uploadArea.classList.add('dragover');
    });
  });
  els.uploadArea.addEventListener('dragleave', function (e) {
    if (!els.uploadArea.contains(e.relatedTarget)) els.uploadArea.classList.remove('dragover');
  });
  els.uploadArea.addEventListener('drop', function (e) {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    els.uploadArea.classList.remove('dragover');
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleFile(file);
  });
  window.addEventListener('dragover', function (e) { if (isFileDrag(e)) e.preventDefault(); });
  window.addEventListener('drop', function (e) { if (isFileDrag(e)) e.preventDefault(); });

  /* ---------- auto audio player ---------- */

  let rafId = 0;

  function setPlayIcon(playing) {
    els.playBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    els.playBtn.setAttribute('aria-label', playing ? 'Pause track' : 'Play track');
  }

  function resetPlayerUI() {
    els.progressFill.style.width = '0%';
    els.playerTime.textContent = '0:00 / ' + H.formatDuration(state.audio.duration);
    setPlayIcon(false);
  }

  function stopPlayback() {
    cancelAnimationFrame(rafId);
    els.audioEl.pause();
    resetPlayerUI();
  }

  function updateProgress() {
    const a = els.audioEl;
    const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : state.audio.duration;
    const pct = dur > 0 ? Math.min(100, (a.currentTime / dur) * 100) : 0;
    els.progressFill.style.width = pct + '%';
    els.playerTime.textContent = H.formatDuration(a.currentTime) + ' / ' + H.formatDuration(dur);
    if (!a.paused && !a.ended) rafId = requestAnimationFrame(updateProgress);
  }

  els.playBtn.addEventListener('click', async function () {
    if (!state.audio.url) return;
    if (els.audioEl.paused) {
      try {
        await els.audioEl.play();
      } catch (err) {
        showToast('Playback is not available for this file.');
      }
    } else {
      els.audioEl.pause();
    }
  });

  els.audioEl.addEventListener('play', function () {
    setPlayIcon(true);
    cancelAnimationFrame(rafId);
    rafId = requestAnimationFrame(updateProgress);
  });
  els.audioEl.addEventListener('pause', function () {
    setPlayIcon(false);
    cancelAnimationFrame(rafId);
    updateProgress();
  });
  els.audioEl.addEventListener('ended', function () {
    setPlayIcon(false);
    cancelAnimationFrame(rafId);
    els.progressFill.style.width = '100%';
  });

  /* ---------- custom slides: images ---------- */

  let customSeq = 0;
  let pendingAudioIndex = null;

  function showCustomError(message) {
    els.customError.textContent = message;
    els.customError.hidden = false;
  }

  function clearCustomError() {
    els.customError.hidden = true;
    els.customError.textContent = '';
  }

  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch];
    });
  }

  function looksLikeImage(file) {
    if (!file) return false;
    const type = String(file.type || '').toLowerCase();
    const name = String(file.name || '').toLowerCase();
    if (type === 'image/svg+xml' || /\.svg$/.test(name)) return false;
    if (type.indexOf('image/') === 0) return true;
    return /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(name);
  }

  function looksLikeWavMp3(file) {
    if (!file) return false;
    const name = String(file.name || '').toLowerCase();
    if (/\.(wav|mp3)$/.test(name)) return true;
    const type = String(file.type || '').toLowerCase();
    return ['audio/wav', 'audio/x-wav', 'audio/wave', 'audio/vnd.wave', 'audio/mpeg', 'audio/mp3', 'audio/mpeg3', 'audio/x-mpeg-3'].indexOf(type) !== -1;
  }

  function loadImageFile(file) {
    return new Promise(function (resolve, reject) {
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        resolve({ url: url, img: img, width: img.naturalWidth, height: img.naturalHeight });
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Image could not be read.'));
      };
      img.src = url;
    });
  }

  function renderCustomList() {
    if (!state.customSlides.length) {
      els.customList.innerHTML = '<div class="custom-empty">No slides yet. Add your images above. Then add a WAV or MP3 to each slide.</div>';
      return;
    }
    els.customList.innerHTML = state.customSlides.map(function (slide, i) {
      const a = slide.audio;
      const current = state.mode === 'custom' && i === state.slide ? ' is-current' : '';
      const name = escapeHtml(slide.fileName);
      const audioName = a ? escapeHtml(a.fileName) : 'Add a WAV or MP3';
      const audioMeta = a
        ? H.formatDuration(a.duration) + ' · ' + (a.channels === 1 ? 'mono' : 'stereo') + ' · ' + (a.source || 'AUDIO')
        : 'One sound for this slide';
      return '<article class="slide-card' + current + '" data-index="' + i + '" aria-label="Slide ' + (i + 1) + '">' +
        '<div class="slide-card-top">' +
          '<span class="slide-card-no">' + pad2(i + 1) + '</span>' +
          '<span class="slide-card-name" title="' + name + '">' + name + '</span>' +
          '<button class="icon-btn" type="button" data-action="up" aria-label="Move slide ' + (i + 1) + ' up"' + (i === 0 ? ' disabled' : '') + '>↑</button>' +
          '<button class="icon-btn" type="button" data-action="down" aria-label="Move slide ' + (i + 1) + ' down"' + (i === state.customSlides.length - 1 ? ' disabled' : '') + '>↓</button>' +
          '<button class="icon-btn remove" type="button" data-action="remove" aria-label="Remove slide ' + (i + 1) + '">×</button>' +
        '</div>' +
        '<div class="slide-card-main">' +
          '<button class="slide-thumb-btn" type="button" data-action="select" aria-label="Show slide ' + (i + 1) + ' in preview">' +
            '<img src="' + escapeHtml(slide.image.url) + '" alt="">' +
          '</button>' +
          '<div class="slide-audio-box' + (a ? ' has-audio' : '') + '">' +
            '<span class="audio-label">' + (a ? 'WAV / MP3' : 'NO SOUND YET') + '</span>' +
            '<strong class="slide-audio-name" title="' + audioName + '">' + audioName + '</strong>' +
            '<span class="slide-audio-meta">' + escapeHtml(audioMeta) + '</span>' +
            '<button class="mini-btn" type="button" data-action="audio">' + (a ? 'Replace sound' : 'Add WAV / MP3') + '</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');
  }

  function syncCustomCollection(selectIndex) {
    cancelAnimationFrame(customRaf);
    els.customAudioEl.pause();
    const count = state.customSlides.length;
    if (typeof selectIndex === 'number') state.slide = Math.max(0, Math.min(selectIndex, Math.max(0, count - 1)));
    else if (count === 0) state.slide = 0;
    else state.slide = Math.min(state.slide, count - 1);
    updateModeUI();
    renderCustomList();
    updatePostText();
    if (state.mode !== 'custom') return;
    buildFilmstrip();
    refreshThumbs();
    updateSourceUI();
    copyToPreview();
    updateSlideUI();
    loadCustomAudioForSlide(false);
  }

  async function addCustomImages(fileList) {
    clearCustomError();
    const files = Array.from(fileList || []);
    if (!files.length) return;
    if (state.customSlides.length >= MAX_CUSTOM_SLIDES) {
      showCustomError('You can add up to ' + MAX_CUSTOM_SLIDES + ' slides. Remove a slide first.');
      return;
    }

    const firstNewIndex = state.customSlides.length;
    let added = 0;
    let skipped = 0;
    let tooMany = 0;

    els.imageDropzone.disabled = true;
    els.imageDropTitle.textContent = 'Adding your images…';
    els.imageDropHint.textContent = 'Fitting each image to 4:5';

    for (let i = 0; i < files.length; i++) {
      const file = files[i];
      if (state.customSlides.length >= MAX_CUSTOM_SLIDES) { tooMany++; continue; }
      if (!looksLikeImage(file) || file.size > 25 * 1024 * 1024) { skipped++; continue; }
      try {
        const loaded = await loadImageFile(file);
        const canvas = makeCanvas();
        H.renderCustomSlide(canvas, loaded.img);
        state.customSlides.push({
          id: 'custom-' + (++customSeq),
          fileName: file.name || ('Image ' + (state.customSlides.length + 1)),
          image: loaded,
          audio: null,
          canvas: canvas
        });
        added++;
      } catch (err) {
        console.warn('Hushwave: could not read image', err);
        skipped++;
      }
    }

    els.imageDropzone.disabled = false;
    els.imageDropTitle.textContent = IMAGE_DROP_TITLE;
    els.imageDropHint.textContent = IMAGE_DROP_HINT;

    if (added > 0) {
      syncCustomCollection(firstNewIndex);
      showToast(added + (added === 1 ? ' slide added.' : ' slides added.') + ' Add a WAV or MP3 to each.');
    } else {
      updateModeUI();
      renderCustomList();
    }

    if (skipped > 0 || tooMany > 0) {
      const parts = [];
      if (skipped > 0) {
        parts.push(skipped + (skipped === 1 ? ' file was skipped. Use JPG, PNG, WebP, GIF or AVIF under 25 MB.' : ' files were skipped. Use JPG, PNG, WebP, GIF or AVIF under 25 MB.'));
      }
      if (tooMany > 0) {
        parts.push('Only ' + MAX_CUSTOM_SLIDES + ' slides fit, so ' + tooMany + (tooMany === 1 ? ' extra image was' : ' extra images were') + ' not added.');
      }
      showCustomError(parts.join(' '));
    }
  }

  function removeCustomSlide(index) {
    const slide = state.customSlides[index];
    if (!slide) return;
    const currentId = state.customSlides[state.slide] ? state.customSlides[state.slide].id : null;
    cancelAnimationFrame(customRaf);
    els.customAudioEl.pause();
    els.customAudioEl.removeAttribute('src');
    delete els.customAudioEl.dataset.slideId;
    try { els.customAudioEl.load(); } catch (_) { /* ignore */ }
    state.customSlides.splice(index, 1);
    delete altDrafts['custom:' + slide.id];
    URL.revokeObjectURL(slide.image.url);
    if (slide.audio && slide.audio.url) URL.revokeObjectURL(slide.audio.url);
    let nextIndex = state.customSlides.findIndex(function (s) { return s.id === currentId; });
    if (nextIndex < 0) nextIndex = Math.min(index, Math.max(0, state.customSlides.length - 1));
    clearCustomError();
    syncCustomCollection(nextIndex);
    showToast('Slide removed.');
  }

  function moveCustomSlide(index, direction) {
    const j = index + direction;
    if (j < 0 || j >= state.customSlides.length) return;
    const selected = state.customSlides[state.slide];
    const tmp = state.customSlides[index];
    state.customSlides[index] = state.customSlides[j];
    state.customSlides[j] = tmp;
    const nextIndex = state.customSlides.indexOf(selected);
    clearCustomError();
    syncCustomCollection(nextIndex >= 0 ? nextIndex : Math.min(index, state.customSlides.length - 1));
  }

  els.imageDropzone.addEventListener('click', function () { els.imageInput.click(); });
  els.imageInput.addEventListener('change', function () {
    const files = Array.from(els.imageInput.files || []);
    els.imageInput.value = '';
    if (files.length) addCustomImages(files);
  });

  ['dragenter', 'dragover'].forEach(function (type) {
    els.imageDropzone.addEventListener(type, function (e) {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      els.imageDropzone.classList.add('dragover');
    });
  });
  els.imageDropzone.addEventListener('dragleave', function (e) {
    if (!els.imageDropzone.contains(e.relatedTarget)) els.imageDropzone.classList.remove('dragover');
  });
  els.imageDropzone.addEventListener('drop', function (e) {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    els.imageDropzone.classList.remove('dragover');
    addCustomImages(e.dataTransfer.files);
  });

  els.customList.addEventListener('click', function (e) {
    const btn = e.target.closest('button[data-action]');
    if (!btn) return;
    const card = btn.closest('.slide-card');
    if (!card) return;
    const index = Number(card.dataset.index);
    const action = btn.dataset.action;
    if (action === 'audio') {
      pendingAudioIndex = index;
      els.slideAudioInput.click();
    } else if (action === 'select') {
      if (state.mode !== 'custom') setMode('custom');
      goSlide(index);
    } else if (action === 'remove') {
      removeCustomSlide(index);
    } else if (action === 'up') {
      moveCustomSlide(index, -1);
    } else if (action === 'down') {
      moveCustomSlide(index, 1);
    }
  });

  /* ---------- custom slides: per-slide WAV / MP3 ---------- */

  async function attachSlideAudio(index, file) {
    if (!file) return;
    clearCustomError();
    if (!looksLikeWavMp3(file)) {
      showCustomError('Please choose a WAV or MP3 file for the slide sound.');
      els.slideAudioInput.value = '';
      pendingAudioIndex = null;
      return;
    }
    if (file.size > 200 * 1024 * 1024) {
      showCustomError('That audio file is larger than 200 MB. Try a shorter WAV or MP3.');
      els.slideAudioInput.value = '';
      pendingAudioIndex = null;
      return;
    }
    try {
      const info = await analyseFile(file);
      const slide = state.customSlides[index];
      if (!slide) return;
      const oldAudio = slide.audio;
      const wasSelected = state.mode === 'custom' && state.slide === index;
      if (wasSelected) {
        cancelAnimationFrame(customRaf);
        els.customAudioEl.pause();
        delete els.customAudioEl.dataset.slideId;
      }
      if (oldAudio && oldAudio.url) URL.revokeObjectURL(oldAudio.url);
      const url = URL.createObjectURL(file);
      slide.audio = {
        fileName: file.name,
        file: file,
        url: url,
        duration: info.duration,
        sampleRate: info.sampleRate,
        channels: info.channels,
        source: fileKind(file),
        peaks: info.peaks
      };
      renderCustomList();
      if (state.mode === 'custom' && wasSelected) loadCustomAudioForSlide(false);
      showToast('Sound added to slide ' + (index + 1) + '.');
    } catch (err) {
      console.warn('Hushwave: could not decode slide audio', err);
      showCustomError('We could not read that audio file. Try a WAV or MP3 file.');
    } finally {
      els.slideAudioInput.value = '';
      pendingAudioIndex = null;
    }
  }

  els.slideAudioInput.addEventListener('change', function () {
    const file = els.slideAudioInput.files && els.slideAudioInput.files[0];
    const index = pendingAudioIndex;
    if (file && index != null) {
      attachSlideAudio(index, file);
    } else {
      els.slideAudioInput.value = '';
      pendingAudioIndex = null;
    }
  });

  /* ---------- custom slide sound player ---------- */

  let customRaf = 0;

  function currentCustomSlide() {
    return state.mode === 'custom' ? state.customSlides[state.slide] : null;
  }

  function setCustomPlayIcon(playing) {
    els.customPlayBtn.innerHTML = playing ? PAUSE_ICON : PLAY_ICON;
    els.customPlayBtn.setAttribute('aria-label', playing ? 'Pause slide sound' : 'Play slide sound');
  }

  function updateCustomPlayerUI() {
    const slide = currentCustomSlide();
    const audio = slide && slide.audio;
    els.customPlayBtn.disabled = !audio;
    els.customAudioName.textContent = slide
      ? (audio ? audio.fileName : 'No sound on this slide')
      : 'Add a slide to hear its sound';
    const dur = audio ? audio.duration : 0;
    const cur = audio && els.customAudioEl.dataset.slideId === slide.id ? els.customAudioEl.currentTime : 0;
    els.customTime.textContent = H.formatDuration(cur) + ' / ' + H.formatDuration(dur);
    els.customProgressFill.style.width = audio && dur > 0 ? Math.min(100, (cur / dur) * 100) + '%' : '0%';
    setCustomPlayIcon(!!audio && !els.customAudioEl.paused && !els.customAudioEl.ended);
  }

  function loadCustomAudioForSlide(shouldPlay) {
    cancelAnimationFrame(customRaf);
    els.customAudioEl.pause();
    const slide = currentCustomSlide();
    const audio = slide && slide.audio;
    if (!slide || !audio) {
      els.customAudioEl.removeAttribute('src');
      delete els.customAudioEl.dataset.slideId;
      try { els.customAudioEl.load(); } catch (_) { /* ignore */ }
      updateCustomPlayerUI();
      return;
    }
    if (els.customAudioEl.dataset.slideId !== slide.id) {
      els.customAudioEl.src = audio.url;
      els.customAudioEl.dataset.slideId = slide.id;
      els.customAudioEl.load();
    }
    updateCustomPlayerUI();
    if (shouldPlay) {
      els.customAudioEl.play().catch(function () {});
    }
  }

  function updateCustomProgress() {
    const slide = currentCustomSlide();
    const audio = slide && slide.audio;
    if (!audio) {
      cancelAnimationFrame(customRaf);
      updateCustomPlayerUI();
      return;
    }
    const a = els.customAudioEl;
    const dur = isFinite(a.duration) && a.duration > 0 ? a.duration : audio.duration;
    const pct = dur > 0 ? Math.min(100, (a.currentTime / dur) * 100) : 0;
    els.customProgressFill.style.width = pct + '%';
    els.customTime.textContent = H.formatDuration(a.currentTime) + ' / ' + H.formatDuration(dur);
    if (!a.paused && !a.ended) customRaf = requestAnimationFrame(updateCustomProgress);
  }

  els.customPlayBtn.addEventListener('click', async function () {
    const slide = currentCustomSlide();
    const audio = slide && slide.audio;
    if (!audio) return;
    if (els.customAudioEl.paused) {
      try {
        await els.customAudioEl.play();
      } catch (err) {
        showToast('Playback is not available for this file.');
      }
    } else {
      els.customAudioEl.pause();
    }
  });

  els.customAudioEl.addEventListener('play', function () {
    setCustomPlayIcon(true);
    cancelAnimationFrame(customRaf);
    customRaf = requestAnimationFrame(updateCustomProgress);
  });
  els.customAudioEl.addEventListener('pause', function () {
    setCustomPlayIcon(false);
    cancelAnimationFrame(customRaf);
    updateCustomProgress();
  });
  els.customAudioEl.addEventListener('ended', function () {
    setCustomPlayIcon(false);
    cancelAnimationFrame(customRaf);
    els.customProgressFill.style.width = '100%';
  });

  /* ---------- navigation ---------- */

  els.prevBtn.addEventListener('click', function () { goSlide(state.slide - 1); });
  els.nextBtn.addEventListener('click', function () { goSlide(state.slide + 1); });

  document.addEventListener('keydown', function (e) {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    if (e.altKey || e.ctrlKey || e.metaKey) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    goSlide(state.slide + (e.key === 'ArrowRight' ? 1 : -1));
  });

  /* ---------- cover art + background colour ---------- */

  function showArtError(message) {
    els.artError.textContent = message;
    els.artError.hidden = false;
  }

  function clearArtError() {
    els.artError.hidden = true;
    els.artError.textContent = '';
  }

  function syncArtBgUI() {
    els.artBgInput.value = state.artBg.toLowerCase();
    els.artBgHex.textContent = state.artBg.toUpperCase();
  }

  function syncArtUI() {
    const art = state.coverArt;
    els.artCard.hidden = !art;
    els.artDropzone.hidden = !!art;
    if (art) {
      els.artThumb.src = art.url;
      els.artThumb.alt = '';
      els.artName.textContent = art.fileName;
      els.artName.title = art.fileName;
    } else {
      els.artThumb.removeAttribute('src');
      els.artName.textContent = '—';
      els.artName.removeAttribute('title');
    }
    syncArtBgUI();
  }

  function setArtBg(color, touched) {
    const hex = H.normaliseHex(color) || state.artBg;
    state.artBg = hex;
    state.artBgTouched = !!touched;
    syncArtBgUI();
  }

  async function handleArtFile(file) {
    clearArtError();
    if (!file) return;
    if (!looksLikeImage(file)) {
      showArtError('Use a JPG, PNG, WebP, GIF or AVIF image for the cover art.');
      els.artInput.value = '';
      return;
    }
    if (file.size > 25 * 1024 * 1024) {
      showArtError('That art file is larger than 25 MB. Try a smaller image.');
      els.artInput.value = '';
      return;
    }
    els.artDropzone.disabled = true;
    els.artDropTitle.textContent = 'Reading artwork…';
    els.artHint.textContent = 'Fitting it to the cover and last slide';
    try {
      const loaded = await loadImageFile(file);
      if (state.coverArt && state.coverArt.url) URL.revokeObjectURL(state.coverArt.url);
      state.coverArt = {
        fileName: file.name || 'cover-art',
        img: loaded.img,
        url: loaded.url
      };
      syncArtUI();
      renderNow();
      showToast('Cover art added to slides 1 and 5.');
    } catch (err) {
      console.warn('Hushwave: could not read cover art', err);
      showArtError('We could not read that image. Try another file.');
    } finally {
      els.artInput.value = '';
      els.artDropzone.disabled = false;
      els.artDropTitle.textContent = ART_DROP_TITLE;
      els.artHint.textContent = ART_DROP_HINT;
    }
  }

  function removeCoverArt() {
    if (!state.coverArt) return;
    URL.revokeObjectURL(state.coverArt.url);
    state.coverArt = null;
    clearArtError();
    syncArtUI();
    renderNow();
    showToast('Cover art removed.');
  }

  els.artDropzone.addEventListener('click', function () { els.artInput.click(); });
  els.artReplaceBtn.addEventListener('click', function () { els.artInput.click(); });
  els.artRemoveBtn.addEventListener('click', removeCoverArt);
  els.artInput.addEventListener('change', function () {
    const file = els.artInput.files && els.artInput.files[0];
    if (file) handleArtFile(file);
    else els.artInput.value = '';
  });
  ['dragenter', 'dragover'].forEach(function (type) {
    els.artDropzone.addEventListener(type, function (e) {
      if (!isFileDrag(e)) return;
      e.preventDefault();
      e.stopPropagation();
      els.artDropzone.classList.add('dragover');
    });
  });
  els.artDropzone.addEventListener('dragleave', function (e) {
    if (!els.artDropzone.contains(e.relatedTarget)) els.artDropzone.classList.remove('dragover');
  });
  els.artDropzone.addEventListener('drop', function (e) {
    if (!isFileDrag(e)) return;
    e.preventDefault();
    e.stopPropagation();
    els.artDropzone.classList.remove('dragover');
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (file) handleArtFile(file);
  });
  els.artBgInput.addEventListener('input', function () {
    setArtBg(els.artBgInput.value, true);
    if (state.mode === 'auto') scheduleRender();
  });
  els.artBgReset.addEventListener('click', function () {
    let palette = H.PALETTES[0];
    for (let i = 0; i < H.PALETTES.length; i++) {
      if (H.PALETTES[i].id === state.paletteId) { palette = H.PALETTES[i]; break; }
    }
    setArtBg(palette.bg, false);
    if (state.mode === 'auto') renderNow();
  });

  /* ---------- post text helper ---------- */

  let postAltTexts = [];
  let altListKey = '';
  let captionEdited = false;
  const altDrafts = {};

  function altSlotKey(index) {
    if (state.mode === 'custom') {
      const slide = state.customSlides[index];
      return slide ? 'custom:' + slide.id : 'custom:missing-' + index;
    }
    const info = H.SLIDES[index];
    return info ? 'auto:' + info.id : 'auto:missing-' + index;
  }

  function hasAltDraft(key) {
    return Object.prototype.hasOwnProperty.call(altDrafts, key);
  }

  function syncResetUI() {
    if (els.resetPostTextBtn) {
      els.resetPostTextBtn.hidden = !(captionEdited || Object.keys(altDrafts).length > 0);
    }
  }

  function postWords(key, fallback) {
    const raw = String(state[key] == null ? '' : state[key]).trim();
    return raw || fallback;
  }

  function quoteText(value) {
    return '\u201C' + value + '\u201D';
  }

  function paletteLookText() {
    if (state.coverArt && state.artBgTouched) return 'a custom background colour';
    return PALETTE_LOOKS[state.paletteId] || 'a dark background with bright accents';
  }

  function buildCaption() {
    const artist = postWords('artist', 'Your Name');
    const title = postWords('title', 'Untitled Track');
    const line = postWords('line', 'Made for headphones and empty rooms.');
    const release = postWords('release', 'Out Now');
    const handle = postWords('handle', '');
    return [
      title + ' \u2014 ' + artist,
      line,
      release + (handle ? ' \u00B7 ' + handle : '')
    ].join('\n');
  }

  function buildSlideAlts() {
    if (state.mode === 'custom') {
      return state.customSlides.map(function (slide, i) {
        return 'Slide ' + (i + 1) + ': uploaded image, file name ' + quoteText(slide.fileName) + '.';
      });
    }

    const artist = postWords('artist', 'Your Name');
    const title = postWords('title', 'Untitled Track');
    const line = postWords('line', 'Made for headphones and empty rooms.');
    const release = postWords('release', 'Out Now');
    const handle = postWords('handle', '');
    const handlePart = handle ? ', the handle ' + handle : '';
    const look = paletteLookText();
    const a = state.audio || {};
    const duration = H.formatDuration(a.duration);
    const sampleRate = (Number(a.sampleRate) / 1000).toFixed(1) + ' kHz';
    const channels = Number(a.channels) === 1 ? 'mono' : 'stereo';
    const source = String(a.source || 'AUDIO').toUpperCase();
    const hasArt = !!state.coverArt;

    return [
      hasArt
        ? 'Slide 1, cover: square cover art image in the centre on ' + look + ', the title ' + quoteText(title) + ' in large type, the artist name ' + quoteText(artist) + handlePart + ', and a swipe cue.'
        : 'Slide 1, cover: a sunburst disc with waveform rays on ' + look + ', the title ' + quoteText(title) + ' in large type, the artist name ' + quoteText(artist) + handlePart + ', and a swipe cue.',
      'Slide 2, waveform: a stylised waveform on a bright accent-coloured background, with \u201CNow playing\u201D, the duration ' + duration + ', the title ' + quoteText(title) + ', the artist name ' + quoteText(artist) + handlePart + ', and a swipe cue.',
      'Slide 3, quiet line: the quote ' + quoteText(line) + ' in large italic serif type, with a small waveform, the track title ' + quoteText(title) + ', the artist name ' + quoteText(artist) + handlePart + ', and a swipe cue.',
      'Slide 4, track notes: a waveform and track facts for ' + quoteText(title) + ' by ' + quoteText(artist) + ': duration ' + duration + ', sample rate ' + sampleRate + ', ' + channels + ', source ' + source + handlePart + '.',
      hasArt
        ? 'Slide 5, out now: square cover art image at the top on ' + look + ', the artist name ' + quoteText(artist) + ', ' + quoteText(release) + ' in large type, a \u201CStreaming everywhere / link in bio\u201D label' + handlePart + ', and a save and share cue.'
        : 'Slide 5, out now: ' + quoteText(release) + ' in large type on a bright accent-coloured background with ring outlines, the artist name ' + quoteText(artist) + ', a \u201CStreaming everywhere / link in bio\u201D label' + handlePart + ', and a save and share cue.'
    ];
  }

  function updatePostText(forceRebuild) {
    if (!els.captionText || !els.altList) return;
    if (!captionEdited) els.captionText.value = buildCaption();
    if (els.postCustomHint) els.postCustomHint.hidden = state.mode !== 'custom';
    const alts = buildSlideAlts();
    const meta = activeMeta();
    const entries = alts.map(function (text, i) {
      const key = altSlotKey(i);
      const name = meta[i] ? meta[i].name : 'Slide ' + (i + 1);
      return { key: key, name: name, value: hasAltDraft(key) ? altDrafts[key] : text, index: i };
    });
    postAltTexts = entries.map(function (entry) { return entry.value; });
    const listKey = state.mode + '|' + entries.map(function (entry) { return entry.key; }).join(',');
    if (!entries.length) {
      altListKey = listKey;
      els.altList.innerHTML = '<li class="alt-empty">Add images to get alt text for each slide.</li>';
      syncResetUI();
      return;
    }
    if (forceRebuild || listKey !== altListKey) {
      altListKey = listKey;
      els.altList.innerHTML = entries.map(function (entry) {
        const i = entry.index;
        const name = entry.name;
        return '<li class="alt-item" data-alt-key="' + escapeHtml(entry.key) + '">' +
          '<div class="alt-head">' +
            '<span class="alt-name"><b>' + pad2(i + 1) + '</b> ' + escapeHtml(name) + '</span>' +
            '<span class="alt-actions">' +
              '<button class="copy-btn" type="button" data-download-index="' + i + '" aria-label="Download slide ' + (i + 1) + ': ' + escapeHtml(name) + ' as PNG" title="Download slide ' + (i + 1) + ' as PNG">Download PNG</button>' +
              '<button class="copy-btn" type="button" data-alt-index="' + i + '" aria-label="Copy alt text for slide ' + (i + 1) + ': ' + escapeHtml(name) + '">Copy alt text</button>' +
            '</span>' +
          '</div>' +
          '<textarea class="alt-body alt-input" rows="2" data-alt-index="' + i + '" aria-label="Alt text for slide ' + (i + 1) + ': ' + escapeHtml(name) + '">' + escapeHtml(entry.value) + '</textarea>' +
        '</li>';
      }).join('');
    } else {
      const items = els.altList.querySelectorAll('.alt-item');
      for (let i = 0; i < entries.length && i < items.length; i++) {
        const entry = entries[i];
        if (hasAltDraft(entry.key)) continue;
        const area = items[i].querySelector('textarea.alt-input');
        if (area && area.value !== entry.value) area.value = entry.value;
      }
    }
    syncResetUI();
  }

  function fallbackCopyText(text) {
    const area = document.createElement('textarea');
    area.value = text;
    area.setAttribute('readonly', '');
    area.style.position = 'fixed';
    area.style.top = '-1000px';
    area.style.opacity = '0';
    document.body.appendChild(area);
    area.select();
    let ok = false;
    try { ok = document.execCommand('copy'); } catch (_) { ok = false; }
    area.remove();
    if (!ok) throw new Error('Copy failed');
  }

  async function copyPostText(text, message) {
    if (!String(text == null ? '' : text).trim()) {
      showToast('Nothing to copy. Add some text first.');
      return;
    }
    try {
      if (navigator.clipboard && navigator.clipboard.writeText && window.isSecureContext) {
        await navigator.clipboard.writeText(text);
      } else {
        fallbackCopyText(text);
      }
      showToast(message);
    } catch (_) {
      try {
        fallbackCopyText(text);
        showToast(message);
      } catch (__) {
        showToast('Could not copy. Select the text and copy it.');
      }
    }
  }

  if (els.copyCaptionBtn) {
    els.copyCaptionBtn.addEventListener('click', function () {
      copyPostText(els.captionText ? els.captionText.value : '', 'Caption copied.');
    });
  }
  if (els.captionText) {
    els.captionText.addEventListener('input', function () {
      captionEdited = true;
      syncResetUI();
    });
  }
  if (els.resetPostTextBtn) {
    els.resetPostTextBtn.addEventListener('click', function () {
      captionEdited = false;
      Object.keys(altDrafts).forEach(function (key) { delete altDrafts[key]; });
      updatePostText(true);
      showToast('Post text reset.');
    });
  }
  if (els.altList) {
    els.altList.addEventListener('input', function (e) {
      const area = e.target.closest('textarea.alt-input');
      if (!area) return;
      const index = Number(area.dataset.altIndex);
      altDrafts[altSlotKey(index)] = area.value;
      postAltTexts[index] = area.value;
      syncResetUI();
    });
    els.altList.addEventListener('click', function (e) {
      const copyBtn = e.target.closest('button[data-alt-index]');
      if (copyBtn) {
        const index = Number(copyBtn.dataset.altIndex);
        const area = copyBtn.closest('.alt-item').querySelector('textarea.alt-input');
        const text = area ? area.value : postAltTexts[index];
        copyPostText(text, 'Alt text for slide ' + (index + 1) + ' copied.');
        return;
      }
      const dlBtn = e.target.closest('button[data-download-index]');
      if (!dlBtn || dlBtn.disabled) return;
      const index = Number(dlBtn.dataset.downloadIndex);
      dlBtn.disabled = true;
      (async function () {
        try {
          await downloadSlideAt(index);
        } catch (err) {
          console.error(err);
          showToast('Could not save this slide. Try again.');
        } finally {
          dlBtn.disabled = false;
        }
      })();
    });
  }

  /* ---------- downloads ---------- */

  let downloadingAll = false;

  function slug(text, fallback) {
    const s = String(text || '').toLowerCase().normalize('NFKD').replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 36);
    return s || fallback;
  }

  function stripExt(name) {
    return String(name || '').replace(/\.[^.]+$/, '');
  }

  function downloadBlob(blob, filename) {
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.rel = 'noopener';
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
  }

  function canvasToBlob(canvas) {
    return new Promise(function (resolve, reject) {
      canvas.toBlob(function (blob) {
        if (blob) resolve(blob);
        else reject(new Error('PNG encoding failed.'));
      }, 'image/png');
    });
  }

  function slideFilename(index, fmt) {
    const info = H.SLIDES[index] || H.SLIDES[0];
    const f = fmt || currentFormat();
    return 'hushwave-' + slug(state.title, 'track') + '-' + f.slug + '-' + pad2(index + 1) + '-' + slug(info.file, 'slide') + '.png';
  }

  function customSlideFilename(index, slide, fmt) {
    const f = fmt || currentFormat();
    return 'hushwave-slide-' + f.slug + '-' + pad2(index + 1) + '-' + slug(stripExt(slide.fileName), 'image') + '.png';
  }

  function customAudioFilename(index, slide, fmt) {
    const f = fmt || currentFormat();
    const a = slide.audio;
    const m = String(a.fileName || '').match(/\.[a-z0-9]+$/i);
    let ext = m ? m[0].toLowerCase() : '';
    if (ext !== '.wav' && ext !== '.mp3') ext = a.source === 'WAV' ? '.wav' : '.mp3';
    return 'hushwave-slide-' + f.slug + '-' + pad2(index + 1) + '-' + slug(stripExt(a.fileName), 'sound') + ext;
  }

  function zipFilename(mode, fmt) {
    const f = fmt || currentFormat();
    if (mode === 'auto') return 'hushwave-' + slug(state.title, 'track') + '-' + f.slug + '.zip';
    return 'hushwave-your-slides-' + f.slug + '.zip';
  }

  async function downloadSlideAt(index) {
    const count = activeCount();
    if (index < 0 || index >= count) return;
    const mode = state.mode;
    const fmt = currentFormat();
    let canvas;
    let filename;
    if (mode === 'auto') {
      ensureAutoFresh();
      canvas = autoCanvases[index];
      filename = slideFilename(index, fmt);
    } else {
      const slide = state.customSlides[index];
      if (!slide) return;
      canvas = slide.canvas;
      filename = customSlideFilename(index, slide, fmt);
    }
    const blob = await canvasToBlob(canvas);
    downloadBlob(blob, filename);
    showToast('Slide ' + (index + 1) + ' saved as PNG.');
  }

  els.downloadOneBtn.addEventListener('click', async function () {
    const count = activeCount();
    if (count === 0 || reelBusy) return;
    const btn = els.downloadOneBtn;
    btn.disabled = true;
    try {
      await downloadSlideAt(state.slide);
    } catch (err) {
      console.error(err);
      showToast('Could not save this slide. Try again.');
    } finally {
      btn.disabled = activeCount() === 0;
    }
  });

  els.downloadAllBtn.addEventListener('click', async function () {
    if (downloadingAll || reelBusy || activeCount() === 0) return;
    const Zip = window.HushwaveZip;
    if (!Zip) {
      showToast('ZIP support is not available in this browser.');
      return;
    }
    downloadingAll = true;
    if (state.mode === 'auto') ensureAutoFresh();
    const mode = state.mode;
    const fmt = currentFormat();
    const customCopy = mode === 'custom' ? state.customSlides.slice() : null;
    const btn = els.downloadAllBtn;
    btn.disabled = true;
    if (els.reelBtn) els.reelBtn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    els.formatBtns.forEach(function (b) { b.disabled = true; });
    try {
      const entries = [];
      let soundCount = 0;
      if (mode === 'auto') {
        for (let i = 0; i < H.SLIDES.length; i++) {
          const blob = await canvasToBlob(autoCanvases[i]);
          entries.push({ name: slideFilename(i, fmt), data: new Uint8Array(await blob.arrayBuffer()) });
        }
      } else {
        for (let i = 0; i < customCopy.length; i++) {
          const slide = customCopy[i];
          const blob = await canvasToBlob(slide.canvas);
          entries.push({ name: customSlideFilename(i, slide, fmt), data: new Uint8Array(await blob.arrayBuffer()) });
          if (slide.audio && slide.audio.file) {
            entries.push({ name: customAudioFilename(i, slide, fmt), data: new Uint8Array(await slide.audio.file.arrayBuffer()) });
            soundCount++;
          }
        }
      }
      const zip = Zip.buildZip(entries);
      downloadBlob(zip, zipFilename(mode, fmt));
      if (mode === 'auto') {
        showToast('ZIP saved: ' + H.SLIDES.length + ' slides (' + fmt.short + ').');
      } else {
        showToast('ZIP saved: ' + customCopy.length + ' slides' + (soundCount ? ' and ' + soundCount + (soundCount === 1 ? ' sound' : ' sounds') : '') + '.');
      }
    } catch (err) {
      console.error('Hushwave: could not build ZIP', err);
      showToast('Could not save the ZIP file. Try again.');
    } finally {
      downloadingAll = false;
      btn.removeAttribute('aria-busy');
      els.formatBtns.forEach(function (b) { b.disabled = false; });
      updateSlideUI();
    }
  });

  /* ---------- share to Instagram ---------- */

  function buildShareCaption() {
    if (state.mode === 'custom') return '';
    const line = String(state.line || '').trim();
    const handle = String(state.handle || '').trim();
    return [line, handle].filter(Boolean).join(' ');
  }

  function makeShareTestFile() {
    try { return new File(['x'], 'slide.png', { type: 'image/png' }); } catch (_) { return null; }
  }

  function nativeFileShareSupported() {
    if (!navigator.share || !navigator.canShare) return false;
    const test = makeShareTestFile();
    if (!test) return false;
    try { return !!navigator.canShare({ files: [test] }); } catch (_) { return false; }
  }

  async function shareCurrentSlide() {
    const count = activeCount();
    if (count === 0) return;
    const index = state.slide;
    const mode = state.mode;
    const fmt = currentFormat();
    const supported = nativeFileShareSupported();
    let fallbackWin = null;

    if (!supported) {
      try { fallbackWin = window.open('about:blank', '_blank'); } catch (_) { fallbackWin = null; }
    }

    try {
      let canvas;
      let filename;
      let title;
      if (mode === 'auto') {
        ensureAutoFresh();
        canvas = autoCanvases[index];
        filename = slideFilename(index, fmt);
        title = String(state.title || '').trim() || 'HUSHWAVE slide';
      } else {
        const slide = state.customSlides[index];
        if (!slide) {
          if (fallbackWin) { try { fallbackWin.close(); } catch (_) { /* ignore */ } }
          return;
        }
        canvas = slide.canvas;
        filename = customSlideFilename(index, slide, fmt);
        title = titleFromFile(slide.fileName) || 'HUSHWAVE slide';
      }

      const blob = await canvasToBlob(canvas);
      const file = new File([blob], filename, { type: 'image/png' });
      const caption = buildShareCaption();
      const shareData = { files: [file], title: title };
      if (caption) shareData.text = caption;

      if (supported) {
        try {
          await navigator.share(shareData);
          showToast('Slide ' + (index + 1) + ' shared.');
          return;
        } catch (err) {
          if (err && err.name === 'AbortError') {
            showToast('Sharing cancelled.');
            return;
          }
          console.warn('Hushwave: share sheet failed, using fallback', err);
        }
      }

      downloadBlob(blob, filename);
      let opened = false;
      if (fallbackWin && !fallbackWin.closed) {
        try {
          fallbackWin.opener = null;
          fallbackWin.location.href = 'https://www.instagram.com/';
          opened = true;
        } catch (_) { /* ignore */ }
      }
      if (!opened) {
        try {
          const a = document.createElement('a');
          a.href = 'https://www.instagram.com/';
          a.target = '_blank';
          a.rel = 'noopener';
          document.body.appendChild(a);
          a.click();
          a.remove();
          opened = true;
        } catch (_) { /* ignore */ }
      }
      showToast(opened ? 'Slide saved. Instagram opened in a new tab.' : 'Slide saved. Open Instagram to post it.');
    } catch (err) {
      if (fallbackWin) { try { fallbackWin.close(); } catch (_) { /* ignore */ } }
      throw err;
    }
  }

  els.shareBtn.addEventListener('click', async function () {
    if (activeCount() === 0 || reelBusy) return;
    const btn = els.shareBtn;
    btn.disabled = true;
    btn.setAttribute('aria-busy', 'true');
    try {
      await shareCurrentSlide();
    } catch (err) {
      console.error(err);
      showToast('Could not prepare the slide. Try again.');
    } finally {
      btn.removeAttribute('aria-busy');
      btn.disabled = activeCount() === 0;
    }
  });

  /* ---------- reel export ---------- */

  let reelBusy = false;

  function reelMimeType() {
    if (typeof MediaRecorder === 'undefined') return null;
    const mp4 = [
      'video/mp4;codecs=avc1.42E01E,mp4a.40.2',
      'video/mp4;codecs=avc1.4D401F,mp4a.40.2',
      'video/mp4;codecs=avc1.640028,mp4a.40.2',
      'video/mp4;codecs=avc1.42E01E',
      'video/mp4'
    ];
    for (let i = 0; i < mp4.length; i++) {
      try {
        if (MediaRecorder.isTypeSupported(mp4[i])) return { type: mp4[i], ext: 'mp4' };
      } catch (_) { /* ignore */ }
    }
    const webm = ['video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm'];
    for (let i = 0; i < webm.length; i++) {
      try {
        if (MediaRecorder.isTypeSupported(webm[i])) return { type: webm[i], ext: 'webm' };
      } catch (_) { /* ignore */ }
    }
    return null;
  }

  function reelUserError(message) {
    const err = new Error(message);
    err.userFacing = true;
    return err;
  }

  async function decodeReelAudio(ctx, url) {
    const res = await fetch(url);
    if (!res.ok) throw new Error('Could not read the audio for the Reel.');
    const data = await res.arrayBuffer();
    return await ctx.decodeAudioData(data);
  }

  async function buildReelPlan() {
    const fmt = H.getFormat('9x16');
    const slides = [];
    const audioParts = [];
    let slideSeconds;
    let totalSeconds;

    if (state.mode === 'auto') {
      if (!state.audio || state.audio.isDemo || !state.audio.url) {
        throw reelUserError('Upload your track first to make a Reel with sound.');
      }
      if (H.ensureFonts) { try { await H.ensureFonts(); } catch (_) { /* ignore */ } }
      for (let i = 0; i < H.SLIDES.length; i++) {
        const c = document.createElement('canvas');
        c.width = fmt.w;
        c.height = fmt.h;
        slides.push(c);
      }
      H.renderSlides({
        artist: state.artist,
        title: state.title,
        line: state.line,
        release: state.release,
        handle: state.handle,
        paletteId: state.paletteId,
        variation: state.variation,
        coverArt: state.coverArt ? { img: state.coverArt.img } : null,
        artBg: state.artBg,
        audio: state.audio
      }, slides, '9x16');
      const trackDuration = Number(state.audio.duration) || 0;
      totalSeconds = Math.min(15, Math.max(5, trackDuration || 15));
      slideSeconds = totalSeconds / slides.length;
      audioParts.push({ at: 0, url: state.audio.url, length: totalSeconds });
    } else {
      if (!state.customSlides.length) throw reelUserError('Add images first to make a Reel.');
      const hasAudio = state.customSlides.some(function (slide) {
        return !!(slide.audio && slide.audio.url);
      });
      if (!hasAudio) throw reelUserError('Add a WAV or MP3 to a slide first to add sound to the Reel.');
      slideSeconds = 3;
      totalSeconds = slideSeconds * state.customSlides.length;
      state.customSlides.forEach(function (slide, i) {
        const c = document.createElement('canvas');
        c.width = fmt.w;
        c.height = fmt.h;
        H.renderCustomSlide(c, slide.image.img);
        slides.push(c);
        if (slide.audio && slide.audio.url) {
          audioParts.push({ at: i * slideSeconds, url: slide.audio.url, length: slideSeconds });
        }
      });
    }

    return { slides: slides, slideSeconds: slideSeconds, totalSeconds: totalSeconds, audioParts: audioParts };
  }

  function startReelTicker(onTick, intervalMs) {
    let stopped = false;
    let timer = null;
    let worker = null;
    let workerUrl = '';
    function startTimer() {
      timer = setInterval(function () { if (!stopped) onTick(); }, intervalMs);
    }
    function stopAll() {
      if (stopped) return;
      stopped = true;
      if (timer) clearInterval(timer);
      if (worker) {
        try { worker.postMessage({ stop: true }); worker.terminate(); } catch (_) { /* ignore */ }
        worker = null;
      }
      if (workerUrl) {
        try { URL.revokeObjectURL(workerUrl); } catch (_) { /* ignore */ }
        workerUrl = '';
      }
    }
    if (typeof Worker !== 'undefined' && typeof Blob !== 'undefined' && typeof URL !== 'undefined' && URL.createObjectURL) {
      try {
        const src = 'var t=null;onmessage=function(e){if(e.data&&e.data.start){if(t)clearInterval(t);t=setInterval(function(){postMessage(1);},e.data.start);}else if(t){clearInterval(t);t=null;}};';
        workerUrl = URL.createObjectURL(new Blob([src], { type: 'text/javascript' }));
        worker = new Worker(workerUrl);
        worker.onmessage = function () { if (!stopped) onTick(); };
        worker.onerror = function () {
          if (worker) { try { worker.terminate(); } catch (_) { /* ignore */ } worker = null; }
          if (!stopped && !timer) startTimer();
        };
        worker.postMessage({ start: intervalMs });
      } catch (_) {
        worker = null;
      }
    }
    if (!worker && !timer) startTimer();
    return stopAll;
  }

  async function exportReel() {
    if (reelBusy) return;
    const count = activeCount();
    if (count === 0) return;
    const mime = reelMimeType();
    if (!mime) {
      showToast('This browser cannot record video. Try Chrome, Edge or Safari.');
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      showToast('This browser cannot mix audio for the Reel.');
      return;
    }

    reelBusy = true;
    const btn = els.reelBtn;
    const label = els.reelLabel;
    if (label) label.textContent = 'Preparing Reel…';
    updateSlideUI();
    btn.setAttribute('aria-busy', 'true');

    let audioCtx = null;
    let recorder = null;
    let stream = null;
    let recorderError = null;

    try {
      audioCtx = new AudioCtx();
      if (audioCtx.state === 'suspended') audioCtx.resume().catch(function () {});
      const plan = await buildReelPlan();

      const dest = audioCtx.createMediaStreamDestination();
      const outRate = audioCtx.sampleRate;
      const outFrames = Math.max(1, Math.ceil(outRate * plan.totalSeconds));
      const mixed = audioCtx.createBuffer(2, outFrames, outRate);
      const mixL = mixed.getChannelData(0);
      const mixR = mixed.getChannelData(1);
      for (let i = 0; i < plan.audioParts.length; i++) {
        const part = plan.audioParts[i];
        let buffer;
        try {
          buffer = await decodeReelAudio(audioCtx, part.url);
        } catch (_) {
          throw reelUserError('Could not read the audio for the Reel.');
        }
        const maxLen = Math.max(0, plan.totalSeconds - part.at);
        const dur = Math.min(buffer.duration, part.length || maxLen, maxLen);
        const startFrame = Math.round(part.at * outRate);
        const frames = Math.min(outFrames - startFrame, Math.floor(dur * outRate));
        if (frames <= 0) continue;
        const srcL = buffer.getChannelData(0);
        const srcR = buffer.numberOfChannels > 1 ? buffer.getChannelData(1) : srcL;
        for (let j = 0; j < frames && startFrame + j < outFrames; j++) {
          mixL[startFrame + j] += srcL[j];
          mixR[startFrame + j] += srcR[j];
        }
      }
      if (audioCtx.state === 'suspended') {
        try { await audioCtx.resume(); } catch (_) { /* ignore */ }
      }

      const canvas = document.createElement('canvas');
      canvas.width = 1080;
      canvas.height = 1920;
      const cctx = canvas.getContext('2d');
      function drawSlide(index) {
        cctx.fillStyle = '#121310';
        cctx.fillRect(0, 0, canvas.width, canvas.height);
        if (plan.slides[index]) cctx.drawImage(plan.slides[index], 0, 0);
      }
      drawSlide(0);

      stream = canvas.captureStream(30);
      dest.stream.getAudioTracks().forEach(function (track) { stream.addTrack(track); });

      const options = { videoBitsPerSecond: 5000000, audioBitsPerSecond: 128000 };
      if (mime.type) options.mimeType = mime.type;
      recorder = new MediaRecorder(stream, options);
      const chunks = [];
      const stopped = new Promise(function (resolve) {
        recorder.onstop = function () { resolve(new Blob(chunks, { type: mime.type.split(';')[0] })); };
        recorder.onerror = function () { recorderError = new Error('Recording failed.'); };
        recorder.ondataavailable = function (e) {
          if (e.data && e.data.size) chunks.push(e.data);
        };
      });

      const lead = 0.08;
      const audioStart = audioCtx.currentTime + lead;
      const audioSrc = audioCtx.createBufferSource();
      audioSrc.buffer = mixed;
      audioSrc.connect(dest);
      audioSrc.start(audioStart, 0, plan.totalSeconds);

      recorder.start();
      const startedAt = performance.now();
      const recordSeconds = plan.totalSeconds + lead + 0.05;
      if (label) label.textContent = 'Making Reel… 0%';
      showToast('Making the Reel. Keep this tab open.');

      await new Promise(function (resolve) {
        let lastPct = -1;
        function tick() {
          const elapsed = (performance.now() - startedAt) / 1000;
          const index = Math.min(plan.slides.length - 1, Math.floor(elapsed / plan.slideSeconds));
          drawSlide(index);
          const pct = Math.min(100, Math.round((elapsed / recordSeconds) * 100));
          if (pct !== lastPct) {
            lastPct = pct;
            if (label) label.textContent = 'Making Reel… ' + pct + '%';
          }
          if (recorderError || elapsed >= recordSeconds) {
            stopTicker();
            resolve();
          }
        }
        const stopTicker = startReelTicker(tick, 33);
        tick();
      });

      if (recorderError) {
        try { recorder.stop(); } catch (_) { /* ignore */ }
        throw recorderError;
      }
      recorder.stop();
      const blob = await stopped;
      if (!blob || !blob.size) throw new Error('The Reel came out empty. Try again.');

      const filename = state.mode === 'auto'
        ? 'hushwave-' + slug(state.title, 'track') + '-reel.' + mime.ext
        : 'hushwave-your-slides-reel.' + mime.ext;
      downloadBlob(blob, filename);
      showToast(mime.ext === 'mp4'
        ? 'Reel saved as MP4.'
        : 'This browser made a WebM video instead of MP4. Reel saved as WebM.');
    } catch (err) {
      if (!(err && err.userFacing)) console.warn('Hushwave: could not make reel', err);
      showToast(err && err.message ? err.message : 'Could not make the Reel. Try again.');
      if (recorder && recorder.state && recorder.state !== 'inactive') {
        try { recorder.stop(); } catch (_) { /* ignore */ }
      }
    } finally {
      if (stream) {
        stream.getTracks().forEach(function (track) { try { track.stop(); } catch (_) { /* ignore */ } });
      }
      if (audioCtx) {
        try { await audioCtx.close(); } catch (_) { /* ignore */ }
      }
      reelBusy = false;
      if (btn) btn.removeAttribute('aria-busy');
      if (label) label.textContent = 'Download Reel (MP4)';
      updateSlideUI();
    }
  }

  if (els.reelBtn) els.reelBtn.addEventListener('click', exportReel);

  /* ---------- toast ---------- */

  let toastTimer = 0;
  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { els.toast.classList.remove('show'); }, 3200);
  }

  /* ---------- start ---------- */

  syncCanvasSizes();
  H.renderCustomPlaceholder(placeholderCanvas, state.paletteId);
  syncPaletteUI();
  syncFormatUI();
  syncArtUI();
  refreshUploadView();
  updateModeUI();
  updateSourceUI();
  renderCustomList();
  buildFilmstrip();
  renderNow();
  updateSlideUI();
  scrollActiveThumb();

  if (H.ensureFonts) {
    H.ensureFonts().then(function () {
      H.renderCustomPlaceholder(placeholderCanvas, state.paletteId);
      renderAutoCanvases();
      autoDirty = false;
      if (state.mode === 'auto') refreshAutoView();
      else {
        copyToPreview();
        refreshThumbs();
      }
    });
  }
})();

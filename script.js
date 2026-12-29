(() => {
  'use strict';

  const STORAGE_KEY = 'handdrawn-christmas-card-v2';

  const PRESETS = {
    classic: {
      eyebrow: 'Season’s Greetings · 2026',
      headline: 'Merry Christmas',
      message:
        'May your home be wrapped in warm light, quiet laughter, and the cozy magic of the season. Wishing you peace, joy, and bright days ahead.',
      signature: '— From our hearth to yours',
    },
    cozy: {
      eyebrow: 'Warm Winter Wishes',
      headline: 'Peace & Joy',
      message:
        'Sending cocoa by the fire, soft candlelight, and a heart full of gratitude for every moment we’ve shared this year.',
      signature: '— With warmth & love',
    },
    family: {
      eyebrow: 'December 25 · 2026',
      headline: 'Together at Christmas',
      message:
        'Grateful for the stories, the laughter around the table, and the memories that glow brighter every single year.',
      signature: '— Love from all of us',
    },
    short: {
      eyebrow: '2026',
      headline: 'Joy to You',
      message: 'Wishing you a bright, peaceful, and wonderful Christmas.',
      signature: '— Cheers & warm wishes',
    },
    newyear: {
      eyebrow: 'Holidays & Beyond · 2027',
      headline: 'Happy Holidays',
      message:
        'Here’s to a merry season of rest and wonder, and a brand-new year filled with hope, good health, and happy adventures.',
      signature: '— See you in the new year',
    },
  };

  const DEFAULT_COPY = {
    ...PRESETS.classic,
    showCopy: true,
    font: 'script',
    size: 'md',
    ink: 'auto',
    seal: 'none',
    sealText: '',
  };

  // DOM References
  const htmlEl = document.documentElement;
  const sceneEl = document.getElementById('scene');
  const lightsCanvas = document.getElementById('lights-canvas');
  const lightsCtx = lightsCanvas.getContext('2d');
  const snowCanvas = document.getElementById('snow-canvas');
  const snowCtx = snowCanvas.getContext('2d');
  const greetingStage = document.getElementById('greeting-stage');

  const copyEls = {
    eyebrow: document.getElementById('copy-eyebrow'),
    headline: document.getElementById('copy-headline'),
    message: document.getElementById('copy-message'),
    signature: document.getElementById('copy-signature'),
  };

  // Settings bar & Lights popover
  const actionBarWrap = document.getElementById('action-bar-wrap');
  const lightsMenuBtn = document.getElementById('lights-menu-btn');
  const lightsPopover = document.getElementById('lights-popover');
  const patternTiles = Array.from(document.querySelectorAll('.pattern-tile[data-pattern]'));
  const ambianceBtns = Array.from(document.querySelectorAll('.seg-btn[data-ambiance]'));
  const playPauseBtn = document.getElementById('play-pause-btn');
  const playPauseLabel = document.getElementById('play-pause-label');
  const iconPause = playPauseBtn.querySelector('.icon-pause');
  const iconPlay = playPauseBtn.querySelector('.icon-play');
  const speedSlider = document.getElementById('speed-slider');
  const speedReadout = document.getElementById('speed-readout');
  const snowBtns = Array.from(document.querySelectorAll('.snow-btn[data-snow]'));
  const musicToggleBtn = document.getElementById('music-toggle-btn');
  const musicToggleLabel = document.getElementById('music-toggle-label');
  const zenHideBtn = document.getElementById('zen-hide-btn');
  const zenRestoreBtn = document.getElementById('zen-restore-btn');

  // Non-blocking Greeting Studio Drawer
  const editCopyBtn = document.getElementById('edit-copy-btn');
  const editorDrawer = document.getElementById('editor-drawer');
  const closeEditorBtn = document.getElementById('close-editor-btn');
  const resetCopyBtn = document.getElementById('reset-copy-btn');
  const copyTextBtn = document.getElementById('copy-text-btn');
  const saveBadge = document.getElementById('save-badge');
  const downloadBtns = Array.from(document.querySelectorAll('[data-download-card]'));
  const shareBtns = Array.from(document.querySelectorAll('[data-share-card]'));
  const exportToast = document.getElementById('export-toast');
  const artDesktopImg = document.querySelector('.art-desktop');
  const artMobileImg = document.querySelector('.art-mobile');
  const greetingCardEl = document.getElementById('greeting-card');
  const inkDividerEl = document.querySelector('.ink-divider');
  const inkDividerSvg = document.querySelector('.ink-divider svg');
  const waxSealEl = document.getElementById('wax-seal');
  const waxSealMonogramEl = document.getElementById('wax-seal-monogram');
  const presetBtns = Array.from(document.querySelectorAll('.preset-chip[data-preset]'));
  const fontBtns = Array.from(document.querySelectorAll('.font-btn[data-font]'));
  const sizeBtns = Array.from(document.querySelectorAll('.size-btn[data-size]'));
  const swatchBtns = Array.from(document.querySelectorAll('.swatch-btn[data-ink]'));
  const sealBtns = Array.from(document.querySelectorAll('.seal-btn[data-seal]'));
  const ratioBtns = Array.from(document.querySelectorAll('.ratio-btn[data-ratio]'));
  const inputSealText = document.getElementById('input-seal-text');
  const inputShowCopy = document.getElementById('input-show-copy');

  const fieldInputs = {
    eyebrow: document.getElementById('input-eyebrow'),
    headline: document.getElementById('input-headline'),
    message: document.getElementById('input-message'),
    signature: document.getElementById('input-signature'),
  };

  const fieldLimits = {
    eyebrow: 48,
    headline: 40,
    message: 240,
    signature: 60,
  };

  const fieldCounts = {
    eyebrow: document.getElementById('count-eyebrow'),
    headline: document.getElementById('count-headline'),
    message: document.getElementById('count-message'),
    signature: document.getElementById('count-signature'),
  };

  // App State
  const state = {
    pattern: 'multicolor',
    ambiance: 'dusk',
    snow: 'gentle',
    exportRatio: 'auto',
    playing: true,
    musicPlaying: false,
    speed: 1.0,
    time: 0,
    copy: { ...DEFAULT_COPY },
    activePreset: 'classic',
    width: window.innerWidth,
    height: window.innerHeight,
    dpr: Math.min(window.devicePixelRatio || 1, 2),
    bulbs: [],
    wirePaths: [],
    clips: [],
    snowflakes: [],
    pointer: { x: -9999, y: -9999, active: false },
    editing: false,
    isSharedView: false,
  };

  // Safe localStorage persistence
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.pattern) state.pattern = saved.pattern;
      if (saved.ambiance) state.ambiance = saved.ambiance;
      if (['off', 'gentle', 'flurry'].includes(saved.snow)) state.snow = saved.snow;
      if (['auto', '4:3', '1:1', '9:16'].includes(saved.exportRatio)) state.exportRatio = saved.exportRatio;
      if (typeof saved.speed === 'number') state.speed = saved.speed;
      if (saved.activePreset) state.activePreset = saved.activePreset;
      if (saved.copy && typeof saved.copy === 'object') {
        const merged = { ...DEFAULT_COPY, ...saved.copy };
        if (['gold', 'sepia', 'ivory'].includes(merged.ink)) merged.ink = 'auto';
        state.copy = merged;
      }
    } catch {
      // Ignore storage errors
    }
  }

  let saveTimer = null;
  function flashSaved() {
    saveBadge.textContent = 'Saving…';
    if (saveTimer) clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      saveBadge.textContent = 'Saved';
    }, 240);
  }

  function saveState() {
    try {
      localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify({
          pattern: state.pattern,
          ambiance: state.ambiance,
          snow: state.snow,
          exportRatio: state.exportRatio,
          speed: state.speed,
          activePreset: state.activePreset,
          copy: state.copy,
        })
      );
      flashSaved();
    } catch {
      // Ignore storage errors
    }
  }

  function updateCharCounts() {
    for (const key of Object.keys(fieldCounts)) {
      const len = (state.copy[key] || '').length;
      fieldCounts[key].textContent = `${len}/${fieldLimits[key]}`;
    }
  }

  function applyCopy(skipInputs = false) {
    for (const key of Object.keys(copyEls)) {
      const el = copyEls[key];
      const nextVal = state.copy[key] || '';
      if (document.activeElement !== el && el.textContent !== nextVal) {
        el.textContent = nextVal;
      }
      if (!skipInputs && document.activeElement !== fieldInputs[key]) {
        fieldInputs[key].value = nextVal;
      }
    }

    greetingStage.classList.toggle('is-hidden', !state.copy.showCopy);
    inputShowCopy.checked = Boolean(state.copy.showCopy);

    htmlEl.setAttribute('data-font', state.copy.font || 'script');
    htmlEl.setAttribute('data-size', state.copy.size || 'md');
    htmlEl.setAttribute('data-ink', state.copy.ink || 'auto');

    fontBtns.forEach((b) => b.classList.toggle('active', b.dataset.font === state.copy.font));
    sizeBtns.forEach((b) => b.classList.toggle('active', b.dataset.size === state.copy.size));
    swatchBtns.forEach((b) => b.classList.toggle('active', b.dataset.ink === state.copy.ink));
    presetBtns.forEach((b) => b.classList.toggle('active', b.dataset.preset === state.activePreset));

    const sealStyle = state.copy.seal || 'none';
    const sealText = (state.copy.sealText || '').trim().toUpperCase().slice(0, 2);
    if (waxSealEl && waxSealMonogramEl) {
      waxSealEl.hidden = sealStyle === 'none';
      waxSealEl.setAttribute('data-seal', sealStyle);
      waxSealMonogramEl.textContent = sealText || '✦';
    }
    sealBtns.forEach((b) => b.classList.toggle('active', b.dataset.seal === sealStyle));
    if (inputSealText && document.activeElement !== inputSealText) {
      inputSealText.value = state.copy.sealText || '';
    }

    updateCharCounts();
  }

  function applyUI() {
    htmlEl.setAttribute('data-ambiance', state.ambiance);
    patternTiles.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.pattern === state.pattern);
    });
    ambianceBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ambiance === state.ambiance);
    });
    snowBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.snow === state.snow);
    });
    ratioBtns.forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.ratio === state.exportRatio);
    });
    if (musicToggleBtn && musicToggleLabel) {
      musicToggleBtn.setAttribute('aria-pressed', String(state.musicPlaying));
      musicToggleLabel.textContent = state.musicPlaying ? 'Chime On' : 'Chime Off';
    }
    speedSlider.value = String(state.speed);
    speedReadout.textContent = `${state.speed.toFixed(1)}×`;
    iconPause.hidden = !state.playing;
    iconPlay.hidden = state.playing;
    playPauseLabel.textContent = state.playing ? 'Pause' : 'Play';
    playPauseBtn.setAttribute('aria-label', state.playing ? 'Pause lights' : 'Play lights');
  }

  // Deterministic pseudo-random helper for organic hand-hung wire variance
  function seeded(seed) {
    const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453123;
    return x - Math.floor(x);
  }

  // Color helpers (HSL -> RGB for smooth color-changing transitions)
  function hslToRgb(h, s, l) {
    h = ((h % 360) + 360) % 360;
    const c = (1 - Math.abs(2 * l - 1)) * s;
    const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
    const m = l - c / 2;
    let r = 0,
      g = 0,
      b = 0;
    if (h < 60) {
      r = c; g = x;
    } else if (h < 120) {
      r = x; g = c;
    } else if (h < 180) {
      g = c; b = x;
    } else if (h < 240) {
      g = x; b = c;
    } else if (h < 300) {
      r = x; b = c;
    } else {
      r = c; b = x;
    }
    return [Math.round((r + m) * 255), Math.round((g + m) * 255), Math.round((b + m) * 255)];
  }

  function lerp(a, b, t) {
    return a + (b - a) * t;
  }

  function lerpColor(c1, c2, t) {
    return [
      Math.round(lerp(c1[0], c2[0], t)),
      Math.round(lerp(c1[1], c2[1], t)),
      Math.round(lerp(c1[2], c2[2], t)),
    ];
  }

  // Curated vintage Christmas glass-bulb color palettes (RGB)
  const PALETTE_MULTI = [
    [255, 62, 62],
    [255, 198, 64],
    [52, 214, 108],
    [66, 158, 255],
    [255, 118, 48],
    [232, 92, 224],
  ];

  const PALETTE_CLASSIC = [
    [255, 214, 122],
    [255, 194, 88],
    [255, 232, 178],
    [255, 176, 72],
  ];

  const PALETTE_CANDY = [
    [255, 48, 58],
    [255, 245, 232],
    [255, 104, 112],
  ];

  const PALETTE_TWINKLE = [
    [255, 238, 198],
    [255, 198, 92],
    [255, 92, 92],
    [98, 214, 166],
    [138, 194, 255],
  ];

  function samplePalette(palette, pos) {
    const len = palette.length;
    const wrapped = ((pos % len) + len) % len;
    const i0 = Math.floor(wrapped);
    const i1 = (i0 + 1) % len;
    const frac = wrapped - i0;
    const smooth = frac * frac * (3 - 2 * frac);
    return lerpColor(palette[i0], palette[i1], smooth);
  }

  function getBulbAppearance(bulb, t) {
    const idx = bulb.index;
    const total = state.bulbs.length || 1;
    const norm = idx / total;

    if (state.pattern === 'multicolor') {
      const color = samplePalette(PALETTE_MULTI, idx * 1.15 + t * 0.42);
      const wave = 0.78 + 0.22 * Math.sin(t * 2.1 + bulb.phase);
      const sparkle = Math.pow(Math.max(0, Math.sin(t * 3.8 + bulb.phase * 2.3)), 8) * 0.22;
      return { color, brightness: Math.min(1, wave + sparkle) };
    }

    if (state.pattern === 'classic') {
      const color = samplePalette(PALETTE_CLASSIC, idx * 0.7 + t * 0.18);
      const flicker =
        0.84 +
        0.1 * Math.sin(t * 1.9 + bulb.phase) +
        0.05 * Math.sin(t * 7.3 + bulb.phase * 3.1);
      return { color, brightness: Math.min(1, Math.max(0.62, flicker)) };
    }

    if (state.pattern === 'chase') {
      const chasePos = idx * 0.55 - t * 2.2;
      const color = samplePalette(PALETTE_CANDY, chasePos);
      const pulse = 0.68 + 0.32 * (0.5 + 0.5 * Math.cos((idx * 0.8 - t * 3.4) * Math.PI));
      return { color, brightness: pulse };
    }

    if (state.pattern === 'wave') {
      const hue = (norm * 360 + t * 52 + Math.sin(norm * Math.PI * 4 + t * 0.7) * 18) % 360;
      const color = hslToRgb(hue, 0.92, 0.62);
      const breath = 0.8 + 0.2 * Math.sin(t * 2.0 + norm * Math.PI * 6);
      return { color, brightness: breath };
    }

    const color = samplePalette(PALETTE_TWINKLE, idx * 1.3 + t * 0.25);
    const slowTwinkle = 0.5 + 0.5 * Math.sin(t * (1.2 + bulb.twinkleRate) + bulb.phase * 2.7);
    const brightness = 0.32 + 0.68 * Math.pow(slowTwinkle, 1.8);
    return { color, brightness };
  }

  // Build festooned string lights around all 4 edges
  function computeLightsGeometry(w, h) {
    const isMobile = w < 700;

    const edgeInset = isMobile ? 6 : 10;
    const bulbSpacing = isMobile ? 46 : 56;
    const sagTop = isMobile ? 22 : 30;
    const sagBottom = isMobile ? 16 : 22;
    const sagSide = isMobile ? 15 : 22;

    const bulbs = [];
    const wirePaths = [];
    const clips = [];
    let index = 0;

    function addEdge(x0, y0, x1, y1, nx, ny, swagCount, sagDepth, edgeName) {
      for (let s = 0; s < swagCount; s++) {
        const t0 = s / swagCount;
        const t1 = (s + 1) / swagCount;
        const ax = lerp(x0, x1, t0);
        const ay = lerp(y0, y1, t0);
        const bx = lerp(x0, x1, t1);
        const by = lerp(y0, y1, t1);

        if (s > 0 || edgeName === 'top' || edgeName === 'bottom') {
          clips.push({ x: ax, y: ay });
        }

        const randSag = sagDepth * (0.86 + seeded(index * 1.7 + s * 3.1 + edgeName.length) * 0.3);
        const cx = (ax + bx) * 0.5 + nx * randSag;
        const cy = (ay + by) * 0.5 + ny * randSag;

        wirePaths.push({ ax, ay, cx, cy, bx, by });

        const segLen = Math.hypot(bx - ax, by - ay);
        const bulbsInSwag = Math.max(2, Math.round(segLen / bulbSpacing));

        for (let i = 0; i < bulbsInSwag; i++) {
          const u = (i + 0.5) / bulbsInSwag;
          const inv = 1 - u;
          const px = inv * inv * ax + 2 * inv * u * cx + u * u * bx;
          const py = inv * inv * ay + 2 * inv * u * cy + u * u * by;

          const tx = 2 * inv * (cx - ax) + 2 * u * (bx - cx);
          const ty = 2 * inv * (cy - ay) + 2 * u * (by - cy);

          let angle;
          if (edgeName === 'top') {
            angle = Math.PI * 0.5 + Math.atan2(ty, tx) * 0.35 + (seeded(index + 5) - 0.5) * 0.24;
          } else if (edgeName === 'bottom') {
            angle = -Math.PI * 0.5 + Math.atan2(ty, tx) * 0.35 + (seeded(index + 7) - 0.5) * 0.28;
          } else {
            const gravityTilt = edgeName === 'left' ? 0.52 : Math.PI - 0.52;
            angle = gravityTilt + (seeded(index + 11) - 0.5) * 0.32;
          }

          const sizeBase = isMobile ? 0.88 : 1.05;
          const sizeVar = sizeBase * (0.94 + seeded(index * 2.3) * 0.14);

          bulbs.push({
            index,
            x: px,
            y: py,
            angle,
            baseAngle: angle,
            angularVel: 0,
            currentSwing: 0,
            size: sizeVar,
            phase: seeded(index * 4.13) * Math.PI * 2,
            twinkleRate: seeded(index * 6.71) * 1.4,
            edge: edgeName,
            flare: 0,
          });
          index++;
        }
      }
      clips.push({ x: x1, y: y1 });
    }

    const topSwags = Math.max(2, Math.round(w / (isMobile ? 165 : 260)));
    const sideSwags = Math.max(2, Math.round(h / (isMobile ? 210 : 250)));

    addEdge(edgeInset, edgeInset + 2, w - edgeInset, edgeInset + 2, 0, 1, topSwags, sagTop, 'top');
    addEdge(w - edgeInset - 2, edgeInset + 4, w - edgeInset - 2, h - edgeInset - 4, -1, 0, sideSwags, sagSide, 'right');
    addEdge(w - edgeInset, h - edgeInset - 2, edgeInset, h - edgeInset - 2, 0, -1, topSwags, sagBottom, 'bottom');
    addEdge(edgeInset + 2, h - edgeInset - 4, edgeInset + 2, edgeInset + 4, 1, 0, sideSwags, sagSide, 'left');

    return { bulbs, wirePaths, clips };
  }

  function buildLightsGeometry() {
    const geom = computeLightsGeometry(state.width, state.height);
    state.bulbs = geom.bulbs;
    state.wirePaths = geom.wirePaths;
    state.clips = geom.clips;
  }

  function buildSnowflakes() {
    if (state.snow === 'off') {
      state.snowflakes = [];
      return;
    }
    const baseCount = Math.min(54, Math.max(22, Math.round((state.width * state.height) / 28000)));
    const count = state.snow === 'flurry' ? Math.round(baseCount * 2.1) : baseCount;
    const speedMult = state.snow === 'flurry' ? 1.45 : 1;
    state.snowflakes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      r: 1.4 + seeded(i * 3.7) * 3.1,
      vy: (14 + seeded(i * 5.1) * 26) * speedMult,
      vx: (-8 + seeded(i * 7.3) * 16) * speedMult,
      driftPhase: seeded(i * 9.9) * Math.PI * 2,
      driftAmp: 12 + seeded(i * 2.1) * 18,
      rot: seeded(i * 4.4) * Math.PI * 2,
      vrot: (seeded(i * 6.2) - 0.5) * 0.7,
      isCrystal: seeded(i * 11.5) > 0.62,
      alpha: 0.24 + seeded(i * 8.1) * 0.44,
    }));
  }

  function resize() {
    state.width = window.innerWidth;
    state.height = window.innerHeight;
    state.dpr = Math.min(window.devicePixelRatio || 1, 2);

    for (const c of [lightsCanvas, snowCanvas]) {
      c.width = Math.round(state.width * state.dpr);
      c.height = Math.round(state.height * state.dpr);
      c.style.width = state.width + 'px';
      c.style.height = state.height + 'px';
    }

    lightsCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);
    snowCtx.setTransform(state.dpr, 0, 0, state.dpr, 0, 0);

    buildLightsGeometry();
    buildSnowflakes();
  }

  function drawWires(ctx, wirePaths = state.wirePaths, clips = state.clips) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    for (const seg of wirePaths) {
      ctx.moveTo(seg.ax, seg.ay + 3.2);
      ctx.quadraticCurveTo(seg.cx, seg.cy + 3.2, seg.bx, seg.by + 3.2);
    }
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.26)';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    ctx.beginPath();
    for (const seg of wirePaths) {
      ctx.moveTo(seg.ax, seg.ay);
      ctx.quadraticCurveTo(seg.cx, seg.cy, seg.bx, seg.by);
    }
    ctx.strokeStyle = '#182b1e';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    for (const seg of wirePaths) {
      ctx.moveTo(seg.ax, seg.ay);
      ctx.quadraticCurveTo(seg.cx, seg.cy, seg.bx, seg.by);
    }
    ctx.strokeStyle = '#2d4d35';
    ctx.lineWidth = 1.65;
    ctx.setLineDash([7, 6]);
    ctx.stroke();

    ctx.strokeStyle = 'rgba(170, 200, 175, 0.22)';
    ctx.lineWidth = 0.8;
    ctx.setLineDash([4, 9]);
    ctx.lineDashOffset = 2;
    ctx.stroke();
    ctx.setLineDash([]);

    for (const clip of clips) {
      ctx.fillStyle = '#243528';
      ctx.beginPath();
      ctx.arc(clip.x, clip.y, 4.1, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#8e734c';
      ctx.lineWidth = 1.1;
      ctx.stroke();
      ctx.fillStyle = '#d8b67b';
      ctx.beginPath();
      ctx.arc(clip.x - 1, clip.y - 1, 1.1, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  function drawBulb(ctx, bulb, rgb, brightness, ambiance) {
    const [r, g, b] = rgb;
    const s = bulb.size;
    const flare = bulb.flare;
    const effBright = Math.min(1.25, brightness + flare * 0.45);
    const angle = bulb.baseAngle + bulb.currentSwing;

    const glassOffset = 15.5 * s;
    const gx = bulb.x + Math.cos(angle) * glassOffset;
    const gy = bulb.y + Math.sin(angle) * glassOffset;

    const haloRadius = (ambiance === 'night' ? 78 : ambiance === 'dusk' ? 62 : 44) * s * (0.85 + effBright * 0.35);
    const haloAlpha =
      ambiance === 'night'
        ? 0.46 * effBright
        : ambiance === 'dusk'
          ? 0.34 * effBright
          : 0.24 * effBright;

    ctx.save();
    ctx.globalCompositeOperation = ambiance === 'paper' ? 'source-over' : 'screen';
    const outerGlow = ctx.createRadialGradient(gx, gy, 1, gx, gy, haloRadius);
    outerGlow.addColorStop(0, `rgba(${r}, ${g}, ${b}, ${Math.min(0.75, haloAlpha * 1.45)})`);
    outerGlow.addColorStop(0.32, `rgba(${r}, ${g}, ${b}, ${haloAlpha * 0.62})`);
    outerGlow.addColorStop(0.68, `rgba(${r}, ${g}, ${b}, ${haloAlpha * 0.16})`);
    outerGlow.addColorStop(1, `rgba(${r}, ${g}, ${b}, 0)`);
    ctx.fillStyle = outerGlow;
    ctx.beginPath();
    ctx.arc(gx, gy, haloRadius, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(bulb.x, bulb.y);
    ctx.rotate(angle - Math.PI / 2);

    if (ambiance !== 'night') {
      ctx.save();
      ctx.translate(1.5, 2.2);
      ctx.fillStyle = 'rgba(30, 18, 10, 0.16)';
      ctx.beginPath();
      ctx.roundRect(-4.3 * s, -2 * s, 8.6 * s, 10.5 * s, 2.2 * s);
      ctx.fill();
      ctx.beginPath();
      ctx.ellipse(0, 17 * s, 6.2 * s, 9.8 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    ctx.fillStyle = '#152419';
    ctx.fillRect(-2.4 * s, -3.5 * s, 4.8 * s, 3.8 * s);

    const sockGrad = ctx.createLinearGradient(-4.6 * s, 0, 4.6 * s, 0);
    sockGrad.addColorStop(0, '#102116');
    sockGrad.addColorStop(0.38, '#2d5237');
    sockGrad.addColorStop(0.72, '#1d3624');
    sockGrad.addColorStop(1, '#0d1a11');
    ctx.fillStyle = sockGrad;
    ctx.beginPath();
    ctx.roundRect(-4.4 * s, -0.5 * s, 8.8 * s, 8.2 * s, [1.8 * s, 1.8 * s, 1.2 * s, 1.2 * s]);
    ctx.fill();

    ctx.strokeStyle = 'rgba(8, 16, 10, 0.55)';
    ctx.lineWidth = 0.8 * s;
    for (let rib = 2; rib <= 5.5; rib += 2.2) {
      ctx.beginPath();
      ctx.moveTo(-4 * s, rib * s);
      ctx.lineTo(4 * s, rib * s);
      ctx.stroke();
    }

    const brassGrad = ctx.createLinearGradient(-4.2 * s, 0, 4.2 * s, 0);
    brassGrad.addColorStop(0, '#6e5226');
    brassGrad.addColorStop(0.35, '#e8c980');
    brassGrad.addColorStop(0.75, '#a47d3b');
    brassGrad.addColorStop(1, '#583f1c');
    ctx.fillStyle = brassGrad;
    ctx.fillRect(-4.2 * s, 7.1 * s, 8.4 * s, 1.9 * s);

    const defineGlassPath = () => {
      ctx.beginPath();
      ctx.moveTo(-3.6 * s, 8.8 * s);
      ctx.bezierCurveTo(-5.8 * s, 11.4 * s, -7.8 * s, 16.5 * s, -5.2 * s, 21.8 * s);
      ctx.quadraticCurveTo(0, 27.6 * s, 5.2 * s, 21.8 * s);
      ctx.bezierCurveTo(7.8 * s, 16.5 * s, 5.8 * s, 11.4 * s, 3.6 * s, 8.8 * s);
      ctx.closePath();
    };

    const darkR = Math.round(r * (0.42 + effBright * 0.25));
    const darkG = Math.round(g * (0.42 + effBright * 0.25));
    const darkB = Math.round(b * (0.42 + effBright * 0.25));
    const coreR = Math.min(255, Math.round(lerp(r, 255, 0.58 + effBright * 0.34)));
    const coreG = Math.min(255, Math.round(lerp(g, 255, 0.58 + effBright * 0.34)));
    const coreB = Math.min(255, Math.round(lerp(b, 255, 0.58 + effBright * 0.34)));

    const glassGrad = ctx.createRadialGradient(-0.8 * s, 15.8 * s, 0.8 * s, 0, 16.8 * s, 9.8 * s);
    glassGrad.addColorStop(0, `rgb(${coreR}, ${coreG}, ${coreB})`);
    glassGrad.addColorStop(0.46, `rgb(${r}, ${g}, ${b})`);
    glassGrad.addColorStop(0.88, `rgb(${darkR}, ${darkG}, ${darkB})`);
    glassGrad.addColorStop(1, `rgba(${Math.round(darkR * 0.65)}, ${Math.round(darkG * 0.65)}, ${Math.round(darkB * 0.65)}, 0.96)`);

    defineGlassPath();
    ctx.fillStyle = glassGrad;
    ctx.fill();

    ctx.strokeStyle =
      ambiance === 'night'
        ? `rgba(${Math.min(255, r + 40)}, ${Math.min(255, g + 40)}, ${Math.min(255, b + 40)}, 0.45)`
        : 'rgba(54, 34, 22, 0.36)';
    ctx.lineWidth = 0.85 * s;
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 252, 232, ${0.42 + effBright * 0.44})`;
    ctx.lineWidth = 0.95 * s;
    ctx.beginPath();
    ctx.moveTo(-1.3 * s, 9.8 * s);
    ctx.quadraticCurveTo(-2.1 * s, 14.5 * s, 0, 15.2 * s);
    ctx.quadraticCurveTo(2.1 * s, 14.5 * s, 1.3 * s, 9.8 * s);
    ctx.stroke();

    const coreGrad = ctx.createRadialGradient(0, 15.2 * s, 0.2 * s, 0, 15.2 * s, 4.4 * s);
    coreGrad.addColorStop(0, `rgba(255, 255, 248, ${0.68 + effBright * 0.3})`);
    coreGrad.addColorStop(1, 'rgba(255, 255, 248, 0)');
    ctx.fillStyle = coreGrad;
    ctx.beginPath();
    ctx.arc(0, 15.2 * s, 4.4 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
    ctx.beginPath();
    ctx.ellipse(-2.9 * s, 14.4 * s, 1.15 * s, 3.6 * s, 0.24, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = 'rgba(255, 255, 255, 0.55)';
    ctx.beginPath();
    ctx.arc(-2.1 * s, 19.6 * s, 0.75 * s, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  function drawSnow(dt) {
    const ctx = snowCtx;
    ctx.clearRect(0, 0, state.width, state.height);

    const isPaper = state.ambiance === 'paper';
    const isNight = state.ambiance === 'night';

    for (const f of state.snowflakes) {
      f.y += f.vy * dt * (state.playing ? 1 : 0.3);
      f.x += (f.vx + Math.sin(state.time * 0.7 + f.driftPhase) * f.driftAmp * 0.35) * dt;
      f.rot += f.vrot * dt;

      if (f.y > state.height + 16) {
        f.y = -12;
        f.x = Math.random() * state.width;
      }
      if (f.x < -16) f.x = state.width + 12;
      if (f.x > state.width + 16) f.x = -12;

      ctx.save();
      ctx.translate(f.x, f.y);
      ctx.rotate(f.rot);

      if (f.isCrystal) {
        const size = f.r * 2.25;
        if (!isNight) {
          // Subtle cool shadow backing so pure white flakes read cleanly over cream paper
          ctx.strokeStyle = `rgba(142, 162, 178, ${f.alpha * (isPaper ? 0.42 : 0.28)})`;
          ctx.lineWidth = 1.65;
          ctx.lineCap = 'round';
          ctx.beginPath();
          for (let a = 0; a < 3; a++) {
            const ang = (a * Math.PI) / 3;
            const dx = Math.cos(ang) * size;
            const dy = Math.sin(ang) * size;
            ctx.moveTo(-dx, -dy);
            ctx.lineTo(dx, dy);
          }
          ctx.stroke();
        }
        ctx.strokeStyle = `rgba(255, 255, 255, ${Math.min(1, f.alpha * (isNight ? 0.95 : 0.98))})`;
        ctx.lineWidth = 1.05;
        ctx.lineCap = 'round';
        ctx.beginPath();
        for (let a = 0; a < 3; a++) {
          const ang = (a * Math.PI) / 3;
          const dx = Math.cos(ang) * size;
          const dy = Math.sin(ang) * size;
          ctx.moveTo(-dx, -dy);
          ctx.lineTo(dx, dy);
        }
        ctx.stroke();
      } else {
        const rad = f.r * 0.95;
        if (!isNight) {
          ctx.fillStyle = `rgba(142, 162, 178, ${f.alpha * (isPaper ? 0.26 : 0.18)})`;
          ctx.beginPath();
          ctx.arc(0.4, 0.5, rad + 0.45, 0, Math.PI * 2);
          ctx.fill();
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${Math.min(1, f.alpha * (isNight ? 0.92 : 0.96))})`;
        ctx.beginPath();
        ctx.arc(0, 0, rad, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.restore();
    }
  }

  function updateBulbPhysics(dt) {
    const px = state.pointer.x;
    const py = state.pointer.y;

    for (const bulb of state.bulbs) {
      if (state.pointer.active) {
        const dist = Math.hypot(bulb.x - px, bulb.y - py);
        if (dist < 64) {
          const push = (1 - dist / 64) * 0.55;
          const dir = px > bulb.x ? -1 : 1;
          bulb.angularVel += dir * push * dt * 18;
          bulb.flare = Math.min(1, bulb.flare + push * dt * 8);
        }
      }

      const stiffness = 18;
      const damping = 3.8;
      const acc = -stiffness * bulb.currentSwing - damping * bulb.angularVel;
      bulb.angularVel += acc * dt;
      bulb.currentSwing += bulb.angularVel * dt;
      bulb.currentSwing = Math.max(-0.55, Math.min(0.55, bulb.currentSwing));
      bulb.flare = Math.max(0, bulb.flare - dt * 1.4);
    }
  }

  let lastTs = performance.now();
  function frame(ts) {
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(rawDt, 0.05);

    if (state.playing) {
      state.time += dt * state.speed;
    }

    updateBulbPhysics(dt);
    drawSnow(dt);

    lightsCtx.clearRect(0, 0, state.width, state.height);
    drawWires(lightsCtx);

    for (const bulb of state.bulbs) {
      const { color, brightness } = getBulbAppearance(bulb, state.time);
      drawBulb(lightsCtx, bulb, color, brightness, state.ambiance);
    }

    requestAnimationFrame(frame);
  }

  // ============================================================
  // Settings Popover & Zen Hide Controls
  // ============================================================

  function setLightsPopoverOpen(open) {
    lightsPopover.hidden = !open;
    lightsMenuBtn.setAttribute('aria-expanded', String(open));
    if (open) setEditorOpen(false);
  }

  function setEditorOpen(open) {
    state.editing = open;
    editorDrawer.hidden = !open;
    editCopyBtn.setAttribute('aria-expanded', String(open));
    sceneEl.classList.toggle('is-editing', open);
    if (open) {
      setLightsPopoverOpen(false);
      // Allow inline click-to-edit when studio is open
      Object.values(copyEls).forEach((el) => {
        el.setAttribute('contenteditable', 'true');
      });
    } else {
      Object.values(copyEls).forEach((el) => {
        el.removeAttribute('contenteditable');
      });
    }
  }

  lightsMenuBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setLightsPopoverOpen(lightsPopover.hidden);
  });

  // Close Lights popover when clicking outside
  document.addEventListener('click', (e) => {
    if (!lightsPopover.hidden && !lightsPopover.contains(e.target) && !lightsMenuBtn.contains(e.target)) {
      setLightsPopoverOpen(false);
    }
  });

  patternTiles.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.pattern = btn.dataset.pattern;
      applyUI();
      saveState();
    });
  });

  ambianceBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.ambiance = btn.dataset.ambiance;
      applyUI();
      saveState();
    });
  });

  playPauseBtn.addEventListener('click', () => {
    state.playing = !state.playing;
    applyUI();
  });

  speedSlider.addEventListener('input', (e) => {
    state.speed = parseFloat(e.target.value) || 1.0;
    speedReadout.textContent = `${state.speed.toFixed(1)}×`;
    saveState();
  });

  zenHideBtn.addEventListener('click', () => {
    setLightsPopoverOpen(false);
    setEditorOpen(false);
    actionBarWrap.hidden = true;
    zenRestoreBtn.hidden = false;
  });

  zenRestoreBtn.addEventListener('click', () => {
    actionBarWrap.hidden = false;
    zenRestoreBtn.hidden = true;
  });

  snowBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const next = btn.dataset.snow;
      if (!['off', 'gentle', 'flurry'].includes(next)) return;
      state.snow = next;
      buildSnowflakes();
      applyUI();
      saveState();
    });
  });

  // ============================================================
  // Live Greeting Studio & Direct Inline Editing
  // ============================================================

  editCopyBtn.addEventListener('click', () => {
    setEditorOpen(editorDrawer.hidden);
  });

  closeEditorBtn.addEventListener('click', () => setEditorOpen(false));

  document.addEventListener('keydown', (e) => {
    const tag = e.target && e.target.tagName;
    const isTyping =
      tag === 'INPUT' ||
      tag === 'TEXTAREA' ||
      tag === 'SELECT' ||
      (e.target && e.target.isContentEditable);

    if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      downloadCard();
      return;
    }

    if (e.key === 'Escape') {
      if (!lightsPopover.hidden) setLightsPopoverOpen(false);
      else if (!editorDrawer.hidden) setEditorOpen(false);
      else if (actionBarWrap.hidden) {
        actionBarWrap.hidden = false;
        zenRestoreBtn.hidden = true;
      }
      return;
    }

    if (e.code === 'Space' && !isTyping) {
      e.preventDefault();
      state.playing = !state.playing;
      applyUI();
    }
  });

  // Bidirectional live sync: Drawer inputs -> Card
  for (const key of Object.keys(fieldInputs)) {
    fieldInputs[key].addEventListener('input', (e) => {
      state.copy[key] = e.target.value;
      state.activePreset = '';
      applyCopy(true);
      saveState();
    });
  }

  // Bidirectional live sync: Inline direct editing on the card -> Drawer inputs
  for (const key of Object.keys(copyEls)) {
    const el = copyEls[key];

    // Double-click any line anytime to open studio & focus that line
    el.addEventListener('dblclick', () => {
      if (editorDrawer.hidden) setEditorOpen(true);
      el.focus();
    });

    el.addEventListener('input', () => {
      const text = (el.textContent || '').replace(/\n+/g, ' ').slice(0, fieldLimits[key]);
      state.copy[key] = text;
      state.activePreset = '';
      fieldInputs[key].value = text;
      updateCharCounts();
      presetBtns.forEach((b) => b.classList.remove('active'));
      saveState();
    });

    // Prevent Enter from injecting raw divs on single-line fields
    el.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && key !== 'message') {
        e.preventDefault();
        el.blur();
      }
    });
  }

  // Message presets
  presetBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.preset;
      const preset = PRESETS[key];
      if (!preset) return;
      state.copy = { ...state.copy, ...preset, showCopy: true };
      state.activePreset = key;
      applyCopy();
      saveState();
    });
  });

  // Typography style, size, and ink swatches
  fontBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.copy.font = btn.dataset.font;
      applyCopy();
      saveState();
    });
  });

  sizeBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.copy.size = btn.dataset.size;
      applyCopy();
      saveState();
    });
  });

  swatchBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.copy.ink = btn.dataset.ink;
      applyCopy();
      saveState();
    });
  });

  sealBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.copy.seal = btn.dataset.seal;
      applyCopy();
      saveState();
    });
  });

  if (inputSealText) {
    inputSealText.addEventListener('input', (e) => {
      state.copy.sealText = e.target.value.toUpperCase().slice(0, 2);
      if (state.copy.seal === 'none' && state.copy.sealText.trim()) {
        state.copy.seal = 'crimson';
      }
      applyCopy();
      saveState();
    });
  }

  ratioBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.exportRatio = btn.dataset.ratio;
      applyUI();
      saveState();
    });
  });

  inputShowCopy.addEventListener('change', (e) => {
    state.copy.showCopy = e.target.checked;
    applyCopy();
    saveState();
  });

  resetCopyBtn.addEventListener('click', () => {
    state.copy = { ...DEFAULT_COPY };
    state.activePreset = 'classic';
    applyCopy();
    saveState();
  });

  copyTextBtn.addEventListener('click', async () => {
    const formatted = [state.copy.eyebrow, state.copy.headline, state.copy.message, state.copy.signature]
      .filter(Boolean)
      .join('\n\n');
    try {
      await navigator.clipboard.writeText(formatted);
      copyTextBtn.textContent = 'Copied!';
    } catch {
      copyTextBtn.textContent = 'Select text';
    }
    setTimeout(() => {
      copyTextBtn.textContent = 'Copy';
    }, 1500);
  });

  // ============================================================
  // High-Resolution PNG Card Export
  // ============================================================

  let toastTimer = null;
  function showToast(message, isError = false) {
    if (!exportToast) return;
    exportToast.textContent = message;
    exportToast.classList.toggle('is-error', isError);
    exportToast.hidden = false;
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      exportToast.hidden = true;
    }, isError ? 3800 : 2400);
  }

  function setDownloadButtonState(mode, label) {
    const busy = mode === 'busy';
    const saved = mode === 'saved';
    downloadBtns.forEach((btn) => {
      btn.disabled = busy;
      btn.dataset.state = mode;
      btn.classList.toggle('is-saved', saved);
      const labelEl = btn.querySelector('[data-download-label]');
      if (labelEl) labelEl.textContent = label;
    });
  }

  function buildDownloadFilename() {
    const raw = (state.copy.headline || 'christmas-card')
      .toLowerCase()
      .normalize('NFKD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 48);
    const slug = raw || 'christmas-card';
    return slug.endsWith('-card') ? `${slug}.png` : `${slug}-card.png`;
  }

  function loadImageElement(src) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.onload = () => resolve(img);
      img.onerror = () => reject(new Error(`Failed to load ${src}`));
      img.src = src;
    });
  }

  async function getActiveBackdropImage(isPortrait = null) {
    const usePortrait =
      typeof isPortrait === 'boolean'
        ? isPortrait
        : window.matchMedia('(max-width: 720px) and (orientation: portrait)').matches;
    const primaryEl = usePortrait ? artMobileImg : artDesktopImg;
    const fallbackSrc = usePortrait ? 'assets/bg-mobile.jpg' : 'assets/bg-desktop.jpg';

    if (primaryEl && primaryEl.complete && primaryEl.naturalWidth > 0) {
      return primaryEl;
    }

    const candidates = [primaryEl?.currentSrc || primaryEl?.getAttribute('src'), fallbackSrc].filter(Boolean);
    for (const src of candidates) {
      try {
        return await loadImageElement(src);
      } catch {
        // Try next candidate
      }
    }
    return null;
  }

  function drawCoverImage(ctx, img, w, h) {
    const iw = img.naturalWidth || img.width;
    const ih = img.naturalHeight || img.height;
    if (!iw || !ih) return;
    const scale = Math.max(w / iw, h / ih);
    const dw = iw * scale;
    const dh = ih * scale;
    const dx = (w - dw) * 0.5;
    const dy = (h - dh) * 0.5;
    ctx.drawImage(img, dx, dy, dw, dh);
  }

  function drawPaperGrain(ctx, w, h) {
    const tile = document.createElement('canvas');
    tile.width = 22;
    tile.height = 22;
    const tctx = tile.getContext('2d');
    if (!tctx) return;

    const g1 = tctx.createRadialGradient(0, 0, 0, 0, 0, 0.9);
    g1.addColorStop(0, 'rgba(96, 68, 42, 0.14)');
    g1.addColorStop(1, 'rgba(96, 68, 42, 0)');
    tctx.fillStyle = g1;
    tctx.fillRect(0, 0, 22, 22);

    const g2 = tctx.createRadialGradient(11, 11, 0, 11, 11, 0.9);
    g2.addColorStop(0, 'rgba(130, 96, 62, 0.1)');
    g2.addColorStop(1, 'rgba(130, 96, 62, 0)');
    tctx.fillStyle = g2;
    tctx.fillRect(0, 0, 22, 22);

    const pattern = ctx.createPattern(tile, 'repeat');
    if (!pattern) return;
    ctx.save();
    ctx.globalAlpha = 0.22;
    ctx.globalCompositeOperation = 'multiply';
    ctx.fillStyle = pattern;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();
  }

  function drawAmbianceWash(ctx, w, h, ambiance) {
    ctx.save();
    if (ambiance === 'paper') {
      const cx = w * 0.5;
      const cy = h * 0.5;
      const rx = Math.hypot(w * 0.5, h * 0.5);
      const ry = Math.hypot(w * 0.5, h * 0.5);
      const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, Math.max(rx, ry));
      grad.addColorStop(0, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(0.45, 'rgba(255, 255, 255, 0)');
      grad.addColorStop(1, 'rgba(24, 34, 30, 0.08)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else {
      const cx = w * 0.5;
      const cy = h * 0.48;
      const rx = Math.max(1, Math.hypot(w * 0.5, h * 0.52) * (w / Math.max(w, h) * 0.65 + 0.35));
      const ry = Math.max(1, h * 0.72);
      ctx.translate(cx, cy);
      ctx.scale(1, ry / rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
      if (ambiance === 'night') {
        grad.addColorStop(0, 'rgba(16, 22, 32, 0.56)');
        grad.addColorStop(0.58, 'rgba(10, 14, 24, 0.72)');
        grad.addColorStop(1, 'rgba(6, 9, 16, 0.86)');
      } else {
        grad.addColorStop(0, 'rgba(255, 255, 255, 0.02)');
        grad.addColorStop(0.62, 'rgba(20, 26, 32, 0.2)');
        grad.addColorStop(1, 'rgba(12, 16, 24, 0.54)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(-rx * 2, -rx * 2, rx * 4, rx * 4);
    }
    ctx.restore();
  }

  function getBackdropFilter(ambiance) {
    if (ambiance === 'paper') return 'saturate(1.08) contrast(1.01) brightness(1.02)';
    if (ambiance === 'night') return 'saturate(1.16) contrast(1.08) brightness(0.68)';
    return 'saturate(1.06) contrast(1.02) brightness(0.95)';
  }

  function loadDividerImage(inkColor) {
    return new Promise((resolve) => {
      if (!inkDividerSvg) {
        resolve(null);
        return;
      }
      try {
        const clone = inkDividerSvg.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('width', '520');
        clone.setAttribute('height', '56');
        const serialized = new XMLSerializer()
          .serializeToString(clone)
          .replace(/currentColor/g, inkColor);
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => resolve(null);
        img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(serialized)}`;
      } catch {
        resolve(null);
      }
    });
  }

  function drawDividerFallback(ctx, cx, y, width, inkColor) {
    const scale = width / 260;
    ctx.save();
    ctx.translate(cx - width / 2, y);
    ctx.scale(scale, scale);
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.strokeStyle = inkColor;
    ctx.lineWidth = 1.3;
    ctx.globalAlpha = 0.72;
    ctx.beginPath();
    ctx.moveTo(12, 14);
    ctx.quadraticCurveTo(60, 13.4, 108, 14);
    ctx.moveTo(152, 14);
    ctx.quadraticCurveTo(200, 12.8, 248, 14);
    ctx.stroke();
    ctx.globalAlpha = 1;
    ctx.fillStyle = '#3a6b48';
    ctx.lineWidth = 1;
    for (const dir of [-1, 1]) {
      ctx.beginPath();
      ctx.moveTo(130, 14);
      ctx.bezierCurveTo(130 + dir * 6, 8, 130 + dir * 13, 8, 130 + dir * 16, 13);
      ctx.bezierCurveTo(130 + dir * 13, 16, 130 + dir * 7, 18, 130, 14);
      ctx.fill();
      ctx.stroke();
    }
    const berries = [
      [130, 14, 2.7, '#b72b2e'],
      [127, 17.2, 2.1, '#c9383b'],
      [133, 17.2, 2.1, '#a82428'],
    ];
    for (const [bx, by, br, fill] of berries) {
      ctx.fillStyle = fill;
      ctx.beginPath();
      ctx.arc(bx, by, br, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = inkColor;
      ctx.lineWidth = 0.6;
      ctx.stroke();
    }
    ctx.restore();
  }

  function measureTrackedWidth(ctx, text, letterSpacing) {
    if (!text) return 0;
    const base = ctx.measureText(text).width;
    if (!letterSpacing || text.length <= 1) return base;
    return base + letterSpacing * (text.length - 1);
  }

  function drawTrackedLine(ctx, text, cx, cy, letterSpacing) {
    if (!text) return;
    if (!letterSpacing || text.length <= 1) {
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(text, cx, cy);
      return;
    }
    const total = measureTrackedWidth(ctx, text, letterSpacing);
    let x = cx - total / 2;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    for (let i = 0; i < text.length; i++) {
      const ch = text[i];
      ctx.fillText(ch, x, cy);
      x += ctx.measureText(ch).width + letterSpacing;
    }
  }

  function wrapTextLines(ctx, text, maxWidth, letterSpacing) {
    const clean = (text || '').trim();
    if (!clean) return [];
    const words = clean.split(/\s+/);
    const lines = [];
    let current = '';

    for (const word of words) {
      const candidate = current ? `${current} ${word}` : word;
      if (measureTrackedWidth(ctx, candidate, letterSpacing) <= maxWidth) {
        current = candidate;
      } else {
        if (current) lines.push(current);
        if (measureTrackedWidth(ctx, word, letterSpacing) <= maxWidth) {
          current = word;
        } else {
          // Break extremely long unbroken strings
          let chunk = '';
          for (const ch of word) {
            const next = chunk + ch;
            if (chunk && measureTrackedWidth(ctx, next, letterSpacing) > maxWidth) {
              lines.push(chunk);
              chunk = ch;
            } else {
              chunk = next;
            }
          }
          current = chunk;
        }
      }
    }
    if (current) lines.push(current);
    return lines;
  }

  function parseCssPx(value, fallback) {
    const n = parseFloat(value);
    return Number.isFinite(n) ? n : fallback;
  }

  function buildCanvasFont(cs) {
    const style = cs.fontStyle || 'normal';
    const weight = cs.fontWeight || '400';
    const size = cs.fontSize || '16px';
    const family = cs.fontFamily || 'Georgia, serif';
    return `${style} ${weight} ${size} ${family}`;
  }

  function drawShadowedLines(ctx, lines, cx, startY, lineHeight, letterSpacing, fillStyle, shadows) {
    ctx.fillStyle = fillStyle;
    const drawPass = (shadow) => {
      ctx.save();
      if (shadow) {
        ctx.shadowOffsetX = shadow.x;
        ctx.shadowOffsetY = shadow.y;
        ctx.shadowBlur = shadow.blur;
        ctx.shadowColor = shadow.color;
      } else {
        ctx.shadowColor = 'transparent';
        ctx.shadowBlur = 0;
      }
      for (let i = 0; i < lines.length; i++) {
        drawTrackedLine(ctx, lines[i], cx, startY + (i + 0.5) * lineHeight, letterSpacing);
      }
      ctx.restore();
    };

    if (!shadows || shadows.length === 0) {
      drawPass(null);
      return;
    }
    for (const shadow of shadows) {
      drawPass(shadow);
    }
  }

  async function drawGreetingCard(ctx, w, h) {
    if (!state.copy.showCopy) return;

    const cardCs = getComputedStyle(greetingCardEl);
    const padX = parseCssPx(cardCs.paddingLeft, 36);
    const padY = parseCssPx(cardCs.paddingTop, 36);
    const stageMaxW = w <= 820 ? w * 0.92 : Math.min(700, w * 0.84);
    const stagePadX = Math.max(16, Math.min(40, w * 0.04));
    const maxContentW = Math.max(180, stageMaxW - stagePadX * 2 - padX * 2);

    const isNight = state.ambiance === 'night';
    const isPaper = state.ambiance === 'paper';

    const headlineShadows = isNight
      ? [
          { x: 0, y: 3, blur: 22, color: 'rgba(0, 0, 0, 0.68)' },
          { x: 0, y: 0, blur: 22, color: 'rgba(255, 255, 255, 0.22)' },
        ]
      : state.copy.ink === 'white'
        ? [{ x: 0, y: 2, blur: 16, color: 'rgba(10, 16, 22, 0.68)' }]
        : isPaper
          ? [{ x: 0, y: 1, blur: 10, color: 'rgba(255, 255, 255, 0.9)' }]
          : [{ x: 0, y: 2, blur: 14, color: 'rgba(255, 255, 255, 0.85)' }];

    const bodyShadows = isNight
      ? [{ x: 0, y: 2, blur: 14, color: 'rgba(0, 0, 0, 0.62)' }]
      : isPaper
        ? [{ x: 0, y: 1, blur: 8, color: 'rgba(255, 255, 255, 0.82)' }]
        : [{ x: 0, y: 1, blur: 10, color: 'rgba(255, 255, 255, 0.78)' }];

    const blocks = [];

    const specs = [
      { key: 'eyebrow', el: copyEls.eyebrow, uppercase: true, shadows: bodyShadows },
      { key: 'headline', el: copyEls.headline, uppercase: false, shadows: headlineShadows },
      { key: 'divider' },
      { key: 'message', el: copyEls.message, uppercase: false, shadows: bodyShadows },
      { key: 'signature', el: copyEls.signature, uppercase: false, shadows: bodyShadows },
    ];

    const dividerCs = getComputedStyle(inkDividerEl);
    const dividerColor = dividerCs.color || '#1e4b34';
    const dividerW = Math.min(maxContentW, Math.max(150, Math.min(240, w * 0.34)));
    const dividerH = dividerW * (28 / 260);
    const dividerImg = await loadDividerImage(dividerColor);

    for (const spec of specs) {
      if (spec.key === 'divider') {
        blocks.push({
          type: 'divider',
          w: dividerW,
          h: dividerH,
          mt: parseCssPx(dividerCs.marginTop, 10),
          mb: parseCssPx(dividerCs.marginBottom, 14),
          color: dividerColor,
          img: dividerImg,
        });
        continue;
      }

      const rawText = (state.copy[spec.key] || '').trim();
      if (!rawText) continue;

      const cs = getComputedStyle(spec.el);
      const font = buildCanvasFont(cs);
      const fontSize = parseCssPx(cs.fontSize, 16);
      const rawLineHeight = cs.lineHeight === 'normal' ? fontSize * 1.2 : parseCssPx(cs.lineHeight, fontSize * 1.2);
      const letterSpacing = cs.letterSpacing === 'normal' ? 0 : parseCssPx(cs.letterSpacing, 0);
      const text = spec.uppercase ? rawText.toUpperCase() : rawText;

      ctx.save();
      ctx.font = font;
      const cssMaxW = cs.maxWidth && cs.maxWidth !== 'none' ? parseCssPx(cs.maxWidth, maxContentW) : maxContentW;
      const wrapW = Math.min(maxContentW, cssMaxW);
      const lines = wrapTextLines(ctx, text, wrapW, letterSpacing);
      let widest = 0;
      for (const line of lines) {
        widest = Math.max(widest, measureTrackedWidth(ctx, line, letterSpacing));
      }
      ctx.restore();

      blocks.push({
        type: 'text',
        font,
        color: cs.color,
        lineHeight: rawLineHeight,
        letterSpacing,
        lines,
        w: widest,
        h: lines.length * rawLineHeight,
        mt: parseCssPx(cs.marginTop, 0),
        mb: parseCssPx(cs.marginBottom, 0),
        shadows: spec.shadows,
      });
    }

    const sealStyle = state.copy.seal || 'none';
    const hasSeal = sealStyle !== 'none';
    const sealSize = 52;
    const sealMarginTop = Math.round(Math.max(14, Math.min(20, w * 0.02)));

    if (blocks.length === 0 && !hasSeal) return;

    // Collapse adjacent margins like CSS block flow
    let totalH = 0;
    let maxBlockW = 0;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (i > 0) {
        totalH += Math.max(blocks[i - 1].mb, b.mt);
      }
      totalH += b.h;
      maxBlockW = Math.max(maxBlockW, b.w);
    }
    if (hasSeal) {
      if (blocks.length > 0) totalH += sealMarginTop;
      totalH += sealSize;
      maxBlockW = Math.max(maxBlockW, sealSize);
    }

    const cx = w * 0.5;
    const cy = h * 0.49;

    // Soft .card-halo radial backdrop matching CSS tokens
    const haloRx = Math.max(120, maxBlockW * 0.5 + padX);
    const haloRy = Math.max(90, totalH * 0.5 + padY);
    const haloR = Math.max(haloRx, haloRy);
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(haloRx / haloR, haloRy / haloR);
    const halo = ctx.createRadialGradient(0, 0, 0, 0, 0, haloR);
    if (isNight) {
      halo.addColorStop(0, 'rgba(12, 16, 22, 0.42)');
      halo.addColorStop(0.52, 'rgba(12, 16, 22, 0.2)');
      halo.addColorStop(1, 'rgba(12, 16, 22, 0)');
    } else if (isPaper) {
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.62)');
      halo.addColorStop(0.52, 'rgba(255, 255, 255, 0.28)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    } else {
      halo.addColorStop(0, 'rgba(255, 255, 255, 0.72)');
      halo.addColorStop(0.52, 'rgba(255, 255, 255, 0.4)');
      halo.addColorStop(1, 'rgba(255, 255, 255, 0)');
    }
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(0, 0, haloR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Render all text and holly divider blocks centered
    let cursorY = cy - totalH * 0.5;
    for (let i = 0; i < blocks.length; i++) {
      const b = blocks[i];
      if (i > 0) {
        cursorY += Math.max(blocks[i - 1].mb, b.mt);
      }

      if (b.type === 'divider') {
        if (b.img) {
          ctx.drawImage(b.img, cx - b.w * 0.5, cursorY, b.w, b.h);
        } else {
          drawDividerFallback(ctx, cx, cursorY, b.w, b.color);
        }
      } else {
        ctx.save();
        ctx.font = b.font;
        drawShadowedLines(ctx, b.lines, cx, cursorY, b.lineHeight, b.letterSpacing, b.color, b.shadows);
        ctx.restore();
      }

      cursorY += b.h;
    }

    if (hasSeal) {
      if (blocks.length > 0) cursorY += sealMarginTop;
      drawWaxSeal(ctx, cx, cursorY + sealSize * 0.5, sealSize, sealStyle, state.copy.sealText || '');
    }
  }

  function drawWaxSeal(ctx, cx, cy, size, style, rawText) {
    const palette =
      style === 'pine'
        ? { hi: '#3b7d57', mid: '#1e4b34', lo: '#102c1e' }
        : style === 'gold'
          ? { hi: '#ebd082', mid: '#b88a32', lo: '#755317' }
          : { hi: '#d44248', mid: '#a31c24', lo: '#6c1016' };

    const r = size * 0.46;
    ctx.save();
    ctx.translate(cx, cy);
    ctx.shadowOffsetX = 0;
    ctx.shadowOffsetY = 4;
    ctx.shadowBlur = 10;
    ctx.shadowColor = 'rgba(24, 14, 10, 0.28)';

    // Organic scalloped wax perimeter
    ctx.beginPath();
    const lobes = 14;
    for (let i = 0; i <= 72; i++) {
      const a = (i / 72) * Math.PI * 2;
      const wobble = 1 + 0.045 * Math.sin(a * lobes) + 0.025 * Math.cos(a * 5);
      const px = Math.cos(a) * r * wobble;
      const py = Math.sin(a) * r * wobble;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const grad = ctx.createRadialGradient(-r * 0.28, -r * 0.3, r * 0.1, 0, 0, r * 1.1);
    grad.addColorStop(0, palette.hi);
    grad.addColorStop(0.6, palette.mid);
    grad.addColorStop(1, palette.lo);
    ctx.fillStyle = grad;
    ctx.fill();

    ctx.shadowColor = 'transparent';
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.22)';
    ctx.lineWidth = 1;
    ctx.stroke();

    // Inner stamped ring
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.72, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = 1.1;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(0, 0, r * 0.64, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(0, 0, 0, 0.2)';
    ctx.lineWidth = 0.8;
    ctx.stroke();

    // Monogram or star emblem
    const text = (rawText || '').trim().toUpperCase().slice(0, 2) || '✦';
    ctx.fillStyle = 'rgba(255, 248, 232, 0.92)';
    ctx.font = `700 ${Math.round(size * 0.28)}px ${getComputedStyle(document.documentElement).getPropertyValue('--font-serif') || 'Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.shadowOffsetY = 1;
    ctx.shadowBlur = 2;
    ctx.shadowColor = 'rgba(0, 0, 0, 0.35)';
    ctx.fillText(text, 0, 1);
    ctx.restore();
  }

  function getExportDimensions() {
    switch (state.exportRatio) {
      case '4:3':
        return { w: 1200, h: 900, isPortrait: false };
      case '1:1':
        return { w: 1000, h: 1000, isPortrait: false };
      case '9:16':
        return { w: 640, h: 1138, isPortrait: true };
      default:
        return {
          w: state.width,
          h: state.height,
          isPortrait: window.matchMedia('(max-width: 720px) and (orientation: portrait)').matches,
        };
    }
  }

  async function renderCardToCanvas() {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }

    const { w, h, isPortrait } = getExportDimensions();
    const maxDim = Math.max(w, h);
    const preferredScale = Math.max(2, window.devicePixelRatio || 1);
    const exportScale = Math.min(preferredScale, Math.max(1, 3200 / maxDim));

    const out = document.createElement('canvas');
    out.width = Math.round(w * exportScale);
    out.height = Math.round(h * exportScale);
    const ctx = out.getContext('2d');
    if (!ctx) throw new Error('Canvas 2D context unavailable');

    ctx.setTransform(exportScale, 0, 0, exportScale, 0, 0);

    // Base warm paper fill
    ctx.fillStyle = state.ambiance === 'night' ? '#0c1018' : '#efe5cf';
    ctx.fillRect(0, 0, w, h);

    // 1. Watercolor background artwork with ambiance CSS filter
    const backdropImg = await getActiveBackdropImage(isPortrait);
    if (backdropImg) {
      ctx.save();
      if ('filter' in ctx) {
        ctx.filter = getBackdropFilter(state.ambiance);
      }
      drawCoverImage(ctx, backdropImg, w, h);
      ctx.restore();
    }

    // 2. Subtle paper grain & ambiance wash
    drawPaperGrain(ctx, w, h);
    drawAmbianceWash(ctx, w, h, state.ambiance);

    // 3. Snowflakes layer (cover-scaled if exporting a custom aspect ratio)
    if (state.snow !== 'off') {
      drawCoverImage(ctx, snowCanvas, w, h);
    }

    // 4. Centered greeting text + halo + holly divider + wax seal (always unshifted)
    await drawGreetingCard(ctx, w, h);

    // 5. Crisp vector-rendered string lights around all edges
    const customGeom = state.exportRatio === 'auto' ? null : computeLightsGeometry(w, h);
    const wirePaths = customGeom ? customGeom.wirePaths : state.wirePaths;
    const clips = customGeom ? customGeom.clips : state.clips;
    const bulbs = customGeom ? customGeom.bulbs : state.bulbs;

    drawWires(ctx, wirePaths, clips);
    for (const bulb of bulbs) {
      const { color, brightness } = getBulbAppearance(bulb, state.time);
      const calmBulb = { ...bulb, currentSwing: 0, flare: 0 };
      drawBulb(ctx, calmBulb, color, brightness, state.ambiance);
    }

    return out;
  }

  function triggerBlobDownload(blob, filename) {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1500);
  }

  async function canvasToPngBlob(canvas) {
    if (canvas.toBlob) {
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      if (blob) return blob;
    }
    const dataUrl = canvas.toDataURL('image/png');
    const res = await fetch(dataUrl);
    return res.blob();
  }

  let exporting = false;
  async function downloadCard() {
    if (exporting) return;
    exporting = true;
    setDownloadButtonState('busy', 'Saving…');

    try {
      const canvas = await renderCardToCanvas();
      const blob = await canvasToPngBlob(canvas);
      const filename = buildDownloadFilename();
      triggerBlobDownload(blob, filename);

      setDownloadButtonState('saved', 'Saved!');
      showToast(`Downloaded ${filename}`);
      setTimeout(() => {
        setDownloadButtonState('idle', 'Download');
      }, 1800);
    } catch (err) {
      console.error('Christmas card export failed:', err);
      const isSecurityErr = err && (err.name === 'SecurityError' || /tainted/i.test(String(err.message)));
      showToast(
        isSecurityErr
          ? 'Please serve the page over HTTP/HTTPS to download.'
          : 'Could not export card image. Please try again.',
        true
      );
      setDownloadButtonState('idle', 'Retry');
      setTimeout(() => {
        setDownloadButtonState('idle', 'Download');
      }, 2200);
    } finally {
      exporting = false;
    }
  }

  downloadBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      downloadCard();
    });
  });

  // ============================================================
  // Shareable Configured Card URLs
  // ============================================================

  function toBase64Url(str) {
    const bytes = new TextEncoder().encode(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) {
      bin += String.fromCharCode(bytes[i]);
    }
    return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }

  function fromBase64Url(b64) {
    const padded = b64.replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((b64.length + 3) % 4);
    const bin = atob(padded);
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) {
      bytes[i] = bin.charCodeAt(i);
    }
    return new TextDecoder().decode(bytes);
  }

  function buildShareUrl() {
    const payload = {
      p: state.pattern,
      a: state.ambiance,
      s: Number(state.speed.toFixed(1)),
      w: state.snow,
      c: {
        e: state.copy.eyebrow,
        h: state.copy.headline,
        m: state.copy.message,
        g: state.copy.signature,
        v: state.copy.showCopy ? 1 : 0,
        f: state.copy.font,
        z: state.copy.size,
        i: state.copy.ink,
        l: state.copy.seal || 'none',
        t: state.copy.sealText || '',
      },
    };
    const encoded = toBase64Url(JSON.stringify(payload));
    const url = new URL(window.location.href);
    url.search = '';
    url.hash = `c=${encoded}`;
    return url.toString();
  }

  function loadFromUrl() {
    try {
      const hash = window.location.hash || '';
      const search = new URLSearchParams(window.location.search);
      let token = '';
      if (hash.startsWith('#c=')) {
        token = hash.slice(3);
      } else if (search.has('c')) {
        token = search.get('c') || '';
      }
      if (!token) return false;

      const data = JSON.parse(fromBase64Url(token));
      if (!data || typeof data !== 'object') return false;

      if (['multicolor', 'classic', 'chase', 'wave', 'twinkle'].includes(data.p)) state.pattern = data.p;
      if (['paper', 'dusk', 'night'].includes(data.a)) state.ambiance = data.a;
      if (['off', 'gentle', 'flurry'].includes(data.w)) state.snow = data.w;
      if (typeof data.s === 'number' && data.s >= 0.4 && data.s <= 2.4) state.speed = data.s;

      if (data.c && typeof data.c === 'object') {
        const c = data.c;
        if (typeof c.e === 'string') state.copy.eyebrow = c.e.slice(0, fieldLimits.eyebrow);
        if (typeof c.h === 'string') state.copy.headline = c.h.slice(0, fieldLimits.headline);
        if (typeof c.m === 'string') state.copy.message = c.m.slice(0, fieldLimits.message);
        if (typeof c.g === 'string') state.copy.signature = c.g.slice(0, fieldLimits.signature);
        if (c.v === 0 || c.v === 1) state.copy.showCopy = Boolean(c.v);
        if (['script', 'serif', 'italic'].includes(c.f)) state.copy.font = c.f;
        if (['sm', 'md', 'lg'].includes(c.z)) state.copy.size = c.z;
        if (['auto', 'crimson', 'pine', 'charcoal', 'navy', 'white'].includes(c.i)) state.copy.ink = c.i;
        if (['none', 'crimson', 'pine', 'gold'].includes(c.l)) state.copy.seal = c.l;
        if (typeof c.t === 'string') state.copy.sealText = c.t.toUpperCase().slice(0, 2);
        state.activePreset = '';
      }
      state.isSharedView = true;
      return true;
    } catch {
      return false;
    }
  }

  async function shareCard() {
    const url = buildShareUrl();
    const title = state.copy.headline || 'Merry Christmas';
    const text = state.copy.message
      ? `${title} — ${state.copy.message}`
      : `${title} — Open your animated Christmas card`;

    if (navigator.share) {
      try {
        await navigator.share({ title, text, url });
        showToast('Card shared!');
        return;
      } catch (err) {
        if (err && err.name === 'AbortError') return;
      }
    }

    try {
      await navigator.clipboard.writeText(url);
      showToast('Share link copied to clipboard!');
    } catch {
      window.location.hash = new URL(url).hash;
      showToast('Share link ready in address bar!');
    }
  }

  shareBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      shareCard();
    });
  });

  // ============================================================
  // Gentle Web Audio Holiday Music-Box Chime (Off by Default)
  // ============================================================

  let audioCtx = null;
  let chimeTimer = null;
  let chimeStep = 0;

  // "We Wish You a Merry Christmas" gentle celesta melody (MIDI note, duration in beats)
  const CHIME_MELODY = [
    [62, 1], [67, 1], [67, 0.5], [69, 0.5], [67, 0.5], [66, 0.5],
    [64, 1], [64, 1], [64, 1],
    [69, 1], [69, 0.5], [71, 0.5], [69, 0.5], [67, 0.5],
    [66, 1], [62, 1], [62, 1],
    [71, 1], [71, 0.5], [72, 0.5], [71, 0.5], [69, 0.5],
    [67, 1], [64, 1], [62, 0.5], [62, 0.5],
    [64, 1], [69, 1], [66, 1],
    [67, 2.2],
  ];

  function midiToFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function playChimeNote(midi, durSec) {
    if (!audioCtx || audioCtx.state !== 'running') return;
    const now = audioCtx.currentTime;
    const osc1 = audioCtx.createOscillator();
    const osc2 = audioCtx.createOscillator();
    const filter = audioCtx.createBiquadFilter();
    const gain = audioCtx.createGain();

    const freq = midiToFreq(midi);
    osc1.type = 'sine';
    osc1.frequency.setValueAtTime(freq, now);
    osc2.type = 'triangle';
    osc2.frequency.setValueAtTime(freq * 2, now);

    filter.type = 'lowpass';
    filter.frequency.setValueAtTime(2400, now);

    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(0.055, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + Math.max(0.45, durSec * 1.45));

    osc1.connect(filter);
    osc2.connect(filter);
    filter.connect(gain);
    gain.connect(audioCtx.destination);

    osc1.start(now);
    osc2.start(now);
    const stopAt = now + Math.max(0.5, durSec * 1.5);
    osc1.stop(stopAt);
    osc2.stop(stopAt);
  }

  function scheduleNextChime() {
    if (!state.musicPlaying) return;
    const [midi, beats] = CHIME_MELODY[chimeStep % CHIME_MELODY.length];
    const beatSec = 0.44;
    const durSec = beats * beatSec;
    playChimeNote(midi, durSec);
    chimeStep = (chimeStep + 1) % CHIME_MELODY.length;
    chimeTimer = setTimeout(scheduleNextChime, durSec * 1000);
  }

  async function toggleMusic() {
    if (state.musicPlaying) {
      state.musicPlaying = false;
      if (chimeTimer) clearTimeout(chimeTimer);
      chimeTimer = null;
      applyUI();
      return;
    }

    const AudioCtor = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtor) {
      showToast('Audio not supported in this browser.', true);
      return;
    }
    if (!audioCtx) audioCtx = new AudioCtor();
    if (audioCtx.state === 'suspended') {
      await audioCtx.resume();
    }

    state.musicPlaying = true;
    chimeStep = 0;
    applyUI();
    scheduleNextChime();
  }

  if (musicToggleBtn) {
    musicToggleBtn.addEventListener('click', () => {
      toggleMusic();
    });
  }

  // Pointer interaction for swinging/flaring bulbs + gentle tap ripple
  function triggerBulbRipple(cx, cy) {
    for (const bulb of state.bulbs) {
      const dist = Math.hypot(bulb.x - cx, bulb.y - cy);
      if (dist < 180) {
        const strength = 1 - dist / 180;
        const dir = cx > bulb.x ? -1 : 1;
        bulb.angularVel += dir * strength * 3.4;
        bulb.flare = Math.min(1, bulb.flare + strength * 0.95);
      }
    }
  }

  window.addEventListener(
    'pointermove',
    (e) => {
      state.pointer.x = e.clientX;
      state.pointer.y = e.clientY;
      state.pointer.active = true;
    },
    { passive: true }
  );

  window.addEventListener(
    'pointerdown',
    (e) => {
      state.pointer.x = e.clientX;
      state.pointer.y = e.clientY;
      state.pointer.active = true;
      if (!e.target.closest('button, input, textarea, [contenteditable="true"], .editor-drawer, .lights-popover')) {
        triggerBulbRipple(e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  window.addEventListener('pointerleave', () => {
    state.pointer.active = false;
  });

  let resizeRaf = null;
  window.addEventListener('resize', () => {
    if (resizeRaf) cancelAnimationFrame(resizeRaf);
    resizeRaf = requestAnimationFrame(() => {
      resize();
      resizeRaf = null;
    });
  });

  // Boot
  loadState();
  const openedShared = loadFromUrl();
  applyCopy();
  applyUI();
  resize();
  if (openedShared) {
    setTimeout(() => showToast('Viewing a shared Christmas card'), 450);
  }
  requestAnimationFrame(frame);
})();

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
  const zenHideBtn = document.getElementById('zen-hide-btn');
  const zenRestoreBtn = document.getElementById('zen-restore-btn');

  // Non-blocking Greeting Studio Drawer
  const editCopyBtn = document.getElementById('edit-copy-btn');
  const editorDrawer = document.getElementById('editor-drawer');
  const closeEditorBtn = document.getElementById('close-editor-btn');
  const doneEditorBtn = document.getElementById('done-editor-btn');
  const resetCopyBtn = document.getElementById('reset-copy-btn');
  const copyTextBtn = document.getElementById('copy-text-btn');
  const saveBadge = document.getElementById('save-badge');
  const presetBtns = Array.from(document.querySelectorAll('.preset-chip[data-preset]'));
  const fontBtns = Array.from(document.querySelectorAll('.font-btn[data-font]'));
  const sizeBtns = Array.from(document.querySelectorAll('.size-btn[data-size]'));
  const swatchBtns = Array.from(document.querySelectorAll('.swatch-btn[data-ink]'));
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
    playing: true,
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
  };

  // Safe localStorage persistence
  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      const saved = JSON.parse(raw);
      if (saved.pattern) state.pattern = saved.pattern;
      if (saved.ambiance) state.ambiance = saved.ambiance;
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

  // Build festooned string lights around all 4 edges (preserved untouched)
  function buildLightsGeometry() {
    const w = state.width;
    const h = state.height;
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

    state.bulbs = bulbs;
    state.wirePaths = wirePaths;
    state.clips = clips;
  }

  function buildSnowflakes() {
    const count = Math.min(54, Math.max(22, Math.round((state.width * state.height) / 28000)));
    state.snowflakes = Array.from({ length: count }, (_, i) => ({
      x: Math.random() * state.width,
      y: Math.random() * state.height,
      r: 1.4 + seeded(i * 3.7) * 3.1,
      vy: 14 + seeded(i * 5.1) * 26,
      vx: -8 + seeded(i * 7.3) * 16,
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

  function drawWires(ctx) {
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';

    ctx.beginPath();
    for (const seg of state.wirePaths) {
      ctx.moveTo(seg.ax, seg.ay + 3.2);
      ctx.quadraticCurveTo(seg.cx, seg.cy + 3.2, seg.bx, seg.by + 3.2);
    }
    ctx.strokeStyle = 'rgba(18, 12, 8, 0.26)';
    ctx.lineWidth = 4.6;
    ctx.stroke();

    ctx.beginPath();
    for (const seg of state.wirePaths) {
      ctx.moveTo(seg.ax, seg.ay);
      ctx.quadraticCurveTo(seg.cx, seg.cy, seg.bx, seg.by);
    }
    ctx.strokeStyle = '#182b1e';
    ctx.lineWidth = 3.2;
    ctx.stroke();

    ctx.beginPath();
    for (const seg of state.wirePaths) {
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

    for (const clip of state.clips) {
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

  // ============================================================
  // Live Greeting Studio & Direct Inline Editing
  // ============================================================

  editCopyBtn.addEventListener('click', () => {
    setEditorOpen(editorDrawer.hidden);
  });

  closeEditorBtn.addEventListener('click', () => setEditorOpen(false));
  doneEditorBtn.addEventListener('click', () => setEditorOpen(false));

  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (!lightsPopover.hidden) setLightsPopoverOpen(false);
      else if (!editorDrawer.hidden) setEditorOpen(false);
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

  // Pointer interaction for swinging/flaring bulbs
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
  applyCopy();
  applyUI();
  resize();
  requestAnimationFrame(frame);
})();

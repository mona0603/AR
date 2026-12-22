'use strict';

/* =====================================================================
   1. DATOS
   ========================================================================== */
// La clave es PAIS|CIUDAD, igual que la envía world.js
const videoMap = {
  'MEXICO|GDL':  'resources/videos/gdl.mp4',
  'MEXICO|CDMX': 'resources/videos/cdmx.mp4',
  'MEXICO|MTY':  'resources/videos/mty.mp4',
  'CANADA|VAN':  'resources/videos/vancouver.mp4',
  'CANADA|TO':   'resources/videos/toronto.mp4',
  'USA|NY':      'resources/videos/ny.mp4',
  'USA|LA':      'resources/videos/la.mp4',
  'USA|KSC':     'resources/videos/ksc.mp4'
};

const effectNames = {
  blur:       'Blur',
  pixel:      'Pixelate',
  saturation: 'Saturation',
  thermal:    'Thermal',
  pastel:     'Pastel'
};

// Efectos que solo necesitan un filtro CSS
const effectCss = {
  blur:       'blur(6px)',
  saturation: 'saturate(1.8)'
};

// Valores del filtro pastel (cambian con los controles)
const pastelValues = { saturate: 0.75, brightness: 1.25, contrast: 0.95 };

const pastelSliders = [
  { key: 'saturate',   label: 'Saturate',   min: 0,   max: 2 },
  { key: 'brightness', label: 'Brightness', min: 0.5, max: 2 },
  { key: 'contrast',   label: 'Contrast',   min: 0.5, max: 2 }
];

let currentEffect = null;
let mainVideo     = null;

/* =====================================================================
   2. PALETA TÉRMICA (Iron / FLIR)
   ========================================================================== */
// Tabla de 256 colores interpolados a partir de los colores clave
const IRON_PALETTE = (() => {
  const keys = [
    [0, 0, 0],      [28, 0, 51],     [56, 0, 102],    [84, 0, 153],
    [100, 0, 190],  [110, 0, 170],   [130, 0, 140],   [155, 0, 90],
    [175, 0, 40],   [195, 0, 5],     [215, 15, 0],    [232, 55, 0],
    [244, 110, 0],  [252, 160, 0],   [255, 200, 10],  [255, 228, 60],
    [255, 245, 140], [255, 252, 210], [255, 255, 255]
  ];
  const lut = new Uint8Array(256 * 3);
  const n   = keys.length - 1;

  for (let i = 0; i < 256; i++) {
    const t    = (i / 255) * n;
    const lo   = Math.floor(t);
    const hi   = Math.min(lo + 1, n);
    const frac = t - lo;

    for (let c = 0; c < 3; c++) {
      lut[i * 3 + c] = Math.round(keys[lo][c] + frac * (keys[hi][c] - keys[lo][c]));
    }
  }
  return lut;
})();

/* =====================================================================
   3. FILTRO PASTEL
   ========================================================================== */
function buildPastelFilter() {
  const { saturate, brightness, contrast } = pastelValues;
  return `saturate(${saturate}) brightness(${brightness}) contrast(${contrast}) hue-rotate(10deg)`;
}

function showPastelPanel() {
  if (document.getElementById('pastel-panel')) return;

  const panel = document.createElement('div');
  panel.id = 'pastel-panel';

  pastelSliders.forEach(({ key, label, min, max }) => {
    const row = document.createElement('div');
    row.className = 'pastel-row';

    const lbl = document.createElement('span');
    lbl.textContent = label;

    const input = document.createElement('input');
    Object.assign(input, { type: 'range', min, max, step: 0.01 });
    input.value = pastelValues[key];   // se asigna después de min y max

    input.addEventListener('input', () => {
      pastelValues[key] = parseFloat(input.value);
      mainVideo.style.filter = buildPastelFilter();
    });

    row.append(lbl, input);
    panel.appendChild(row);
  });

  document.querySelector('.video-play').appendChild(panel);
}

function hidePastelPanel() {
  document.getElementById('pastel-panel')?.remove();
}

/* =====================================================================
   4. EFECTOS CON CANVAS
   ========================================================================== */
// Oculta el video y dibuja cada cuadro en un canvas con la función draw
function createEffectCanvas(wrapper, draw) {
  mainVideo.style.display = 'none';

  const canvas  = document.createElement('canvas');
  canvas.width  = 720;
  canvas.height = 1280;
  canvas.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';
  const ctx = canvas.getContext('2d');

  let rafId = null;

  // El ciclo sigue activo aunque el video se pause, para poder reanudar
  const loop = () => {
    if (!mainVideo.paused && !mainVideo.ended) draw(ctx, canvas);
    rafId = requestAnimationFrame(loop);
  };
  loop();

  canvas._cleanup = () => {
    cancelAnimationFrame(rafId);
    mainVideo.style.display = '';
  };

  wrapper.appendChild(canvas);
}

// Térmico: procesa en baja resolución y cambia el brillo por color
function createThermalCanvas(wrapper) {
  const off = document.createElement('canvas');
  off.width  = 180;
  off.height = 320;
  const offCtx = off.getContext('2d', { willReadFrequently: true });

  createEffectCanvas(wrapper, (ctx, canvas) => {
    offCtx.drawImage(mainVideo, 0, 0, off.width, off.height);
    const imgData = offCtx.getImageData(0, 0, off.width, off.height);
    const px      = imgData.data;

    for (let i = 0; i < px.length; i += 4) {
      const lum = (px[i] * 76 + px[i + 1] * 150 + px[i + 2] * 29) >> 8;
      px[i]     = IRON_PALETTE[lum * 3];
      px[i + 1] = IRON_PALETTE[lum * 3 + 1];
      px[i + 2] = IRON_PALETTE[lum * 3 + 2];
    }

    offCtx.putImageData(imgData, 0, 0);
    ctx.imageSmoothingQuality = 'medium';
    ctx.drawImage(off, 0, 0, canvas.width, canvas.height);
  });
}

// Pixeleado: reduce el cuadro y lo amplía sin suavizado
function createPixelCanvas(wrapper) {
  createEffectCanvas(wrapper, (ctx, canvas) => {
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(mainVideo, 0, 0, 45, 80);
    ctx.drawImage(canvas, 0, 0, 45, 80, 0, 0, canvas.width, canvas.height);
  });
}

/* =====================================================================
   5. APLICAR FILTROS
   ========================================================================== */
// Quita el filtro anterior y aplica el nuevo
function applyEffect(effect) {
  const wrapper = document.getElementById('video-wrapper');

  const prevCanvas = wrapper.querySelector('canvas');
  prevCanvas?._cleanup?.();
  prevCanvas?.remove();

  mainVideo.style.filter = 'none';
  hidePastelPanel();

  if (effect === 'thermal') { createThermalCanvas(wrapper); return; }
  if (effect === 'pixel')   { createPixelCanvas(wrapper);   return; }

  if (effect === 'pastel') {
    mainVideo.style.filter = buildPastelFilter();
    showPastelPanel();
    return;
  }

  mainVideo.style.filter = effectCss[effect] || 'none';
}

// Con pastel no se muestra: el panel ocupa el mismo lugar
function setFilterLabel(effect) {
  const label = document.getElementById('filters-name');
  if (!label) return;
  label.textContent   = effect ? effectNames[effect] : '';
  label.style.display = effect && effect !== 'pastel' ? 'block' : 'none';
}

function markActiveBtn(effect) {
  document.querySelectorAll('.vcb[data-effect]').forEach(btn => {
    btn.classList.toggle('vcb--active', btn.dataset.effect === effect);
  });
}

// Tocar el filtro activo lo desactiva
function selectEffect(effect) {
  currentEffect = currentEffect === effect ? null : effect;
  applyEffect(currentEffect);
  setFilterLabel(currentEffect);
  markActiveBtn(currentEffect);
}

/* =====================================================================
   6. INTERFAZ E INICIALIZACIÓN
   ========================================================================== */
function showWarning() {
  document.querySelector('.video-play').style.display = 'none';
  document.getElementById('video-warning').style.display = '';
}

function renderVideo(src) {
  mainVideo = document.createElement('video');
  Object.assign(mainVideo, { autoplay: true, playsInline: true, muted: true, loop: true });
  mainVideo.style.cssText = 'width:100%;height:100%;object-fit:cover;display:block;';

  const source = document.createElement('source');
  source.src  = src;
  source.type = 'video/mp4';

  mainVideo.appendChild(source);
  document.getElementById('video-wrapper').appendChild(mainVideo);
  mainVideo.load();
  mainVideo.play().catch(() => {});
}

function initSidebar() {
  const menu = document.getElementById('vc-menu');
  document.getElementById('sidebar-toggle')
    .addEventListener('click', () => menu.classList.toggle('open'));

  document.querySelectorAll('.vcb[data-effect]').forEach(btn => {
    btn.addEventListener('click', () => selectEffect(btn.dataset.effect));
  });
}

// Lee ?pais=...&ciudad=... y carga el video correspondiente
function init() {
  const params = new URLSearchParams(window.location.search);
  const src    = videoMap[`${params.get('pais')}|${params.get('ciudad')}`];

  if (!src) { showWarning(); return; }

  renderVideo(src);
  initSidebar();
}

init();
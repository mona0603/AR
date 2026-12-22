/* =====================================================================
   1. SONIDOS
   ========================================================================== */
const bgMusic  = new Audio('resources/sfx/bg_music.wav');
const sfxClick = new Audio('resources/sfx/6.wav');

bgMusic.loop   = true;
bgMusic.volume = 0.1;

// Exponer para que menu.js pueda pausar/reanudar
window.bgMusic = bgMusic;

/* =====================================================================
   2. PREFERENCIAS
   ========================================================================== */
// En las páginas sin menu.js, lee la preferencia guardada.
// Si menu.js ya definió la función, se conserva la suya
window.isSfxOn ??= () => localStorage.getItem('audio_sfx') !== '0';

/* =====================================================================
   3. MÚSICA DE FONDO
   ========================================================================== */
// Arranca en la primera interacción respetando la preferencia guardada
function startMusic() {
  const musicOn = localStorage.getItem('audio_music') !== '0';
  if (musicOn) bgMusic.play()?.catch(() => {});
}

document.addEventListener('click',    startMusic, { once: true });
document.addEventListener('touchend', startMusic, { once: true });

/* =====================================================================
   4. SONIDO DE BOTONES
   ========================================================================== */
document.addEventListener('click', e => {
  if (!e.target.closest('[data-sfx]')) return;
  if (!window.isSfxOn()) return;   // respeta el interruptor

  sfxClick.currentTime = 0;        // reinicia si se pulsa rápido
  sfxClick.play()?.catch(() => {});
}, true);                          // capture: funciona en todos los elementos
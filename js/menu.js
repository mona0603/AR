// ============================================================
//  1. ELEMENTOS DEL DOM
// ============================================================
const menuBtn    = document.getElementById('menuBtn');
const menuExpand = document.getElementById('menuExpand');
const closeMenu  = document.getElementById('closeMenu');
const overlay    = document.getElementById('overlay');

// ============================================================
//  2. MENÚ: ABRIR / CERRAR
// ============================================================

// Muestra u oculta el panel y el fondo oscuro
function setMenu(isOpen) {
  menuExpand.classList.toggle('active', isOpen);
  overlay.classList.toggle('active', isOpen);
}

function openMenu() {
  setMenu(true);
}
function closeMenuFn() {
  setMenu(false);
}

// ============================================================
//  3. AUDIO: ESTADO Y PREFERENCIAS
// ============================================================

// Estado inicial: ambos encendidos
const audioState = {
  sfx:   true,
  music: true,
};

// Iconos de cada interruptor según su estado
const AUDIO_ICONS = {
  sfx:   { on: 'music_note', off: 'music_off' },
  music: { on: 'volume_up',  off: 'volume_off' },
};

// Sincroniza la interfaz y la música con el estado, y lo guarda
function applyToggle(key) {
  const isOn = audioState[key];
  const btn  = document.getElementById(`${key}Btn`);
  const icon = document.getElementById(`${key}-icon`);

  btn.classList.toggle('on', isOn);
  icon.textContent = isOn ? AUDIO_ICONS[key].on : AUDIO_ICONS[key].off;

  // Pausa o reanuda la música de fondo (si ya existe)
  if (key === 'music' && window.bgMusic) {
    if (isOn) {
      // El navegador puede bloquear la reproducción automática
      window.bgMusic.play()?.catch(() => {});
    } else {
      window.bgMusic.pause();
    }
  }

  // Guarda la preferencia en localStorage
  localStorage.setItem(`audio_${key}`, isOn ? '1' : '0');
}

// Invierte el estado de 'sfx' o 'music'
function toggleAudio(key) {
  audioState[key] = !audioState[key];
  applyToggle(key);
}

// Restaura las preferencias guardadas al cargar la página
Object.keys(audioState).forEach(key => {
  if (localStorage.getItem(`audio_${key}`) === '0') audioState[key] = false;
  applyToggle(key);
});

// ============================================================
//  4. EVENTOS
// ============================================================

// Menú
menuBtn.addEventListener('click', openMenu);
closeMenu.addEventListener('click', closeMenuFn);
overlay.addEventListener('click', closeMenuFn);   // cerrar al tocar fuera

// Interruptores de audio
document.getElementById('sfxBtn').addEventListener('click', () => toggleAudio('sfx'));
document.getElementById('musicBtn').addEventListener('click', () => toggleAudio('music'));


// ============================================================
//  5. FUNCIONES GLOBALES (para dns.js, audio.js, etc.)
//  Uso: if (window.isSfxOn()) new Audio('sounds/gol.wav').play();
// ============================================================
window.isSfxOn   = () => audioState.sfx;
window.isMusicOn = () => audioState.music;
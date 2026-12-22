'use strict';
// ============================================================
//  1. DATOS
// ============================================================

// Goles necesarios para desbloquear cada país
const GOAL_THRESHOLDS = { USA: 100, CANADA: 200 };

// Ciudades disponibles por país
const countryOptions = {
  MEXICO: [
    { nombre: 'GDL',  img: 'resources/UI/tequila.png' },
    { nombre: 'CDMX', img: 'resources/UI/tacos.png' },
    { nombre: 'MTY',  img: 'resources/UI/montana.png' }
  ],
  CANADA: [
    { nombre: 'VAN', img: 'resources/UI/hoja-seca.png' },
    { nombre: 'TO',  img: 'resources/UI/fuente.png' }
  ],
  USA: [
    { nombre: 'NY',  img: 'resources/UI/estatua-de-la-libertad.png' },
    { nombre: 'LA',  img: 'resources/UI/estrella-de-hollywood.png' },
    { nombre: 'KSC', img: 'resources/UI/tostar.png' }
  ]
};

// Color del encabezado según el país
const countryColors = {
  MEXICO: 'linear-gradient(180deg, #8bd636, #7cc057)',
  USA:    'linear-gradient(180deg, #3646d6, #5784c0)',
  CANADA: 'linear-gradient(180deg, #d63636, #c06c57)'
};


// ============================================================
//  2. COMPONENTES A-FRAME
// ============================================================

// Coloca un elemento sobre el globo a partir de latitud y longitud
AFRAME.registerComponent('geo-position', {
  schema: {
    lat:   { type: 'number' },
    lon:   { type: 'number' },
    radio: { type: 'number' }
  },
  update() {
    const lat = THREE.MathUtils.degToRad(this.data.lat);
    const lon = THREE.MathUtils.degToRad(this.data.lon);
    const r   = this.data.radio;

    this.el.setAttribute('position', {
      x: r * Math.cos(lat) * Math.sin(lon),
      y: r * Math.sin(lat),
      z: r * Math.cos(lat) * Math.cos(lon)
    });
    this.el.object3D.lookAt(0, 0, 0);
    this.el.object3D.rotateX(Math.PI);
  }
});

// Abre el menú del país al hacer clic
AFRAME.registerComponent('pais', {
  schema: { nombre: { type: 'string' } },
  init() {
    this.el.addEventListener('click', () => mostrarMenuPais(this.data.nombre));
  }
});

// Rota el globo al arrastrar con el dedo
AFRAME.registerComponent('touch-rotate', {
  init() {
    this.dragging = false;
    this.moved    = false;
    this.startX = this.startY = 0;
    this.prevX  = this.prevY  = 0;

    window.addEventListener('touchstart', e => {
      const { clientX, clientY } = e.touches[0];
      window._touchMoved = false;
      this.dragging = true;
      this.moved    = false;
      this.startX = this.prevX = clientX;
      this.startY = this.prevY = clientY;
    }, { passive: true });

    window.addEventListener('touchmove', e => {
      if (!this.dragging) return;
      const { clientX, clientY } = e.touches[0];

      // Más de 5 px se considera arrastre y no toque
      if (Math.hypot(clientX - this.startX, clientY - this.startY) > 5) {
        this.moved = true;
      }
      if (this.moved) {
        window._touchMoved = true;
        this.el.object3D.rotation.y += (clientX - this.prevX) * 0.005;
        this.el.object3D.rotation.x += (clientY - this.prevY) * 0.005;
      }
      this.prevX = clientX;
      this.prevY = clientY;
    }, { passive: true });

    window.addEventListener('touchend', () => { this.dragging = false; });
  }
});


// ============================================================
//  3. INTERFAZ
// ============================================================

// Un país está bloqueado si requiere goles y aún no se ha liberado
function estaBloqueado(pais) {
  if (!GOAL_THRESHOLDS[pais]) return false;
  return !localStorage.getItem(`unlocked_${pais}`);
}

// Abre la página de video de la ciudad elegida
function mostrarMensaje(pais, ciudad) {
  window.location.href = `video.html?pais=${encodeURIComponent(pais)}&ciudad=${encodeURIComponent(ciudad)}`;
}

// Cierra mensajes y cartas, y reinicia el panel del país
function cerrarTodo() {
  const wrapperMsg = document.querySelector('.wrapper-msg');
  if (wrapperMsg) wrapperMsg.style.display = 'none';

  const cardStack = document.querySelector('.card-stack');
  if (cardStack) cardStack.style.display = 'none';
  document.querySelector('.worldinfo')?.classList.remove('active');

  const cityBtns = document.getElementById('city-btns');
  cityBtns.style.display = 'none';
  cityBtns.innerHTML = '';

  document.querySelector('.ui-country').textContent = '';
  document.getElementById('country-name').style.display = 'flex';
  document.querySelector('.ui-wrap-title').style.background = countryColors.MEXICO;
}

function resetUI() {
  cerrarTodo();
}

// Muestra las ciudades del país, o el aviso si está bloqueado
function mostrarMenuPais(pais) {
  cerrarTodo();
  if (estaBloqueado(pais)) {
    mostrarMensajeBloqueado(pais);
    return;
  }

  const gradient = countryColors[pais] || '';
  document.querySelector('.ui-country').textContent = pais;
  document.querySelector('.ui-wrap-title').style.background = gradient;
  document.getElementById('country-name').style.display = 'none';

  const cityBtns = document.getElementById('city-btns');
  cityBtns.style.display = 'flex';

  (countryOptions[pais] || []).forEach(({ nombre, img }) => {
    const div = document.createElement('div');
    div.className = 'city-name';
    div.setAttribute('data-sfx', '');
    div.innerHTML = `
      <img src="${img}" alt="${nombre}" style="background: ${gradient};">
      <span>${nombre}</span>
    `;
    div.onclick = () => mostrarMensaje(pais, nombre);
    cityBtns.appendChild(div);
  });
}


// ============================================================
//  4. INICIALIZACIÓN
// ============================================================
document.addEventListener('DOMContentLoaded', () => {

  // --- Mensaje de país bloqueado ---
  const wrapperMsg = document.querySelector('.wrapper-msg');
  const msgTitle   = document.getElementById('msg-title');
  const msgText    = document.getElementById('msg-text');

  window.mostrarMensajeBloqueado = function (pais) {
    cerrarTodo();
    const goles  = parseInt(localStorage.getItem('totalGoals') || '0', 10);
    const faltan = GOAL_THRESHOLDS[pais] - goles;
    msgTitle.textContent = pais;
    msgText.textContent  = `Score ${faltan} more goal${faltan !== 1 ? 's' : ''} to unlock ${pais}`;
    wrapperMsg.style.display = 'block';
  };

  window.ocultarMessage = function () {
    wrapperMsg.style.display = 'none';
  };

  // --- Botones ---
  document.getElementById('hide').onclick          = ocultarMessage;
  document.getElementById('msg-btn').onclick       = () => { window.location.href = 'dns.html'; };
  document.getElementById('country-close').onclick = resetUI;

  // --- Contador de goles ---
  const goalEl = document.getElementById('goal-count');
  if (goalEl) goalEl.textContent = localStorage.getItem('totalGoals') || '0';

  // --- Al perder el marcador se reinicia la interfaz ---
  document.querySelector('[mindar-image-target]').addEventListener('targetLost', resetUI);

  // --- Cartas de información ---
  const worldinfoBtn = document.querySelector('.worldinfo');
  const cardStack    = document.querySelector('.card-stack');
  const cards        = document.querySelectorAll('.card');
  const cardCountry  = ['MEXICO', 'USA', 'CANADA'];  // mismo orden que en el HTML

  function actualizarOverlays() {
    cards.forEach((card, i) => {
      const overlay = card.querySelector('.card-overlay');
      if (!overlay) return;
      overlay.style.display = estaBloqueado(cardCountry[i]) ? 'flex' : 'none';
    });
  }

  worldinfoBtn.addEventListener('click', () => {
    const visible = cardStack.style.display === 'block';
    if (!visible) cerrarTodo();
    worldinfoBtn.classList.toggle('active', !visible);
    if (visible) {
      cardStack.style.display = 'none';
    } else {
      actualizarOverlays();
      cardStack.style.display = 'block';
    }
  });

  cardStack.style.display = 'none';
});


// ============================================================
//  5. TOQUE SOBRE LOS PAÍSES (raycaster)
// ============================================================
document.addEventListener('touchend', e => {
  if (window._touchMoved) return;   // fue un arrastre

  // Posición del toque en coordenadas de -1 a 1
  const touch = e.changedTouches[0];
  const x =  (touch.clientX / window.innerWidth)  * 2 - 1;
  const y = -(touch.clientY / window.innerHeight) * 2 + 1;

  const camera = document.querySelector('a-camera').getObject3D('camera');
  const raycaster = new THREE.Raycaster();
  raycaster.setFromCamera({ x, y }, camera);

  const clickables = Array.from(document.querySelectorAll('.clickable'))
    .map(el => el.object3D)
    .filter(Boolean);

  const intersects = raycaster.intersectObjects(clickables, true);
  if (intersects.length === 0) return;

  // Sube en la jerarquía hasta encontrar el elemento de A-Frame
  let obj = intersects[0].object;
  while (obj && !obj.el) obj = obj.parent;

  const nombre = obj?.el.getAttribute('pais')?.nombre;
  if (nombre) mostrarMenuPais(nombre);
});
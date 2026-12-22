'use strict';

/* =====================================================================
   1. CONFIGURACIÓN
   ========================================================================== */
// Disparo
const SHOOT_SPEED    = 1.5;
const SHOOT_UP       = 0.4;
const GRAVITY        = 0.02;
const DAMPING        = 0.995;
const RESET_DISTANCE = 100;
const OFFSET         = { x: 0, y: -2, z: -10 };  // posición inicial del balón
const BALL_POOL_SIZE = 10;
const SHOOT_DELAY    = 0;   // ms entre disparos (0 = sin espera)

// Portería
const NET_OFFSET = { x: 0, y: 1, z: -20 };
const NET_SWING  = 5;
const NET_SPEED  = 0.05;

// Ronda
const ROUND_DURATION  = 30;
const GOAL_THRESHOLDS = { USA: 100, CANADA: 200 };
const UNLOCK_INFO = {
  USA:    { titulo: 'U.S.A',  texto: '100 goals! You can now explore USA.' },
  CANADA: { titulo: 'CANADA', texto: '200 goals! You can now explore Canada.' }
};

/* =====================================================================
   2. ESTADO
   ========================================================================== */
let ballPool     = [];
let lastShotTime = 0;
const homePos    = new THREE.Vector3();

let roundActive         = false;
let roundGoals          = 0;
let timeLeft            = ROUND_DURATION;
let timerInterval       = null;   // null = cronómetro detenido
let totalAntesDeLaRonda = 0;

/* =====================================================================
   3. PORTERÍA MÓVIL
   ========================================================================== */
AFRAME.registerComponent('net-controller', {
  init() {
    this.net     = null;
    this.netHome = new THREE.Vector3();
    this.visible = false;
    this.t       = 0;

    const target = document.querySelector('[mindar-image-target]');

    target.addEventListener('targetFound', () => {
      this.visible = true;
      if (this.net) {
        this.net.object3D.visible = true;
        return;
      }

      // Primera detección: pasa la portería a la escena y la aleja
      this.net = document.querySelector('#net-goal');
      this.net.object3D.getWorldPosition(this.netHome);
      this.el.sceneEl.object3D.add(this.net.object3D);
      this.netHome.add(NET_OFFSET);
      this.net.object3D.position.copy(this.netHome);
    });

    target.addEventListener('targetLost', () => {
      if (this.net) this.net.object3D.visible = false;
      this.visible = false;
    });
  },

  // Movimiento de lado a lado
  tick() {
    if (!this.net || !this.visible) return;
    this.t += NET_SPEED;
    this.net.object3D.position.x = this.netHome.x + Math.sin(this.t) * NET_SWING;
  }
});

/* =====================================================================
   4. DISPARO
   ========================================================================== */
AFRAME.registerComponent('tap-shoot', {
  init() {
    this.net    = document.querySelector('#net-goal');
    this.netPos = new THREE.Vector3();

    const target = document.querySelector('[mindar-image-target]');

    target.addEventListener('targetFound', () => {
      if (ballPool.length === 0) {
        this.createBallPool();
        return;
      }
      ballPool.forEach(b => {
        b.el.object3D.visible = true;
        b.active = false;
        b.el.object3D.position.copy(homePos);
      });
    });

    target.addEventListener('targetLost', () => {
      ballPool.forEach(b => {
        b.el.object3D.visible = false;
        b.active = false;
      });
    });

    // Tocar la interfaz no dispara
    const UI = '#close, button, a, [data-ui]';

    document.addEventListener('touchend', e => {
      if (e.target.closest(UI)) return;
      e.preventDefault();   // evita un segundo disparo por el click
      this.handleTap();
    }, { passive: false });

    document.addEventListener('click', e => {
      if (e.target.closest(UI)) return;
      this.handleTap();
    });
  },

  // Clona el balón para reutilizar varios a la vez
  createBallPool() {
    const scene      = this.el.sceneEl;
    const sourceBall = document.querySelector('#ball');

    sourceBall.object3D.getWorldPosition(homePos);
    homePos.add(OFFSET);

    for (let i = 0; i < BALL_POOL_SIZE; i++) {
      const clone = sourceBall.cloneNode(true);
      clone.id = `ball-${i}`;
      scene.appendChild(clone);

      clone.addEventListener('loaded', () => {
        clone.object3D.position.copy(homePos);
        clone.object3D.visible = true;
      });

      ballPool.push({ el: clone, velocity: new THREE.Vector3(), active: false, scored: false });
    }

    sourceBall.object3D.visible = false;
  },

  handleTap() {
    if (ballPool.length === 0) return;
    if (roundActive && timerInterval === null) return;   // ronda en pausa
    if (!roundActive) iniciarRonda();

    const now = Date.now();
    if (now - lastShotTime < SHOOT_DELAY) return;
    lastShotTime = now;

    const ball = ballPool.find(b => !b.active);
    if (!ball) return;

    ball.el.object3D.position.copy(homePos);
    ball.velocity.set(0, SHOOT_UP, -SHOOT_SPEED);
    ball.active = true;
    ball.scored = false;
  },

  // Física de los balones y detección de goles
  tick() {
    if (this.net) this.net.object3D.getWorldPosition(this.netPos);

    ballPool.forEach(ball => {
      if (!ball.active) return;

      const pos = ball.el.object3D.position;
      pos.add(ball.velocity);
      ball.velocity.y -= GRAVITY;
      ball.velocity.multiplyScalar(DAMPING);

      if (this.net) {
        const dist = pos.distanceTo(this.netPos);
        if (dist < 3 && !ball.scored) {
          ball.scored = true;
          registrarGol();
        }
        if (dist > 6) ball.scored = false;
      }

      if (pos.length() > RESET_DISTANCE) {
        pos.copy(homePos);
        ball.velocity.set(0, 0, 0);
        ball.active = false;
        ball.scored = false;
      }
    });
  }
});

/* =====================================================================
   5. RONDA Y CRONÓMETRO
   ========================================================================== */
function iniciarRonda() {
  totalAntesDeLaRonda = leerGoles();
  roundActive         = true;
  roundGoals          = 0;
  timeLeft            = ROUND_DURATION;

  actualizarTimerUI();
  iniciarCronometro();
}

function iniciarCronometro() {
  detenerCronometro();   // nunca deja dos intervalos activos
  timerInterval = setInterval(() => {
    timeLeft--;
    actualizarTimerUI();
    if (timeLeft <= 0) terminarRonda();
  }, 1000);
}

function detenerCronometro() {
  clearInterval(timerInterval);
  timerInterval = null;
}

function terminarRonda() {
  detenerCronometro();
  roundActive = false;

  const umbrales = Object.values(GOAL_THRESHOLDS).sort((a, b) => a - b);

  // Checkpoint: umbral más alto alcanzado antes de esta ronda
  const checkpoint      = umbrales.filter(u => totalAntesDeLaRonda >= u).pop() || 0;
  const siguienteUmbral = umbrales.find(u => u > checkpoint) || Infinity;

  // Si no se alcanzó el siguiente umbral, se regresa al checkpoint
  if (leerGoles() < siguienteUmbral) {
    localStorage.setItem('totalGoals', checkpoint);
    actualizarMarcadorUI(checkpoint);
  }

  mostrarResultado(roundGoals);
}

/* =====================================================================
   6. GOLES Y MARCADOR
   ========================================================================== */
function leerGoles() {
  return parseInt(localStorage.getItem('totalGoals') || '0', 10);
}

function actualizarMarcadorUI(total) {
  const scoreSpan = document.querySelector('.score span:last-child');
  if (scoreSpan) scoreSpan.textContent = total;
}

function actualizarTimerUI() {
  const timerEl = document.querySelector('.timer span:last-child');
  if (timerEl) timerEl.textContent = timeLeft;
}

function registrarGol() {
  const total = leerGoles() + 1;
  localStorage.setItem('totalGoals', total);
  if (roundActive) roundGoals++;
  actualizarMarcadorUI(total);

  // Desbloquea el país al llegar a su umbral
  for (const [pais, umbral] of Object.entries(GOAL_THRESHOLDS)) {
    const clave = `unlocked_${pais}`;
    if (total === umbral && !localStorage.getItem(clave)) {
      localStorage.setItem(clave, 'true');
      mostrarMensajePais(pais);
    }
  }
}

/* =====================================================================
   7. MENSAJES
   ========================================================================== */
// Muestra el aviso y define qué hacen sus dos botones
function abrirAviso({ titulo, texto, boton, alPulsar, alCerrar }) {
  const wrapper = document.querySelector('.wrapper-msg');
  wrapper.querySelector('.dnsm-uno span').textContent            = titulo;
  wrapper.querySelector('.dnsm-dos span:last-child').textContent = texto;
  wrapper.querySelector('.dnsg-btn span').textContent            = boton;
  wrapper.querySelector('.dnsg-btn').onclick = alPulsar;
  wrapper.querySelector('#hide').onclick     = alCerrar;
  wrapper.style.display       = 'block';
  wrapper.style.pointerEvents = 'all';
}

function ocultarAviso() {
  const wrapper = document.querySelector('.wrapper-msg');
  wrapper.style.display       = 'none';
  wrapper.style.pointerEvents = 'none';
}

// Resumen al terminar la ronda
function mostrarResultado(goles) {
  const plural = goles !== 1;
  abrirAviso({
    titulo: `${goles} GOAL${plural ? 'S' : ''}`,
    texto: goles === 0
      ? 'No goals this round. Try again!'
      : `You scored ${goles} goal${plural ? 's' : ''} this round!`,
    boton: 'PLAY AGAIN',
    alPulsar: ocultarAviso,
    alCerrar: ocultarAviso
  });
}

// País desbloqueado: pausa la ronda hasta cerrar el aviso
function mostrarMensajePais(pais) {
  detenerCronometro();

  abrirAviso({
    ...UNLOCK_INFO[pais],
    boton: 'CHECK OUT',
    alPulsar: () => { window.location.href = 'world.html'; },
    alCerrar: () => {
      ocultarAviso();
      if (roundActive && timeLeft > 0) iniciarCronometro();
    }
  });

  if (window.isSfxOn?.() !== false) {
    new Audio('resources/sfx/2.wav').play()?.catch(() => {});
  }

  // Celebración: [posición x, posición y, retraso en ms]
  [[0.5, 0.3, 100], [0.2, 0.5, 350], [0.8, 0.5, 550], [0.5, 0.7, 750]]
    .forEach(([x, y, ms]) => {
      setTimeout(() => crearParticulas(window.innerWidth * x, window.innerHeight * y), ms);
    });
}

/* =====================================================================
   8. INICIALIZACIÓN
   ========================================================================== */
document.querySelector('a-scene').addEventListener('loaded', () => {
  const scene = document.querySelector('a-scene');
  scene.setAttribute('tap-shoot', '');
  scene.setAttribute('net-controller', '');
});

document.addEventListener('DOMContentLoaded', () => {
  actualizarMarcadorUI(leerGoles());
  actualizarTimerUI();
});
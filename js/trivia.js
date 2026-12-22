/* =====================================================================
   1. SONIDOS
   ========================================================================== */
const sfxPerfect  = new Audio('resources/sfx/2.wav');  // nivel perfecto
const sfxComplete = new Audio('resources/sfx/5.wav');  // nivel completado con fallos

/* =====================================================================
   2. PREGUNTAS
   answer = posición de la opción correcta (empieza en 0)
   ========================================================================== */
const questions = [
  // Level 1 — Basics (1-5)
  { question: "Players per team on the field?", options: ["9", "10", "11", "12"], answer: 2 },
  { question: "Length of a standard match?", options: ["60 min", "80 min", "90 min", "120 min"], answer: 2 },
  { question: "Most FIFA World Cup wins?", options: ["Germany", "Argentina", "Italy", "Brazil"], answer: 3 },
  { question: "What does a yellow card mean?", options: ["Goal", "Warning", "Penalty", "Offside"], answer: 1 },
  { question: "Who starts play at kickoff?", options: ["Goalkeeper", "Captain", "Any player", "Referee"], answer: 2 },

  // Level 2 — Competitions (6-10)
  { question: "Most Champions League titles?", options: ["Barcelona", "Bayern", "Real Madrid", "AC Milan"], answer: 2 },
  { question: "How often is the World Cup held?", options: ["2 years", "3 years", "4 years", "5 years"], answer: 2 },
  { question: "2014 World Cup host?", options: ["South Africa", "Brazil", "Russia", "Qatar"], answer: 1 },
  { question: "Top league in England?", options: ["La Liga", "Serie A", "Bundesliga", "Premier League"], answer: 3 },
  { question: "Teams in the World Cup finals?", options: ["16", "24", "32", "48"], answer: 3 },

  // Level 3 — Players & Records (11-15)
  { question: "Most Ballon d'Or awards?", options: ["C. Ronaldo", "Messi", "R. Nazário", "Zidane"], answer: 1 },
  { question: "Nickname 'El Fenómeno'?", options: ["Ronaldinho", "C. Ronaldo", "R. Nazário", "Romário"], answer: 2 },
  { question: "'Hand of God' goal scorer?", options: ["Pelé", "Maradona", "Ronaldo", "Zidane"], answer: 1 },
  { question: "Most international goals ever?", options: ["C. Ronaldo", "Messi", "Ali Daei", "Pelé"], answer: 0 },
  { question: "Top scorer in CL history?", options: ["Messi", "Raúl", "C. Ronaldo", "Lewandowski"], answer: 2 },

  // Level 4 — Rules & Tactics (16-20)
  { question: "Penalty kick distance?", options: ["8m", "10m", "11m", "12m"], answer: 2 },
  { question: "VAR stands for?", options: ["Video Assistant Referee", "Virtual Action Review", "Video Action Replay", "Visual Aid Rule"], answer: 0 },
  { question: "Max substitutions per match?", options: ["3", "4", "5", "6"], answer: 2 },
  { question: "Offside is based on?", options: ["Player speed", "Last defender position", "Goal distance", "Pass timing"], answer: 1 },
  { question: "What is a 4-4-2?", options: ["4 def, 4 mid, 2 fwd", "4 fwd, 4 def, 2 mid", "4 mid, 4 fwd, 2 def", "None"], answer: 0 },
];

const TOTAL_QUESTIONS     = questions.length;                        // 20
const QUESTIONS_PER_LEVEL = 5;
const TOTAL_LEVELS        = TOTAL_QUESTIONS / QUESTIONS_PER_LEVEL;   // 4

/* =====================================================================
   3. ESTADO Y GUARDADO
   ========================================================================== */
// Un elemento por nivel: { completed, score }. El índice 0 es el nivel 1
let levelData   = loadLevelData();
let activeLevel = 0;   // nivel que se está jugando
let score       = 0;   // aciertos en el intento actual
let answered    = 0;   // preguntas respondidas en el intento actual

// Recupera el avance guardado, o crea los niveles sin completar
function loadLevelData() {
  const saved = localStorage.getItem('levelData');
  if (saved) return JSON.parse(saved);
  return Array.from({ length: TOTAL_LEVELS }, () => ({ completed: false, score: 0 }));
}

function saveLevelData() {
  localStorage.setItem('levelData', JSON.stringify(levelData));
}

/* =====================================================================
   4. INTERFAZ
   ========================================================================== */
// El botón de reinicio solo se activa en niveles terminados con fallos
function updateRewindBtn() {
  const rewindBtn = document.querySelector('.c-rewind');
  if (!rewindBtn) return;

  const { completed, score: levelScore } = levelData[activeLevel];
  const canRewind = completed && levelScore < QUESTIONS_PER_LEVEL;

  rewindBtn.classList.toggle('unlocked', canRewind);
  rewindBtn.style.pointerEvents = canRewind ? 'auto' : 'none';
}

// Marca el nivel activo y los completados. Todos se pueden elegir
function renderLevelButtons() {
  document.querySelectorAll('.lvls-btn').forEach((btn, i) => {
    const isActive = i === activeLevel;
    btn.classList.toggle('lvl-active', isActive);
    btn.classList.toggle('lvl-completed', !isActive && levelData[i].completed);
    btn.onclick = () => switchLevel(i);
  });
}

// Ajusta el ancho de la barra y el texto del porcentaje
function setProgress(pct) {
  const bar = document.querySelector('.cwp-bar');
  if (bar) bar.style.width = pct + '%';

  const percentSpan = document.getElementById('percent');
  if (percentSpan) {
    percentSpan.textContent      = pct + '%';
    percentSpan.style.visibility = pct > 0 ? 'visible' : 'hidden';
  }
}

// Muestra el número del nivel activo
function updateLevelCounter() {
  const levelsSpan = document.querySelector('.levels span');
  if (levelsSpan) levelsSpan.textContent = `${activeLevel + 1}/${TOTAL_LEVELS}`;
}

// Progreso del intento actual y número de nivel
function updateProgressUI() {
  setProgress(Math.round((answered / QUESTIONS_PER_LEVEL) * 100));
  updateLevelCounter();
}

// Resumen de un nivel terminado
function showLevelResult() {
  const { score: levelScore } = levelData[activeLevel];

  document.getElementById('question').innerHTML =
    `<span>Level ${activeLevel + 1} complete! Score: ${levelScore}/${QUESTIONS_PER_LEVEL}</span>`;
  document.getElementById('options').innerHTML = '';
  document.getElementById('result').textContent = levelScore === QUESTIONS_PER_LEVEL
    ? 'Perfect score!'
    : 'You can rewind and try again with the ↺ button.';
  document.getElementById('level-up').textContent = '';

  setProgress(100);
  updateLevelCounter();
}

/* =====================================================================
   5. LÓGICA DEL JUEGO
   ========================================================================== */
// Reinicia el intento y muestra el nivel activo
function startLevel() {
  score    = 0;
  answered = 0;
  renderLevelButtons();
  updateRewindBtn();
  loadQuestion();
}

function switchLevel(levelIndex) {
  if (levelIndex === activeLevel) return;
  activeLevel = levelIndex;
  startLevel();
}

// Borra el resultado del nivel activo (solo si ya estaba completado)
function rewindLevel() {
  if (!levelData[activeLevel].completed) return;

  levelData[activeLevel] = { completed: false, score: 0 };
  saveLevelData();
  startLevel();
}

// Muestra la siguiente pregunta, o el resultado si el nivel terminó
function loadQuestion() {
  if (levelData[activeLevel].completed) {
    showLevelResult();
    return;
  }
  if (answered >= QUESTIONS_PER_LEVEL) {
    finishLevel();
    return;
  }

  const questionIndex = activeLevel * QUESTIONS_PER_LEVEL + answered;
  const { question, options } = questions[questionIndex];
  const optionsBox = document.getElementById('options');

  document.getElementById('question').innerHTML   = `<span>${question}</span>`;
  document.getElementById('result').textContent   = '';
  document.getElementById('level-up').textContent = '';
  optionsBox.innerHTML = '';

  options.forEach((option, index) => {
    const button = document.createElement('button');
    button.setAttribute('data-sfx', '');
    button.className = 'option';
    button.innerHTML = `${option}<i class="fa-solid fa-angle-right"></i>`;
    button.onclick   = () => checkAnswer(index, questionIndex);
    optionsBox.appendChild(button);
  });

  updateProgressUI();
  renderLevelButtons();
  updateRewindBtn();
}

// Marca la respuesta y avanza después de 2 segundos
function checkAnswer(selected, questionIndex) {
  const correctIndex = questions[questionIndex].answer;
  if (selected === correctIndex) score++;

  document.querySelectorAll('.option').forEach((btn, i) => {
    btn.onclick      = null;   // evita responder dos veces
    btn.style.cursor = 'default';

    if      (i === correctIndex) btn.classList.add('correct');
    else if (i === selected)     btn.classList.add('wrong');
    else                         btn.classList.add('dimmed');
  });

  answered++;
  updateProgressUI();
  setTimeout(loadQuestion, 2000);
}

// Guarda el resultado, reproduce el sonido y muestra el resumen
function finishLevel() {
  levelData[activeLevel] = { completed: true, score };
  saveLevelData();

  // Solo cuentan los niveles con puntuación perfecta
  const perfectLevels = levelData.filter(l => l.score === QUESTIONS_PER_LEVEL).length;
  localStorage.setItem('triviaAnswered', perfectLevels * QUESTIONS_PER_LEVEL);

  if (window.isSfxOn?.() !== false) {
    const sfx = score === QUESTIONS_PER_LEVEL ? sfxPerfect : sfxComplete;
    sfx.play()?.catch(() => {});   // el navegador puede bloquear el audio
  }

  renderLevelButtons();
  updateRewindBtn();
  showLevelResult();
}

/* =====================================================================
   6. INICIALIZACIÓN
   ========================================================================== */
document.addEventListener('DOMContentLoaded', () => {
  document.querySelector('.c-rewind')?.addEventListener('click', rewindLevel);

  renderLevelButtons();
  updateRewindBtn();
  loadQuestion();   // ya actualiza la barra y el contador
});
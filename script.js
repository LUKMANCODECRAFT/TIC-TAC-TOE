/**
 * TIC TAC TOE PRO - GAME LOGIC & AUDIO ENGINE
 * Strict 3-Color Palette & Micro-Interactions
 */

// DOM Elements
const cells = document.querySelectorAll('.cell');
const statusText = document.getElementById('status');
const statusIcon = document.getElementById('statusIcon');
const statusBanner = document.getElementById('statusBanner');

const humanBtn = document.getElementById('humanBtn');
const computerBtn = document.getElementById('computerBtn');
const diffSelect = document.getElementById('diffSelect');
const difficultyContainer = document.getElementById('difficultyContainer');

const playerXCard = document.getElementById('playerXCard');
const playerOCard = document.getElementById('playerOCard');
const xTurnTag = document.getElementById('xTurnTag');
const oTurnTag = document.getElementById('oTurnTag');
const playerOName = document.getElementById('playerOName');

const xScoreDisplay = document.getElementById('xScore');
const oScoreDisplay = document.getElementById('oScore');
const drawScoreDisplay = document.getElementById('drawScore');

const restartBtn = document.getElementById('restartBtn');
const resetScoreBtn = document.getElementById('resetScoreBtn');
const sfxToggleBtn = document.getElementById('sfxToggle');
const sfxStatus = document.getElementById('sfxStatus');
const musicToggleBtn = document.getElementById('musicToggle');
const musicStatus = document.getElementById('musicStatus');

const outcomeModal = document.getElementById('outcomeModal');
const modalBadge = document.getElementById('modalBadge');
const modalTitle = document.getElementById('modalTitle');
const modalSubtitle = document.getElementById('modalSubtitle');
const modalNewRoundBtn = document.getElementById('modalNewRoundBtn');
const modalBackdrop = document.getElementById('modalBackdrop');

// Game State
let currentPlayer = 'X';
let board = ['', '', '', '', '', '', '', '', ''];
let gameActive = true;
let gameMode = 'human'; // 'human' or 'computer'
let difficulty = 'normal'; // 'easy', 'normal', 'hard'
let isSfxOn = true;
let isMusicOn = false;

let scores = { x: 0, o: 0, draw: 0 };

const winPatterns = [
  [0, 1, 2], [3, 4, 5], [6, 7, 8], // Horizontal
  [0, 3, 6], [1, 4, 7], [2, 5, 8], // Vertical
  [0, 4, 8], [2, 4, 6]             // Diagonal
];

// Web Audio API Context
let audioCtx = null;
let musicInterval = null;

// ==========================================
// INITIALIZATION
// ==========================================
function init() {
  loadScores();
  setupEventListeners();
  updateTurnUI();
  updateModeDisplay();
}

function ensureAudioContext() {
  if (!audioCtx) {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (AudioContextClass) {
      audioCtx = new AudioContextClass();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

// ==========================================
// EVENT LISTENERS
// ==========================================
function setupEventListeners() {
  // Cell clicks & hover previews
  cells.forEach((cell, index) => {
    cell.addEventListener('click', () => handleCellClick(index));
    cell.addEventListener('mouseenter', () => handleCellHover(cell, index));
    cell.addEventListener('mouseleave', () => handleCellLeave(cell));
  });

  // Game Mode Selection
  humanBtn.addEventListener('click', () => setMode('human'));
  computerBtn.addEventListener('click', () => setMode('computer'));

  // Difficulty Change
  diffSelect.addEventListener('change', (e) => {
    difficulty = e.target.value;
    updateModeDisplay();
    restartRound();
  });

  // Action Buttons
  restartBtn.addEventListener('click', () => {
    ensureAudioContext();
    playSfx('click');
    restartRound();
  });

  resetScoreBtn.addEventListener('click', () => {
    ensureAudioContext();
    resetScores();
  });

  sfxToggleBtn.addEventListener('click', toggleSfx);
  musicToggleBtn.addEventListener('click', toggleMusic);

  // Modal Controls
  modalNewRoundBtn.addEventListener('click', () => {
    hideOutcomeModal();
    restartRound();
  });
  modalBackdrop.addEventListener('click', hideOutcomeModal);

  // Keyboard Navigation (Keys 1-9 & Numpad 1-9)
  window.addEventListener('keydown', handleKeyboardInput);
}

// ==========================================
// CELL HOVER PREVIEWS
// ==========================================
function handleCellHover(cell, index) {
  if (!gameActive || board[index] !== '') return;
  if (gameMode === 'computer' && currentPlayer === 'O') return;

  if (currentPlayer === 'X') {
    cell.classList.add('ghost-x');
  } else {
    cell.classList.add('ghost-o');
  }
}

function handleCellLeave(cell) {
  cell.classList.remove('ghost-x', 'ghost-o');
}

// ==========================================
// MOVE EXECUTION
// ==========================================
function handleCellClick(index) {
  ensureAudioContext();
  if (board[index] !== '' || !gameActive) return;
  if (gameMode === 'computer' && currentPlayer === 'O') return;

  makeMove(index);
}

function makeMove(index) {
  board[index] = currentPlayer;
  renderCellMark(cells[index], currentPlayer);
  cells[index].classList.remove('ghost-x', 'ghost-o');
  cells[index].disabled = true;

  playSfx(currentPlayer === 'X' ? 'moveX' : 'moveO');

  const winCombo = checkWin(board, currentPlayer);
  if (winCombo) {
    handleVictory(currentPlayer, winCombo);
    return;
  }

  if (checkDraw(board)) {
    handleDraw();
    return;
  }

  // Switch Turn
  currentPlayer = currentPlayer === 'X' ? 'O' : 'X';
  updateTurnUI();

  // Trigger Computer Move if applicable
  if (gameMode === 'computer' && gameActive && currentPlayer === 'O') {
    statusText.textContent = 'Computer is thinking...';
    statusIcon.textContent = '🤖';
    const delay = difficulty === 'hard' ? 450 : 350;
    setTimeout(executeComputerMove, delay);
  }
}

function renderCellMark(cell, player) {
  cell.innerHTML = player === 'X'
    ? `<svg class="mark-svg mark-x" viewBox="0 0 24 24" fill="none"><path d="M18 6L6 18M6 6l12 12"/></svg>`
    : `<svg class="mark-svg mark-o" viewBox="0 0 24 24" fill="none"><circle cx="12" cy="12" r="9"/></svg>`;
}

// ==========================================
// KEYBOARD CONTROLS (1-9)
// ==========================================
function handleKeyboardInput(e) {
  // Mapping keys 1-9 to indices 0-8
  const key = e.key;
  if (['1', '2', '3', '4', '5', '6', '7', '8', '9'].includes(key)) {
    const index = parseInt(key) - 1;
    if (board[index] === '' && gameActive) {
      if (!(gameMode === 'computer' && currentPlayer === 'O')) {
        handleCellClick(index);
      }
    }
  }
}

// ==========================================
// WIN & DRAW LOGIC
// ==========================================
function checkWin(currentBoard, player) {
  for (const pattern of winPatterns) {
    const [a, b, c] = pattern;
    if (currentBoard[a] === player && currentBoard[b] === player && currentBoard[c] === player) {
      return pattern;
    }
  }
  return null;
}

function checkDraw(currentBoard) {
  return currentBoard.every(cell => cell !== '');
}

function handleVictory(winner, winCombo) {
  gameActive = false;
  scores[winner.toLowerCase()]++;
  saveScores();
  updateScoreDisplay();

  // Highlight winning cells
  winCombo.forEach(idx => {
    cells[idx].classList.add(winner === 'X' ? 'win-cell-x' : 'win-cell-o');
  });

  // Audio & Celebrations
  playSfx('victory');
  launchConfetti();

  // Update Status Banner
  const isComputerWinner = gameMode === 'computer' && winner === 'O';
  const winnerName = isComputerWinner ? 'Computer' : `Player ${winner}`;
  
  statusText.textContent = `${winnerName} Wins!`;
  statusIcon.textContent = '🏆';

  // Show Outcome Modal
  setTimeout(() => {
    modalBadge.textContent = 'VICTORY';
    modalBadge.style.color = winner === 'X' ? 'var(--primary-emerald)' : 'var(--secondary-cyan)';
    modalBadge.style.borderColor = winner === 'X' ? 'rgba(0, 245, 155, 0.4)' : 'rgba(0, 210, 255, 0.4)';
    modalTitle.textContent = `${winnerName} Won!`;
    modalSubtitle.textContent = isComputerWinner 
      ? 'The AI calculated the path to victory.' 
      : 'Brilliant moves and tactical mastery!';
    showOutcomeModal();
  }, 700);
}

function handleDraw() {
  gameActive = false;
  scores.draw++;
  saveScores();
  updateScoreDisplay();

  playSfx('draw');

  statusText.textContent = 'Tied Match (Draw)!';
  statusIcon.textContent = '🤝';

  setTimeout(() => {
    modalBadge.textContent = 'DRAW';
    modalBadge.style.color = 'var(--text-muted)';
    modalBadge.style.borderColor = 'var(--border-subtle)';
    modalTitle.textContent = 'It’s a Stalemate!';
    modalSubtitle.textContent = 'Both sides matched each other step for step.';
    showOutcomeModal();
  }, 600);
}

// ==========================================
// AI ENGINE (EASY, NORMAL, HARD - MINIMAX)
// ==========================================
function executeComputerMove() {
  if (!gameActive || currentPlayer !== 'O') return;

  let moveIndex;
  if (difficulty === 'easy') {
    moveIndex = getRandomMove();
  } else if (difficulty === 'normal') {
    moveIndex = getTacticalMove();
  } else {
    moveIndex = getMinimaxMove();
  }

  if (moveIndex !== -1 && moveIndex !== undefined) {
    makeMove(moveIndex);
  }
}

function getRandomMove() {
  const available = [];
  board.forEach((val, idx) => {
    if (val === '') available.push(idx);
  });
  if (available.length === 0) return -1;
  return available[Math.floor(Math.random() * available.length)];
}

function getTacticalMove() {
  // 1. Can AI Win this turn?
  for (let i = 0; i < 9; i++) {
    if (board[i] === '') {
      board[i] = 'O';
      if (checkWin(board, 'O')) {
        board[i] = '';
        return i;
      }
      board[i] = '';
    }
  }

  // 2. Can Player X Win next turn? Block them!
  for (let i = 0; i < 9; i++) {
    if (board[i] === '') {
      board[i] = 'X';
      if (checkWin(board, 'X')) {
        board[i] = '';
        return i;
      }
      board[i] = '';
    }
  }

  // 3. Take Center if free (70% probability)
  if (board[4] === '' && Math.random() < 0.7) {
    return 4;
  }

  // 4. Take random corner
  const corners = [0, 2, 6, 8].filter(c => board[c] === '');
  if (corners.length > 0 && Math.random() < 0.6) {
    return corners[Math.floor(Math.random() * corners.length)];
  }

  // 5. Fallback random
  return getRandomMove();
}

function getMinimaxMove() {
  let bestScore = -Infinity;
  let bestMove = -1;

  for (let i = 0; i < 9; i++) {
    if (board[i] === '') {
      board[i] = 'O';
      let score = minimax(board, 0, false, -Infinity, Infinity);
      board[i] = '';
      if (score > bestScore) {
        bestScore = score;
        bestMove = i;
      }
    }
  }
  return bestMove !== -1 ? bestMove : getRandomMove();
}

function minimax(tempBoard, depth, isMaximizing, alpha, beta) {
  if (checkWin(tempBoard, 'O')) return 10 - depth;
  if (checkWin(tempBoard, 'X')) return depth - 10;
  if (checkDraw(tempBoard)) return 0;

  if (isMaximizing) {
    let maxEval = -Infinity;
    for (let i = 0; i < 9; i++) {
      if (tempBoard[i] === '') {
        tempBoard[i] = 'O';
        let evalScore = minimax(tempBoard, depth + 1, false, alpha, beta);
        tempBoard[i] = '';
        maxEval = Math.max(maxEval, evalScore);
        alpha = Math.max(alpha, evalScore);
        if (beta <= alpha) break;
      }
    }
    return maxEval;
  } else {
    let minEval = Infinity;
    for (let i = 0; i < 9; i++) {
      if (tempBoard[i] === '') {
        tempBoard[i] = 'X';
        let evalScore = minimax(tempBoard, depth + 1, true, alpha, beta);
        tempBoard[i] = '';
        minEval = Math.min(minEval, evalScore);
        beta = Math.min(beta, evalScore);
        if (beta <= alpha) break;
      }
    }
    return minEval;
  }
}

// ==========================================
// UI STATE & MODE CONTROLS
// ==========================================
function setMode(mode) {
  ensureAudioContext();
  gameMode = mode;
  humanBtn.classList.toggle('active', mode === 'human');
  humanBtn.setAttribute('aria-selected', mode === 'human');
  computerBtn.classList.toggle('active', mode === 'computer');
  computerBtn.setAttribute('aria-selected', mode === 'computer');

  difficultyContainer.style.display = mode === 'computer' ? 'flex' : 'none';
  updateModeDisplay();
  playSfx('click');
  restartRound();
}

function updateModeDisplay() {
  if (gameMode === 'computer') {
    const diffLabel = difficulty.charAt(0).toUpperCase() + difficulty.slice(1);
    playerOName.textContent = `Computer (${diffLabel})`;
  } else {
    playerOName.textContent = 'Player O';
  }
}

function updateTurnUI() {
  if (!gameActive) return;

  if (currentPlayer === 'X') {
    playerXCard.classList.add('active-turn');
    playerOCard.classList.remove('active-turn');
    xTurnTag.textContent = 'Your Turn';
    oTurnTag.textContent = 'Waiting';
    statusText.textContent = "Player X's Turn";
    statusIcon.textContent = '⚡';
    statusIcon.style.color = 'var(--primary-emerald)';
  } else {
    playerOCard.classList.add('active-turn');
    playerXCard.classList.remove('active-turn');
    xTurnTag.textContent = 'Waiting';
    
    if (gameMode === 'computer') {
      oTurnTag.textContent = 'Computing';
      statusText.textContent = 'Computer Thinking';
    } else {
      oTurnTag.textContent = 'Your Turn';
      statusText.textContent = "Player O's Turn";
    }
    statusIcon.textContent = '⚡';
    statusIcon.style.color = 'var(--secondary-cyan)';
  }
}

function restartRound() {
  board = ['', '', '', '', '', '', '', '', ''];
  cells.forEach(cell => {
    cell.innerHTML = '';
    cell.disabled = false;
    cell.className = 'cell';
  });

  currentPlayer = 'X';
  gameActive = true;
  hideOutcomeModal();
  updateTurnUI();
}

// ==========================================
// SCORE MANAGEMENT
// ==========================================
function loadScores() {
  const saved = localStorage.getItem('tttProScores_v2');
  if (saved) {
    try {
      scores = JSON.parse(saved);
    } catch (e) {
      scores = { x: 0, o: 0, draw: 0 };
    }
  }
  updateScoreDisplay();
}

function saveScores() {
  localStorage.setItem('tttProScores_v2', JSON.stringify(scores));
}

function updateScoreDisplay() {
  xScoreDisplay.textContent = scores.x;
  oScoreDisplay.textContent = scores.o;
  drawScoreDisplay.textContent = scores.draw;
}

function resetScores() {
  scores = { x: 0, o: 0, draw: 0 };
  saveScores();
  updateScoreDisplay();
  playSfx('click');
  restartRound();
}

// ==========================================
// MODAL CONTROLS
// ==========================================
function showOutcomeModal() {
  outcomeModal.classList.add('show');
  outcomeModal.setAttribute('aria-hidden', 'false');
}

function hideOutcomeModal() {
  outcomeModal.classList.remove('show');
  outcomeModal.setAttribute('aria-hidden', 'true');
}

// ==========================================
// SOUND EFFECTS & AMBIENT MUSIC ENGINE
// ==========================================
function toggleSfx() {
  ensureAudioContext();
  isSfxOn = !isSfxOn;
  sfxStatus.textContent = isSfxOn ? 'ON' : 'OFF';
  sfxToggleBtn.classList.toggle('active-opt', isSfxOn);
  if (isSfxOn) playSfx('click');
}

function playSfx(type) {
  if (!isSfxOn || !audioCtx) return;

  const now = audioCtx.currentTime;

  if (type === 'click') {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(600, now);
    osc.frequency.exponentialRampToValueAtTime(300, now + 0.04);
    gain.gain.setValueAtTime(0.12, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.04);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.05);
  } else if (type === 'moveX') {
    // Sharp crisp Emerald tone
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'triangle';
    osc.frequency.setValueAtTime(520, now);
    osc.frequency.exponentialRampToValueAtTime(780, now + 0.08);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.08);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.09);
  } else if (type === 'moveO') {
    // Warm Cyan tone
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(440, now);
    osc.frequency.exponentialRampToValueAtTime(330, now + 0.09);
    gain.gain.setValueAtTime(0.18, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.1);
  } else if (type === 'victory') {
    // Polyphonic victory triad: C5 (523Hz), E5 (659Hz), G5 (784Hz), C6 (1046Hz)
    const notes = [523.25, 659.25, 783.99, 1046.50];
    notes.forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.09);
      gain.gain.setValueAtTime(0, now + i * 0.09);
      gain.gain.linearRampToValueAtTime(0.18, now + i * 0.09 + 0.02);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.09 + 0.6);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.09);
      osc.stop(now + i * 0.09 + 0.65);
    });
  } else if (type === 'draw') {
    // Gentle dual-tone
    [330, 311].forEach((freq, i) => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now + i * 0.12);
      gain.gain.setValueAtTime(0.14, now + i * 0.12);
      gain.gain.exponentialRampToValueAtTime(0.001, now + i * 0.12 + 0.35);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start(now + i * 0.12);
      osc.stop(now + i * 0.12 + 0.36);
    });
  }
}

function toggleMusic() {
  ensureAudioContext();
  isMusicOn = !isMusicOn;
  musicStatus.textContent = isMusicOn ? 'ON' : 'OFF';
  musicToggleBtn.classList.toggle('active-opt', isMusicOn);

  if (isMusicOn) {
    startAmbientSynth();
  } else {
    stopAmbientSynth();
  }
}

function startAmbientSynth() {
  if (!audioCtx) return;
  stopAmbientSynth();

  // Soothing futuristic chords progression (Am9 - Fmaj7 - Cmaj7 - Em7)
  const chordSets = [
    [220, 261.63, 329.63, 392.00], // Am7
    [174.61, 220.00, 261.63, 329.63], // Fmaj7
    [261.63, 329.63, 392.00, 493.88], // Cmaj7
    [164.81, 196.00, 246.94, 293.66]  // Em7
  ];
  let chordIndex = 0;

  function playAmbientChord() {
    if (!isMusicOn || !audioCtx) return;
    const now = audioCtx.currentTime;
    const currentChord = chordSets[chordIndex % chordSets.length];
    chordIndex++;

    currentChord.forEach(freq => {
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      const filter = audioCtx.createBiquadFilter();

      filter.type = 'lowpass';
      filter.frequency.value = 650;

      osc.type = 'sine';
      osc.frequency.setValueAtTime(freq, now);

      gain.gain.setValueAtTime(0, now);
      gain.gain.linearRampToValueAtTime(0.02, now + 0.8);
      gain.gain.exponentialRampToValueAtTime(0.0005, now + 2.8);

      osc.connect(filter);
      filter.connect(gain);
      gain.connect(audioCtx.destination);

      osc.start(now);
      osc.stop(now + 2.9);
    });
  }

  playAmbientChord();
  musicInterval = setInterval(playAmbientChord, 2800);
}

function stopAmbientSynth() {
  if (musicInterval) {
    clearInterval(musicInterval);
    musicInterval = null;
  }
}

// ==========================================
// DUAL-COLOR CELEBRATION CONFETTI
// Strict: Hyper Emerald (#00F59B), Electric Cyan (#00D2FF), White Shimmer (#FFFFFF)
// ==========================================
function launchConfetti() {
  const canvas = document.getElementById('confetti');
  if (!canvas) return;

  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  const ctx = canvas.getContext('2d');

  const palette = ['#00F59B', '#00D2FF', '#FFFFFF'];
  const particles = [];
  const particleCount = 100;

  for (let i = 0; i < particleCount; i++) {
    particles.push({
      x: canvas.width * 0.5 + (Math.random() - 0.5) * 200,
      y: canvas.height * 0.65,
      vx: (Math.random() - 0.5) * 16,
      vy: -(Math.random() * 14 + 10),
      size: Math.random() * 7 + 4,
      color: palette[Math.floor(Math.random() * palette.length)],
      rotation: Math.random() * 360,
      rotSpeed: (Math.random() - 0.5) * 8,
      opacity: 1
    });
  }

  function renderParticles() {
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    let activeParticles = 0;

    particles.forEach(p => {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.38; // gravity
      p.vx *= 0.98; // air resistance
      p.rotation += p.rotSpeed;

      if (p.y > canvas.height * 0.75) {
        p.opacity -= 0.02;
      }

      if (p.opacity > 0 && p.y < canvas.height + 20) {
        activeParticles++;
        ctx.save();
        ctx.translate(p.x, p.y);
        ctx.rotate((p.rotation * Math.PI) / 180);
        ctx.fillStyle = p.color;
        ctx.globalAlpha = Math.max(0, p.opacity);
        ctx.fillRect(-p.size / 2, -p.size / 2, p.size, p.size * 0.6);
        ctx.restore();
      }
    });

    if (activeParticles > 0) {
      requestAnimationFrame(renderParticles);
    } else {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }

  renderParticles();
}

// Window resize handler for canvas
window.addEventListener('resize', () => {
  const canvas = document.getElementById('confetti');
  if (canvas) {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
  }
});

// Run Init on Load
document.addEventListener('DOMContentLoaded', init);
if (document.readyState === 'complete' || document.readyState === 'interactive') {
  init();
}

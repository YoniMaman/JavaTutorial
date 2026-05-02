const socket = io();

// Hebrew keyboard layout
const KB_ROWS = [
  ['פ','ו','ט','א','ר','ק'],
  ['ל','ח','י','כ','ע','נ','מ'],
  ['ת','צ','ז','ג','ד','ש','ב'],
  ['ס','ה','ה','ה'],  // placeholder row below
];

const KB_LAYOUT = [
  ['פ','ו','ט','א','ר','ק'],
  ['ל','ח','י','כ','ע','נ','מ'],
  ['ת','צ','ז','ג','ד','ש','ב'],
  ['ס','ה'],
];

// All Hebrew letters for keyboard
const HEBREW_KEYBOARD = [
  ['ק','ר','א','ט','ו','פ'],
  ['ש','ד','ג','כ','ע','י','ח','ל'],
  ['ז','ס','ב','ה','נ','מ','צ','ת'],
  ['ENTER', 'DELETE']
];

const SOFIOT_MAP = { 'ך':'כ','ם':'מ','ן':'נ','ף':'פ','ץ':'צ' };
function normalize(ch) { return SOFIOT_MAP[ch] || ch; }

let state = {
  playerName: '',
  roomCode: '',
  isHost: false,
  wordLength: 0,
  maxGuesses: 6,
  currentRow: 0,
  currentInput: [],
  keyStatus: {},
  topic: '',
  gameOver: false
};

// DOM helpers
const $ = id => document.getElementById(id);
function showScreen(name) {
  document.querySelectorAll('.screen').forEach(s => s.classList.remove('active'));
  $(`screen-${name}`).classList.add('active');
}

// LOBBY
$('btn-create').onclick = () => {
  const name = $('player-name').value.trim();
  if (!name) return showError('lobby-error', 'נא להכניס שם');
  socket.emit('create_room', { playerName: name });
};

$('btn-join').onclick = () => {
  const name = $('player-name').value.trim();
  const code = $('room-code-input').value.trim().toUpperCase();
  if (!name) return showError('lobby-error', 'נא להכניס שם');
  if (!code) return showError('lobby-error', 'נא להכניס קוד חדר');
  socket.emit('join_room', { playerName: name, code });
};

$('player-name').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-create').click(); });
$('room-code-input').addEventListener('keydown', e => { if (e.key === 'Enter') $('btn-join').click(); });

function showError(id, msg) {
  const el = $(id);
  if (!el) return;
  el.textContent = msg;
  setTimeout(() => { el.textContent = ''; }, 3000);
}

// Socket events
socket.on('room_created', ({ code, playerName, topics }) => {
  state.playerName = playerName;
  state.roomCode = code;
  state.isHost = true;
  setupWaitingRoom(code, topics, true);
});

socket.on('room_joined', ({ code, playerName, topics, isHost }) => {
  state.playerName = playerName;
  state.roomCode = code;
  state.isHost = isHost;
  setupWaitingRoom(code, topics, false);
});

socket.on('error', ({ message }) => {
  showError('lobby-error', message);
});

function setupWaitingRoom(code, topics, isHost) {
  $('room-code-display').textContent = code;
  $('host-controls').classList.toggle('hidden', !isHost);
  $('guest-waiting').classList.toggle('hidden', isHost);

  if (isHost) {
    const grid = $('topic-buttons');
    grid.innerHTML = '';
    topics.forEach(topic => {
      const btn = document.createElement('button');
      btn.className = 'topic-btn';
      btn.textContent = topic;
      btn.onclick = () => {
        document.querySelectorAll('.topic-btn').forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        socket.emit('select_topic', { topic });
      };
      grid.appendChild(btn);
    });
    $('btn-start').onclick = () => socket.emit('start_game');
  }

  showScreen('waiting');
}

socket.on('topic_selected', ({ topic }) => {
  state.topic = topic;
  $('waiting-msg').textContent = `נושא נבחר: ${topic}`;
  if (state.isHost) $('btn-start').disabled = false;
});

socket.on('players_updated', ({ players }) => {
  const list = $('player-list');
  list.innerHTML = '';
  players.forEach((name, i) => {
    const li = document.createElement('li');
    li.textContent = name;
    if (i === 0) li.classList.add('host');
    list.appendChild(li);
  });
});

socket.on('player_left', ({ name }) => {
  $('waiting-msg').textContent = `${name} עזב את החדר`;
});

socket.on('new_host', ({ name }) => {
  $('waiting-msg').textContent = `${name} הוא המנחה החדש`;
});

// GAME START
socket.on('game_started', ({ wordLength, maxGuesses, topic }) => {
  state.wordLength = wordLength;
  state.maxGuesses = maxGuesses;
  state.currentRow = 0;
  state.currentInput = [];
  state.keyStatus = {};
  state.topic = topic;
  state.gameOver = false;
  buildGrid();
  buildKeyboard();
  $('game-topic-label').textContent = topic;
  updateAttemptsLabel();
  $('game-message').textContent = '';
  $('mini-scoreboard').innerHTML = '';
  showScreen('game');
  enableKeyboardInput();
});

function buildGrid() {
  const container = $('grid-container');
  container.innerHTML = '';
  for (let r = 0; r < state.maxGuesses; r++) {
    const row = document.createElement('div');
    row.className = 'grid-row';
    row.id = `row-${r}`;
    for (let c = 0; c < state.wordLength; c++) {
      const tile = document.createElement('div');
      tile.className = 'tile';
      tile.id = `tile-${r}-${c}`;
      row.appendChild(tile);
    }
    if (r === 0) row.querySelectorAll('.tile').forEach(t => t.classList.add('current-row'));
    container.appendChild(row);
  }
}

function buildKeyboard() {
  const kb = $('keyboard');
  kb.innerHTML = '';
  const rows = [
    ['ק','ר','א','ט','ו','פ'],
    ['ש','ד','ג','כ','ע','י','ח','ל'],
    ['ז','ס','ב','ה','נ','מ','צ','ת'],
    ['מחק','שלח']
  ];
  rows.forEach(rowKeys => {
    const row = document.createElement('div');
    row.className = 'kb-row';
    rowKeys.forEach(key => {
      const btn = document.createElement('button');
      btn.className = 'kb-key';
      btn.textContent = key;
      btn.dataset.key = key;
      if (key === 'שלח' || key === 'מחק') btn.classList.add('action');
      btn.onclick = () => handleKey(key);
      row.appendChild(btn);
    });
    kb.appendChild(row);
  });
}

function enableKeyboardInput() {
  document.onkeydown = e => {
    if (state.gameOver) return;
    if (e.key === 'Enter') return handleKey('שלח');
    if (e.key === 'Backspace') return handleKey('מחק');
    if (isHebrewChar(e.key)) handleKey(e.key);
  };
}

function isHebrewChar(ch) {
  return ch && ch.length === 1 && ch >= 'א' && ch <= 'ת';
}

function handleKey(key) {
  if (state.gameOver) return;
  if (key === 'מחק') {
    if (state.currentInput.length > 0) {
      const col = state.currentInput.length - 1;
      state.currentInput.pop();
      const tile = $(`tile-${state.currentRow}-${col}`);
      tile.textContent = '';
      tile.classList.remove('filled');
    }
  } else if (key === 'שלח') {
    if (state.currentInput.length !== state.wordLength) {
      showGameMessage(`המילה צריכה ${state.wordLength} אותיות!`);
      shakeRow(state.currentRow);
      return;
    }
    socket.emit('submit_guess', { guess: state.currentInput.join('') });
  } else if (isHebrewChar(key)) {
    if (state.currentInput.length < state.wordLength) {
      const col = state.currentInput.length;
      state.currentInput.push(key);
      const tile = $(`tile-${state.currentRow}-${col}`);
      tile.textContent = key;
      tile.classList.add('filled');
    }
  }
}

socket.on('guess_result', ({ guess, result, guessCount }) => {
  const row = state.currentRow;
  const letters = guess.split('');

  // Reveal tiles with animation
  letters.forEach((letter, col) => {
    const tile = $(`tile-${row}-${col}`);
    tile.classList.remove('current-row', 'filled');
    setTimeout(() => {
      tile.classList.add(result[col]);
    }, col * 100);
  });

  // Update key colors
  setTimeout(() => {
    letters.forEach((letter, col) => {
      const normLetter = normalize(letter);
      const current = state.keyStatus[normLetter];
      const newStatus = result[col];
      if (current === 'correct') return;
      if (current === 'present' && newStatus !== 'correct') return;
      state.keyStatus[normLetter] = newStatus;
    });
    updateKeyboard();
  }, letters.length * 100 + 100);

  state.currentRow++;
  state.currentInput = [];
  updateAttemptsLabel();

  if (state.currentRow < state.maxGuesses) {
    const nextRow = document.querySelector(`#row-${state.currentRow} .tile`);
    document.querySelectorAll(`#row-${state.currentRow} .tile`).forEach(t => t.classList.add('current-row'));
  }
});

function updateKeyboard() {
  document.querySelectorAll('.kb-key').forEach(btn => {
    const normKey = normalize(btn.dataset.key);
    const status = state.keyStatus[normKey];
    btn.classList.remove('correct', 'present', 'absent');
    if (status) btn.classList.add(status);
  });
}

function updateAttemptsLabel() {
  const attempt = Math.min(state.currentRow + 1, state.maxGuesses);
  $('attempts-label').textContent = `ניסיון ${attempt}/${state.maxGuesses}`;
}

socket.on('you_won', ({ word, guessCount }) => {
  state.gameOver = true;
  const msgs = ['כל הכבוד! 🎉', 'מעולה! 🌟', 'גאוני! 🏆', 'וואו! 🎊'];
  showGameMessage(msgs[Math.min(guessCount - 1, msgs.length - 1)]);
  document.onkeydown = null;
});

socket.on('you_lost', ({ word }) => {
  state.gameOver = true;
  showGameMessage(`המילה הייתה: ${word} 😔`);
  document.onkeydown = null;
});

socket.on('scoreboard_updated', ({ players }) => {
  const sb = $('mini-scoreboard');
  sb.innerHTML = '';
  players.forEach(p => {
    const div = document.createElement('div');
    div.className = 'mini-player' + (p.won ? ' won' : p.lost ? ' lost' : '');
    div.textContent = `${p.name} ${p.won ? '✓' : p.lost ? '✗' : p.guessCount}`;
    sb.appendChild(div);
  });
});

socket.on('game_over', ({ word, results }) => {
  setTimeout(() => showResults(word, results), 1500);
});

function showResults(word, results) {
  $('result-word').textContent = word;
  const list = $('results-list');
  list.innerHTML = '';

  const medals = ['🥇','🥈','🥉'];
  const winners = results.filter(r => r.won).sort((a,b) => a.guessCount - b.guessCount);
  const losers = results.filter(r => !r.won);

  [...winners, ...losers].forEach((r, i) => {
    const div = document.createElement('div');
    div.className = 'result-item';
    const medal = r.won ? (medals[i] || '🎖️') : '😔';
    div.innerHTML = `<span class="medal">${medal}</span><span>${r.name}</span><span>${r.won ? `ניחש ב-${r.guessCount} ניסיונות` : 'לא ניחש'}</span>`;
    list.appendChild(div);
  });

  $('host-again').classList.toggle('hidden', !state.isHost);
  $('guest-again').classList.toggle('hidden', state.isHost);
  showScreen('results');
}

$('btn-play-again').onclick = () => socket.emit('play_again');

socket.on('lobby_reset', ({ topics }) => {
  setupWaitingRoom(state.roomCode, topics, state.isHost);
  $('player-list').innerHTML = '';
  $('waiting-msg').textContent = '';
});

function showGameMessage(msg) {
  $('game-message').textContent = msg;
  setTimeout(() => { $('game-message').textContent = ''; }, 3000);
}

function shakeRow(rowIndex) {
  const row = $(`row-${rowIndex}`);
  if (!row) return;
  row.style.animation = 'none';
  row.offsetHeight;
  row.style.animation = 'shake 0.4s ease';
}

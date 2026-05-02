const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const { TOPICS, getRandomWord, checkGuess, normalizeHebrew } = require('./words');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const rooms = {};

function generateRoomCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 4; i++) code += chars[Math.floor(Math.random() * chars.length)];
  return code;
}

io.on('connection', (socket) => {
  socket.on('create_room', ({ playerName }) => {
    let code;
    do { code = generateRoomCode(); } while (rooms[code]);

    rooms[code] = {
      code,
      host: socket.id,
      players: { [socket.id]: { name: playerName, guesses: [], won: false, lost: false } },
      topic: null,
      word: null,
      started: false,
      maxGuesses: 6
    };

    socket.join(code);
    socket.roomCode = code;
    socket.emit('room_created', { code, playerName, topics: Object.keys(TOPICS) });
  });

  socket.on('join_room', ({ playerName, code }) => {
    const room = rooms[code];
    if (!room) return socket.emit('error', { message: 'חדר לא נמצא' });
    if (room.started) return socket.emit('error', { message: 'המשחק כבר התחיל' });

    room.players[socket.id] = { name: playerName, guesses: [], won: false, lost: false };
    socket.join(code);
    socket.roomCode = code;

    const playerList = Object.values(room.players).map(p => p.name);
    socket.emit('room_joined', { code, playerName, topics: Object.keys(TOPICS), isHost: false });
    io.to(code).emit('players_updated', { players: playerList });
  });

  socket.on('select_topic', ({ topic }) => {
    const room = rooms[socket.roomCode];
    if (!room || room.host !== socket.id) return;
    room.topic = topic;
    io.to(socket.roomCode).emit('topic_selected', { topic });
  });

  socket.on('start_game', () => {
    const room = rooms[socket.roomCode];
    if (!room || room.host !== socket.id || !room.topic) return;

    room.word = getRandomWord(room.topic);
    room.started = true;
    room.wordLength = normalizeHebrew(room.word).length;

    Object.values(room.players).forEach(p => {
      p.guesses = [];
      p.won = false;
      p.lost = false;
    });

    io.to(socket.roomCode).emit('game_started', {
      wordLength: room.wordLength,
      maxGuesses: room.maxGuesses,
      topic: room.topic
    });
  });

  socket.on('submit_guess', ({ guess }) => {
    const room = rooms[socket.roomCode];
    if (!room || !room.started) return;

    const player = room.players[socket.id];
    if (!player || player.won || player.lost) return;
    if (player.guesses.length >= room.maxGuesses) return;

    const normalGuess = normalizeHebrew(guess);
    const normalAnswer = normalizeHebrew(room.word);

    if (normalGuess.length !== normalAnswer.length) {
      return socket.emit('error', { message: `המילה צריכה להיות באורך ${normalAnswer.length} אותיות` });
    }

    const result = checkGuess(guess, room.word);
    player.guesses.push({ guess, result });

    const won = result.every(r => r === 'correct');
    const lost = !won && player.guesses.length >= room.maxGuesses;

    if (won) player.won = true;
    if (lost) player.lost = true;

    socket.emit('guess_result', { guess, result, guessCount: player.guesses.length });

    const playerList = Object.entries(room.players).map(([, p]) => ({
      name: p.name,
      guessCount: p.guesses.length,
      won: p.won,
      lost: p.lost
    }));
    io.to(socket.roomCode).emit('scoreboard_updated', { players: playerList });

    if (won) {
      socket.emit('you_won', { word: room.word, guessCount: player.guesses.length });
    } else if (lost) {
      socket.emit('you_lost', { word: room.word });
    }

    const allDone = Object.values(room.players).every(p => p.won || p.lost);
    if (allDone) {
      const results = Object.values(room.players).map(p => ({
        name: p.name,
        won: p.won,
        guessCount: p.guesses.length
      }));
      io.to(socket.roomCode).emit('game_over', { word: room.word, results });
      room.started = false;
    }
  });

  socket.on('play_again', () => {
    const room = rooms[socket.roomCode];
    if (!room || room.host !== socket.id) return;
    room.started = false;
    room.word = null;
    room.topic = null;
    Object.values(room.players).forEach(p => {
      p.guesses = [];
      p.won = false;
      p.lost = false;
    });
    io.to(socket.roomCode).emit('lobby_reset', { topics: Object.keys(TOPICS) });
  });

  socket.on('disconnect', () => {
    const code = socket.roomCode;
    if (!code || !rooms[code]) return;
    const room = rooms[code];
    const playerName = room.players[socket.id]?.name;
    delete room.players[socket.id];

    if (Object.keys(room.players).length === 0) {
      delete rooms[code];
      return;
    }

    if (room.host === socket.id) {
      room.host = Object.keys(room.players)[0];
      io.to(code).emit('new_host', { name: room.players[room.host].name });
    }

    const playerList = Object.values(room.players).map(p => p.name);
    io.to(code).emit('players_updated', { players: playerList });
    if (playerName) io.to(code).emit('player_left', { name: playerName });
  });
});

const PORT = process.env.PORT || 3000;
server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n🎮 וורדל עברית לילדים רץ על פורט ${PORT}`);
  console.log(`פתח דפדפן בכתובת: http://localhost:${PORT}\n`);
});

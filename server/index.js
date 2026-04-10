const express = require('express');
const http = require('http');
const { Server } = require('socket.io');
const path = require('path');

const { initDatabase, getRandomQuestions } = require('./database');
const {
  generateCode,
  createSession,
  addPlayer,
  removePlayer,
  getSession,
  getSessionBySocket,
  getLeaderboard,
  deleteSession,
} = require('./sessionManager');

// ── Setup ────────────────────────────────────────────────────────────────────
const app = express();
const server = http.createServer(app);
const io = new Server(server);
let db = null; // initialized async below

const PORT = process.env.PORT || 3000;
const DEFAULT_CHRONO = 10;   // secondes
const MAX_QUESTIONS  = 20;

// Serve static client files
app.use(express.static(path.join(__dirname, '..', 'client', 'public')));

// ── Score Calculation ─────────────────────────────────────────────────────────
function calculateScore(elapsedSeconds, chrono) {
  const half = chrono / 2;
  if (elapsedSeconds <= half)      return 10;
  if (elapsedSeconds <= chrono)    return 5;
  return 2;  // answered after full chrono but before forced end (shouldn't normally occur)
}

// ── Game Loop ─────────────────────────────────────────────────────────────────
function sendQuestion(session) {
  session.currentQuestionIndex++;

  if (session.currentQuestionIndex >= session.questions.length) {
    endGame(session);
    return;
  }

  const q = session.questions[session.currentQuestionIndex];
  const chrono = session.chrono || DEFAULT_CHRONO;

  // Reset answered state for all players
  for (const player of session.players.values()) {
    player.answered = false;
  }

  session.questionStart = Date.now();
  session.currentQuestion = q;

  // Send question WITHOUT bonne_reponse
  io.to(session.code).emit('question', {
    index: session.currentQuestionIndex,
    total: session.questions.length,
    question: q.question,
    reponses: [q.reponse1, q.reponse2, q.reponse3, q.reponse4],
    chrono,
  });

  // Auto-advance after chrono expires
  session.questionTimer = setTimeout(() => {
    revealAnswer(session);
  }, chrono * 1000);
}

function revealAnswer(session) {
  if (session.questionTimer) {
    clearTimeout(session.questionTimer);
    session.questionTimer = null;
  }

  const q = session.currentQuestion;
  io.to(session.code).emit('answer_reveal', {
    bonne_reponse: q.bonne_reponse,
    leaderboard: getLeaderboard(session),
  });

  // Pause before next question
  setTimeout(() => {
    if (session.status === 'playing') {
      sendQuestion(session);
    }
  }, 3000);
}

function endGame(session) {
  session.status = 'finished';
  io.to(session.code).emit('game_end', {
    leaderboard: getLeaderboard(session),
  });
  // Clean up after a delay
  setTimeout(() => deleteSession(session.code), 60000);
}

// ── Socket Events ─────────────────────────────────────────────────────────────
io.on('connection', (socket) => {
  console.log(`[+] Client connecté : ${socket.id}`);

  // ── Create session ──────────────────────────────────────────────────────────
  socket.on('create_session', ({ pseudo, nbQuestions, chrono }) => {
    const nb     = Math.min(Math.max(parseInt(nbQuestions) || 10, 1), MAX_QUESTIONS);
    const timing = Math.min(Math.max(parseInt(chrono) || DEFAULT_CHRONO, 5), 60);
    const questions = getRandomQuestions(nb);

    if (questions.length === 0) {
      socket.emit('error', { message: 'Aucune question dans la base de données.' });
      return;
    }

    const code    = generateCode();
    const session = createSession(code, questions, socket.id);
    session.chrono = timing;

    addPlayer(code, socket.id, pseudo || 'Créateur');
    socket.join(code);

    socket.emit('session_created', { code });
    io.to(code).emit('players_update', {
      players: getLeaderboard(session),
      creatorId: session.creatorId,
    });

    console.log(`[SESSION] Créée: ${code} par ${pseudo} (${nb} questions, ${timing}s)`);
  });

  // ── Join session ────────────────────────────────────────────────────────────
  socket.on('join_session', ({ code, pseudo }) => {
    const upperCode = (code || '').toUpperCase().trim();
    const session   = getSession(upperCode);

    if (!session) {
      socket.emit('error', { message: 'Session introuvable. Vérifiez le code.' });
      return;
    }
    if (session.status !== 'waiting') {
      socket.emit('error', { message: 'Cette partie est déjà en cours.' });
      return;
    }
    if (!pseudo || pseudo.trim() === '') {
      socket.emit('error', { message: 'Veuillez entrer un pseudo.' });
      return;
    }

    // Check duplicate pseudos
    for (const p of session.players.values()) {
      if (p.pseudo.toLowerCase() === pseudo.toLowerCase()) {
        socket.emit('error', { message: 'Ce pseudo est déjà pris dans cette session.' });
        return;
      }
    }

    addPlayer(upperCode, socket.id, pseudo.trim());
    socket.join(upperCode);

    socket.emit('session_joined', { code: upperCode });
    io.to(upperCode).emit('players_update', {
      players: getLeaderboard(session),
      creatorId: session.creatorId,
    });

    console.log(`[SESSION] ${pseudo} a rejoint ${upperCode}`);
  });

  // ── Start game (creator only) ───────────────────────────────────────────────
  socket.on('start_game', () => {
    const session = getSessionBySocket(socket.id);
    if (!session) return;
    if (session.creatorId !== socket.id) {
      socket.emit('error', { message: 'Seul le créateur peut démarrer la partie.' });
      return;
    }
    if (session.status !== 'waiting') return;
    if (session.players.size < 1) {
      socket.emit('error', { message: 'Il faut au moins un joueur pour démarrer.' });
      return;
    }

    session.status = 'playing';
    io.to(session.code).emit('game_start');
    console.log(`[SESSION] Partie démarrée: ${session.code}`);

    sendQuestion(session);
  });

  // ── Player submits answer ───────────────────────────────────────────────────
  socket.on('submit_answer', ({ answer }) => {
    const session = getSessionBySocket(socket.id);
    if (!session || session.status !== 'playing') return;

    const player = session.players.get(socket.id);
    if (!player || player.answered) return;   // ignore double submissions

    player.answered = true;

    const elapsed   = (Date.now() - session.questionStart) / 1000;
    const correct   = answer === session.currentQuestion.bonne_reponse;
    const points    = correct ? calculateScore(elapsed, session.chrono || DEFAULT_CHRONO) : 0;

    player.score += points;

    // Acknowledge to the answering player
    socket.emit('answer_result', { correct, points, score: player.score });

    // Broadcast updated leaderboard to everyone
    io.to(session.code).emit('leaderboard_update', {
      leaderboard: getLeaderboard(session),
    });

    // If all players answered, reveal early
    const allAnswered = Array.from(session.players.values()).every(p => p.answered);
    if (allAnswered) {
      revealAnswer(session);
    }
  });

  // ── Disconnect ──────────────────────────────────────────────────────────────
  socket.on('disconnect', () => {
    console.log(`[-] Client déconnecté : ${socket.id}`);
    const session = removePlayer(socket.id);

    if (session && session.status === 'waiting') {
      io.to(session.code).emit('players_update', {
        players: getLeaderboard(session),
        creatorId: session.creatorId,
      });
    }
  });
});

// ── Start server ──────────────────────────────────────────────────────────────
initDatabase().then(database => {
  db = database;
  server.listen(PORT, () => {
    console.log('Serveur trivia lance sur http://localhost:' + PORT);
  });
}).catch(err => {
  console.error('Erreur initialisation DB:', err);
  process.exit(1);
});

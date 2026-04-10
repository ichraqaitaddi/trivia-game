// Manages all active game sessions in memory

const sessions = new Map();

/**
 * Generate a unique 6-character session code
 */
function generateCode() {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code;
  do {
    code = Array.from({ length: 6 }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  } while (sessions.has(code));
  return code;
}

/**
 * Create a new session
 */
function createSession(code, questions, creatorId) {
  const session = {
    code,
    questions,
    creatorId,
    players: new Map(),      // socketId -> { pseudo, score, answered }
    status: 'waiting',       // waiting | playing | finished
    currentQuestionIndex: -1,
    questionTimer: null,
  };
  sessions.set(code, session);
  return session;
}

/**
 * Add a player to a session
 */
function addPlayer(code, socketId, pseudo) {
  const session = sessions.get(code);
  if (!session) return null;
  session.players.set(socketId, { pseudo, score: 0, answered: false });
  return session;
}

/**
 * Remove a player from a session
 */
function removePlayer(socketId) {
  for (const [code, session] of sessions.entries()) {
    if (session.players.has(socketId)) {
      session.players.delete(socketId);
      // If creator left, clean up if still waiting
      if (session.status === 'waiting' && session.players.size === 0) {
        sessions.delete(code);
      }
      return session;
    }
  }
  return null;
}

/**
 * Get session by code
 */
function getSession(code) {
  return sessions.get(code) || null;
}

/**
 * Get session by any player socket id
 */
function getSessionBySocket(socketId) {
  for (const session of sessions.values()) {
    if (session.players.has(socketId)) return session;
  }
  return null;
}

/**
 * Get sorted leaderboard for a session
 */
function getLeaderboard(session) {
  return Array.from(session.players.entries())
    .map(([id, p]) => ({ id, pseudo: p.pseudo, score: p.score }))
    .sort((a, b) => b.score - a.score);
}

/**
 * Delete a session
 */
function deleteSession(code) {
  sessions.delete(code);
}

module.exports = {
  generateCode,
  createSession,
  addPlayer,
  removePlayer,
  getSession,
  getSessionBySocket,
  getLeaderboard,
  deleteSession,
};

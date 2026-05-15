import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { Server } from 'socket.io';
import {
  CHARACTERS,
  PLAYER_COLORS,
  createInitialState,
  applyAction,
  chooseBotAction,
  getCurrentPlayer,
  isGameOver,
  getNetWorth,
  GAME_CONFIG,
  availableActions
} from '@vietopoly/rules-engine';

const VERSION = 'v2.1-domain-vercel-ready';
const PORT = Number(process.env.PORT || 3000);
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || '*';
const ADMIN_ORIGIN = process.env.ADMIN_ORIGIN || '';
const allowedOrigins = buildAllowedOrigins(CLIENT_ORIGIN, ADMIN_ORIGIN);
const ADMIN_TOKEN = process.env.ADMIN_TOKEN || '';
const DATA_DIR = process.env.DATA_DIR || path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'data');
const HISTORY_FILE = path.join(DATA_DIR, 'match-history.json');
const LEADERBOARD_FILE = path.join(DATA_DIR, 'leaderboard.json');
const AUDIT_FILE = path.join(DATA_DIR, 'audit-events.json');

fs.mkdirSync(DATA_DIR, { recursive: true });

const app = express();
app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
app.use(cors({ origin: allowedOrigins }));
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: { origin: allowedOrigins, methods: ['GET', 'POST', 'DELETE'] },
  connectionStateRecovery: { maxDisconnectionDuration: 120_000, skipMiddlewares: true }
});


function buildAllowedOrigins(clientOrigin, adminOrigin) {
  const raw = [clientOrigin, adminOrigin].filter(Boolean).flatMap(value => String(value).split(','));
  const clean = raw.map(value => value.trim()).filter(Boolean);
  if (!clean.length || clean.includes('*')) return true;

  const escapeRegExp = value => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const matchers = clean.map(pattern => {
    if (pattern.includes('*')) {
      const regexpSource = pattern.split('*').map(escapeRegExp).join('.*');
      return new RegExp(`^${regexpSource}$`);
    }
    return pattern;
  });

  return (origin, callback) => {
    if (!origin) return callback(null, true);
    const ok = matchers.some(matcher => typeof matcher === 'string' ? matcher === origin : matcher.test(origin));
    if (ok) return callback(null, true);
    return callback(new Error(`CORS blocked origin: ${origin}`));
  };
}


const rooms = new Map();
const metrics = {
  startedAt: Date.now(),
  socketConnections: 0,
  actionsTotal: 0,
  matchesStarted: 0,
  matchesFinished: 0,
  adminActions: 0
};
let matchHistory = loadJsonFile(HISTORY_FILE, []);
let leaderboard = loadJsonFile(LEADERBOARD_FILE, []);
let auditEvents = loadJsonFile(AUDIT_FILE, []);
addAudit('server_boot', { version: VERSION, pid: process.pid });

app.get('/health', (_req, res) => res.json({ ok: true, version: VERSION, rooms: rooms.size, uptime: process.uptime() }));
app.get('/api/rooms', (_req, res) => {
  res.json([...rooms.values()].map(publicRoom));
});
app.get('/api/leaderboard', (_req, res) => {
  res.json({ leaderboard: leaderboard.slice(0, 50), updatedAt: leaderboard[0]?.updatedAt || null });
});
app.get('/metrics', (_req, res) => {
  res.type('text/plain').send(renderPrometheusMetrics());
});

app.get('/api/admin/summary', requireAdmin, (_req, res) => {
  res.json(makeAdminSummary());
});
app.get('/api/admin/rooms', requireAdmin, (_req, res) => {
  res.json([...rooms.values()].map(adminRoom));
});
app.get('/api/admin/rooms/:roomId', requireAdmin, (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
  return res.json(adminRoom(room));
});
app.post('/api/admin/rooms/:roomId/fill-bots', requireAdmin, (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
  if (room.status !== 'lobby') return res.status(409).json({ ok: false, error: 'MATCH_ALREADY_STARTED' });
  while (room.players.length < 4) room.players.push(makeBotPlayer(room.players.length));
  metrics.adminActions += 1;
  addAudit('admin_fill_bots', { roomId: room.roomId, players: room.players.length });
  io.to(room.roomId).emit('room:update', publicRoom(room));
  return res.json({ ok: true, room: adminRoom(room) });
});
app.post('/api/admin/rooms/:roomId/start', requireAdmin, (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
  if (room.status !== 'lobby') return res.status(409).json({ ok: false, error: 'MATCH_ALREADY_STARTED' });
  startRoomMatch(room, 'admin');
  metrics.adminActions += 1;
  addAudit('match_started', { roomId: room.roomId, by: 'admin' });
  return res.json({ ok: true, room: adminRoom(room) });
});
app.post('/api/admin/rooms/:roomId/end', requireAdmin, (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
  archiveRoom(room, req.body?.reason || 'admin_end');
  rooms.delete(room.roomId);
  metrics.adminActions += 1;
  addAudit('admin_end_room', { roomId: room.roomId, reason: req.body?.reason || 'admin_end' });
  io.to(room.roomId).emit('admin:room-ended', { roomId: room.roomId });
  return res.json({ ok: true });
});
app.delete('/api/admin/rooms/:roomId', requireAdmin, (req, res) => {
  const roomId = req.params.roomId.toUpperCase();
  const room = rooms.get(roomId);
  if (room) archiveRoom(room, 'admin_delete');
  rooms.delete(roomId);
  metrics.adminActions += 1;
  addAudit('admin_delete_room', { roomId });
  return res.json({ ok: true });
});
app.get('/api/admin/matches', requireAdmin, (_req, res) => {
  res.json({ matches: matchHistory });
});
app.get('/api/admin/leaderboard', requireAdmin, (_req, res) => {
  res.json({ leaderboard });
});
app.get('/api/admin/events', requireAdmin, (_req, res) => {
  res.json({ events: auditEvents.slice(0, 120) });
});
app.get('/api/admin/rooms/:roomId/replay', requireAdmin, (req, res) => {
  const room = rooms.get(req.params.roomId.toUpperCase());
  if (!room) return res.status(404).json({ ok: false, error: 'ROOM_NOT_FOUND' });
  return res.json({ roomId: room.roomId, status: room.status, replay: room.replay || [], state: room.state ? summarizeState(room.state) : null });
});
app.post('/api/admin/leaderboard/reset', requireAdmin, (_req, res) => {
  leaderboard = [];
  saveJsonFile(LEADERBOARD_FILE, leaderboard);
  addAudit('leaderboard_reset', { by: 'admin' });
  metrics.adminActions += 1;
  res.json({ ok: true, leaderboard });
});

io.on('connection', socket => {
  metrics.socketConnections += 1;

  socket.on('room:create', (payload = {}, ack = () => {}) => {
    const roomId = makeRoomId();
    const player = makeHumanPlayer(socket.id, payload, 0, true);
    const room = {
      roomId,
      hostId: socket.id,
      status: 'lobby',
      players: [player],
      state: null,
      botLoop: false,
      actionCount: 0,
      actionSeq: 0,
      replay: [],
      createdAt: Date.now(),
      updatedAt: Date.now(),
      startedBy: null
    };
    rooms.set(roomId, room);
    addAudit('room_created', { roomId, player: player.name });
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.playerId = player.id;
    ack({ ok: true, room: publicRoom(room), playerId: player.id });
    io.to(roomId).emit('room:update', publicRoom(room));
  });

  socket.on('room:join', (payload = {}, ack = () => {}) => {
    const roomId = String(payload.roomId || '').trim().toUpperCase();
    const room = rooms.get(roomId);
    if (!room) return ack({ ok: false, error: 'ROOM_NOT_FOUND' });
    if (room.status !== 'lobby') return ack({ ok: false, error: 'MATCH_ALREADY_STARTED' });
    if (room.players.length >= 4) return ack({ ok: false, error: 'ROOM_FULL' });
    const player = makeHumanPlayer(socket.id, payload, room.players.length, false);
    room.players.push(player);
    room.updatedAt = Date.now();
    addAudit('room_joined', { roomId, player: player.name });
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.playerId = player.id;
    ack({ ok: true, room: publicRoom(room), playerId: player.id });
    io.to(roomId).emit('room:update', publicRoom(room));
  });

  socket.on('room:start', (payload = {}, ack = () => {}) => {
    const room = getRoomForSocket(socket, payload.roomId);
    if (!room) return ack({ ok: false, error: 'ROOM_NOT_FOUND' });
    if (room.hostId !== socket.id) return ack({ ok: false, error: 'ONLY_HOST_CAN_START' });
    if (room.status !== 'lobby') return ack({ ok: false, error: 'MATCH_ALREADY_STARTED' });

    startRoomMatch(room, 'host');
    addAudit('match_started', { roomId: room.roomId, by: 'host' });
    ack({ ok: true });
    emitState(room);
    maybeRunServerBots(room);
  });

  socket.on('match:action', (payload = {}, ack = () => {}) => {
    const room = getRoomForSocket(socket, payload.roomId);
    if (!room || !room.state) return ack({ ok: false, error: 'MATCH_NOT_FOUND' });
    const action = payload.action || {};
    const playerId = socket.data.playerId;
    const current = getCurrentPlayer(room.state);
    if (!current || current.id !== playerId) return ack({ ok: false, error: 'NOT_YOUR_TURN' });
    if (current.isBot) return ack({ ok: false, error: 'BOT_TURN' });
    const actionType = String(action.type || '').toUpperCase();
    const allowed = availableActions(room.state, playerId);
    if (!allowed.includes(actionType)) return ack({ ok: false, error: `ACTION_NOT_ALLOWED:${actionType}` });
    const now = Date.now();
    if (socket.data.lastActionAt && now - socket.data.lastActionAt < 220) return ack({ ok: false, error: 'ACTION_RATE_LIMIT' });
    socket.data.lastActionAt = now;
    const before = room.state;
    room.state = applyAction(room.state, { type: actionType, actorId: playerId });
    room.actionCount += 1;
    room.actionSeq = (room.actionSeq || 0) + 1;
    room.updatedAt = Date.now();
    metrics.actionsTotal += 1;
    appendReplay(room, {
      seq: room.actionSeq, type: actionType, source: 'human', actorId: playerId, actorName: current.name,
      before, after: room.state
    });
    ack({ ok: true });
    emitState(room, {
      type: actionType,
      actorId: playerId,
      actorName: current.name,
      source: 'human',
      seq: room.actionSeq
    });
    archiveIfFinished(room);
    maybeRunServerBots(room);
  });

  socket.on('disconnect', () => {
    const roomId = socket.data.roomId;
    const room = rooms.get(roomId);
    if (!room || room.status !== 'lobby') return;
    room.players = room.players.filter(p => p.socketId !== socket.id);
    room.updatedAt = Date.now();
    if (!room.players.length) rooms.delete(roomId);
    else {
      if (room.hostId === socket.id) {
        room.hostId = room.players[0].socketId;
        room.players[0].isHost = true;
      }
      io.to(roomId).emit('room:update', publicRoom(room));
    }
  });
});

function requireAdmin(req, res, next) {
  if (!ADMIN_TOKEN) return next();
  const provided = req.get('x-admin-token') || req.query.token || '';
  if (provided !== ADMIN_TOKEN) return res.status(401).json({ ok: false, error: 'ADMIN_TOKEN_REQUIRED' });
  return next();
}

function startRoomMatch(room, startedBy) {
  while (room.players.length < 4) room.players.push(makeBotPlayer(room.players.length));
  room.state = createInitialState({
    seed: `${Date.now()}:${room.roomId}`,
    mode: 'online',
    roomId: room.roomId,
    playerConfigs: room.players.map((p, index) => ({
      id: p.id,
      name: p.name,
      characterId: p.characterId,
      color: p.color || PLAYER_COLORS[index],
      isBot: p.isBot,
      botLevel: p.botLevel || 'normal'
    }))
  });
  room.status = 'running';
  room.replay = [];
  room.startedAt = Date.now();
  room.updatedAt = Date.now();
  room.startedBy = startedBy;
  metrics.matchesStarted += 1;
}

function makeRoomId() {
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let id = '';
  for (let i = 0; i < 5; i += 1) {
    id += alphabet[Math.floor(Math.random() * alphabet.length)];
  }
  return rooms.has(id) ? makeRoomId() : id;
}

function getRoomForSocket(socket, explicitRoomId) {
  const roomId = String(explicitRoomId || socket.data.roomId || '').trim().toUpperCase();
  return rooms.get(roomId);
}

function makeHumanPlayer(socketId, payload, index, isHost) {
  const character = CHARACTERS.find(c => c.id === payload.characterId) || CHARACTERS[index % CHARACTERS.length];
  return {
    id: `u_${socketId.slice(0, 6)}`,
    socketId,
    name: String(payload.name || `Player ${index + 1}`).slice(0, 18),
    characterId: character.id,
    characterEmoji: payload.characterEmoji || character.emoji,
    color: payload.color || character.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
    isBot: false,
    isHost
  };
}

function makeBotPlayer(index) {
  const ch = CHARACTERS[(index + 3) % CHARACTERS.length];
  return {
    id: `bot${index + 1}`,
    socketId: null,
    name: ['Bot Sen', 'Bot Gió', 'Bot Cà Phê', 'Bot Rồng'][index] || `Bot ${index + 1}`,
    characterId: ch.id,
    characterEmoji: ch.emoji,
    color: PLAYER_COLORS[index % PLAYER_COLORS.length],
    isBot: true,
    botLevel: index === 1 ? 'easy' : index === 2 ? 'normal' : 'hard',
    isHost: false
  };
}

function publicRoom(room) {
  return {
    roomId: room.roomId,
    hostId: room.hostId,
    status: room.status,
    players: room.players.map(p => ({
      id: p.id,
      socketId: p.socketId,
      name: p.name,
      characterId: p.characterId,
      characterEmoji: p.characterEmoji,
      color: p.color,
      isBot: p.isBot,
      isHost: p.socketId === room.hostId
    }))
  };
}

function adminRoom(room) {
  return {
    ...publicRoom(room),
    actionCount: room.actionCount || 0,
    createdAt: room.createdAt,
    updatedAt: room.updatedAt,
    startedAt: room.startedAt || null,
    startedBy: room.startedBy || null,
    state: room.state ? summarizeState(room.state) : null,
    replayCount: room.replay?.length || 0
  };
}

function summarizeState(state) {
  const winner = state.players.find(p => p.id === state.winnerId);
  return {
    matchId: state.id,
    turn: state.turn,
    round: state.round,
    phase: state.phase,
    currentPlayer: getCurrentPlayer(state)?.name || null,
    winnerId: state.winnerId || null,
    winnerName: winner?.name || null,
    players: state.players.map(p => ({
      id: p.id,
      name: p.name,
      cash: p.cash,
      position: p.position,
      bankrupt: p.bankrupt,
      isBot: p.isBot,
      netWorth: getNetWorth(state, p.id)
    })),
    lastLog: state.log?.slice(-5) || []
  };
}

function emitState(room, action = null) {
  for (const player of room.players) {
    if (player.socketId) {
      io.to(player.socketId).emit('match:state', {
        state: room.state,
        playerId: player.id,
        roomId: room.roomId,
        action
      });
    }
  }
}

function maybeRunServerBots(room) {
  if (room.botLoop || !room.state || isGameOver(room.state)) return;
  const current = getCurrentPlayer(room.state);
  if (!current?.isBot) return;
  room.botLoop = true;
  setTimeout(() => {
    try {
      const botAction = chooseBotAction(room.state);
      if (!botAction) return;
      const before = room.state;
      room.state = applyAction(room.state, { type: botAction.type, actorId: current.id });
      room.actionCount += 1;
      room.actionSeq = (room.actionSeq || 0) + 1;
      room.updatedAt = Date.now();
      metrics.actionsTotal += 1;
      appendReplay(room, {
        seq: room.actionSeq, type: botAction.type, source: 'bot', actorId: current.id, actorName: current.name,
        before, after: room.state
      });
      emitState(room, {
        type: botAction.type,
        actorId: current.id,
        actorName: current.name,
        source: 'bot',
        seq: room.actionSeq
      });
      archiveIfFinished(room);
    } finally {
      room.botLoop = false;
      if (!isGameOver(room.state) && getCurrentPlayer(room.state)?.isBot) {
        setTimeout(() => maybeRunServerBots(room), 1600);
      }
    }
  }, GAME_CONFIG.botActionDelayMs + GAME_CONFIG.botPauseBetweenActionsMs + 700);
}

function archiveIfFinished(room) {
  if (!room.state || !isGameOver(room.state) || room.archived) return;
  archiveRoom(room, 'gameover');
  room.archived = true;
}

function archiveRoom(room, status = 'finished') {
  const state = room.state;
  const winner = state?.players?.find(p => p.id === state.winnerId);
  const entry = {
    roomId: room.roomId,
    matchId: state?.id || room.roomId,
    status,
    winnerId: winner?.id || null,
    winnerName: winner?.name || null,
    turn: state?.turn || 0,
    round: state?.round || 0,
    players: state?.players?.map(p => ({
      id: p.id,
      name: p.name,
      cash: p.cash,
      bankrupt: p.bankrupt,
      isBot: p.isBot,
      netWorth: state ? getNetWorth(state, p.id) : 0
    })) || room.players.map(p => ({ id: p.id, name: p.name, isBot: p.isBot })),
    actionCount: room.actionCount || 0,
    replay: (room.replay || []).slice(-180),
    startedAt: room.startedAt || null,
    endedAt: Date.now(),
    lastLog: state?.log?.slice(-12) || []
  };
  matchHistory = [entry, ...matchHistory.filter(m => m.matchId !== entry.matchId)].slice(0, 100);
  saveJsonFile(HISTORY_FILE, matchHistory);
  if (state && state.players?.length) updateLeaderboardFromMatch(entry);
  addAudit('match_archived', { roomId: entry.roomId, matchId: entry.matchId, status, winner: entry.winnerName, actions: entry.actionCount });
  metrics.matchesFinished += 1;
}

function loadJsonFile(filePath, fallback) {
  try {
    if (!fs.existsSync(filePath)) return fallback;
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf8'));
    return Array.isArray(fallback) ? (Array.isArray(parsed) ? parsed : fallback) : parsed;
  } catch (err) {
    console.warn(`[vietopoly-server] cannot load ${path.basename(filePath)}:`, err.message);
    return fallback;
  }
}

function saveJsonFile(filePath, data) {
  try {
    fs.writeFileSync(filePath, JSON.stringify(data, null, 2));
  } catch (err) {
    console.warn(`[vietopoly-server] cannot save ${path.basename(filePath)}:`, err.message);
  }
}

function addAudit(type, detail = {}) {
  const event = { id: `${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 7)}`, at: Date.now(), type, detail };
  auditEvents = [event, ...auditEvents].slice(0, 250);
  saveJsonFile(AUDIT_FILE, auditEvents);
}

function updateLeaderboardFromMatch(entry) {
  if (!entry?.players?.length) return;
  const table = new Map(leaderboard.map(row => [row.key, row]));
  for (const p of entry.players) {
    const key = `${p.isBot ? 'bot' : 'human'}:${String(p.name || p.id).toLowerCase()}`;
    const row = table.get(key) || { key, name: p.name || p.id, isBot: Boolean(p.isBot), games: 0, wins: 0, bankrupts: 0, totalNetWorth: 0, bestNetWorth: 0, lastRoomId: null, updatedAt: null };
    row.name = p.name || row.name;
    row.games += 1;
    if (entry.winnerName && p.name === entry.winnerName) row.wins += 1;
    if (p.bankrupt) row.bankrupts += 1;
    row.totalNetWorth += p.netWorth || 0;
    row.bestNetWorth = Math.max(row.bestNetWorth || 0, p.netWorth || 0);
    row.avgNetWorth = Math.round(row.totalNetWorth / Math.max(1, row.games));
    row.winRate = Math.round((row.wins / Math.max(1, row.games)) * 100);
    row.lastRoomId = entry.roomId;
    row.updatedAt = Date.now();
    table.set(key, row);
  }
  leaderboard = [...table.values()].sort((a, b) => (b.wins - a.wins) || (b.avgNetWorth - a.avgNetWorth) || (b.bestNetWorth - a.bestNetWorth)).slice(0, 100);
  saveJsonFile(LEADERBOARD_FILE, leaderboard);
}

function appendReplay(room, { seq, type, source, actorId, actorName, before, after }) {
  const entry = {
    seq,
    at: Date.now(),
    type,
    source,
    actorId,
    actorName,
    before: compactState(before),
    after: compactState(after),
    roll: after?.lastRoll || null,
    decision: after?.pendingDecision || null,
    log: after?.log?.slice(-4) || []
  };
  room.replay = [...(room.replay || []), entry].slice(-220);
  addAudit('match_action', { roomId: room.roomId, seq, type, source, actor: actorName, phase: after?.phase });
}

function compactState(state) {
  if (!state) return null;
  return {
    turn: state.turn,
    round: state.round,
    phase: state.phase,
    currentPlayer: getCurrentPlayer(state)?.name || null,
    players: state.players.map(p => ({ id: p.id, name: p.name, cash: p.cash, position: p.position, jailTurns: p.jailTurns, bankrupt: p.bankrupt, netWorth: getNetWorth(state, p.id) })),
    pendingDecision: state.pendingDecision,
    lastRoll: state.lastRoll
  };
}

function makeAdminSummary() {
  const allRooms = [...rooms.values()];
  const publicRooms = allRooms.map(adminRoom);
  const players = allRooms.flatMap(r => r.players);
  return {
    ok: true,
    version: VERSION,
    node: process.version,
    pid: process.pid,
    summary: {
      roomsTotal: allRooms.length,
      roomsLobby: allRooms.filter(r => r.status === 'lobby').length,
      roomsRunning: allRooms.filter(r => r.status === 'running').length,
      playersTotal: players.length,
      humanPlayers: players.filter(p => !p.isBot).length,
      botPlayers: players.filter(p => p.isBot).length,
      actionsTotal: metrics.actionsTotal,
      socketConnections: metrics.socketConnections,
      matchesStarted: metrics.matchesStarted,
      matchesFinished: metrics.matchesFinished,
      adminActions: metrics.adminActions,
      uptimeSeconds: process.uptime(),
      memoryRssMb: Math.round(process.memoryUsage().rss / 1024 / 1024),
      leaderboardRows: leaderboard.length,
      auditEvents: auditEvents.length
    },
    rooms: publicRooms,
    recentMatches: matchHistory.slice(0, 8),
    leaderboard: leaderboard.slice(0, 8),
    events: auditEvents.slice(0, 12),
    dataFiles: { history: HISTORY_FILE, leaderboard: LEADERBOARD_FILE, audit: AUDIT_FILE }
  };
}

function renderPrometheusMetrics() {
  const allRooms = [...rooms.values()];
  const players = allRooms.flatMap(r => r.players);
  const lines = [
    '# HELP vietopoly_rooms_total Current number of rooms.',
    '# TYPE vietopoly_rooms_total gauge',
    `vietopoly_rooms_total ${allRooms.length}`,
    '# HELP vietopoly_rooms_lobby Current number of lobby rooms.',
    '# TYPE vietopoly_rooms_lobby gauge',
    `vietopoly_rooms_lobby ${allRooms.filter(r => r.status === 'lobby').length}`,
    '# HELP vietopoly_rooms_running Current number of running rooms.',
    '# TYPE vietopoly_rooms_running gauge',
    `vietopoly_rooms_running ${allRooms.filter(r => r.status === 'running').length}`,
    '# HELP vietopoly_players_total Current number of players in rooms.',
    '# TYPE vietopoly_players_total gauge',
    `vietopoly_players_total ${players.length}`,
    '# HELP vietopoly_actions_total Number of game actions processed by the server.',
    '# TYPE vietopoly_actions_total counter',
    `vietopoly_actions_total ${metrics.actionsTotal}`,
    '# HELP vietopoly_matches_started_total Number of online matches started since boot.',
    '# TYPE vietopoly_matches_started_total counter',
    `vietopoly_matches_started_total ${metrics.matchesStarted}`,
    '# HELP vietopoly_matches_finished_total Number of online matches archived since boot.',
    '# TYPE vietopoly_matches_finished_total counter',
    `vietopoly_matches_finished_total ${metrics.matchesFinished}`,
    '# HELP vietopoly_process_uptime_seconds Server process uptime.',
    '# TYPE vietopoly_process_uptime_seconds gauge',
    `vietopoly_process_uptime_seconds ${process.uptime()}`,
    '# HELP vietopoly_memory_rss_bytes Resident memory usage.',
    '# TYPE vietopoly_memory_rss_bytes gauge',
    `vietopoly_memory_rss_bytes ${process.memoryUsage().rss}`,
    '# HELP vietopoly_leaderboard_rows Leaderboard rows stored.',
    '# TYPE vietopoly_leaderboard_rows gauge',
    `vietopoly_leaderboard_rows ${leaderboard.length}`,
    '# HELP vietopoly_audit_events Stored audit events.',
    '# TYPE vietopoly_audit_events gauge',
    `vietopoly_audit_events ${auditEvents.length}`
  ];
  return `${lines.join('\n')}\n`;
}

server.listen(PORT, () => {
  console.log(`[vietopoly-server] ${VERSION} listening on :${PORT}`);
  if (ADMIN_TOKEN) console.log('[vietopoly-server] admin API protected by ADMIN_TOKEN');
  else console.log('[vietopoly-server] admin API open for local demo. Set ADMIN_TOKEN in production.');
});

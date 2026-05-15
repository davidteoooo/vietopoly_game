import './style.css';

const VERSION = 'v2.1 • DOMAIN DEPLOY READY';
const REFRESH_MS = 3000;
const state = {
  apiBase: localStorage.getItem('vietopoly_admin_api') || defaultApiBase(),
  token: localStorage.getItem('vietopoly_admin_token') || '',
  timer: null,
  history: [],
  lastData: null,
  selectedRoomId: null,
  selectedReplay: null
};

function defaultApiBase() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');
  if (location.port === '5174') return `${location.protocol}//${location.hostname}:3000`;
  return location.origin;
}

const app = document.querySelector('#app');
app.innerHTML = `
  <main class="app-shell">
    <header class="topbar">
      <section class="brand">
        <div class="logo">🛠️</div>
        <div>
          <h1>Vietopoly System Center</h1>
          <div class="subtitle">Dashboard admin riêng: monitor realtime, replay hành động, audit log, leaderboard và health.</div>
        </div>
      </section>
      <section class="controls">
        <input id="apiBase" class="input" placeholder="API server" />
        <input id="token" class="input" placeholder="ADMIN_TOKEN nếu có" type="password" />
        <button id="saveConfig" class="btn secondary">Lưu cấu hình</button>
        <button id="refreshNow" class="btn">Refresh</button>
        <a id="openGame" class="btn ghost" href="http://localhost:5173" target="_blank" rel="noreferrer">Mở game</a>
      </section>
    </header>

    <section class="status-line">
      <span id="statusDot" class="dot"></span>
      <span id="statusText">Đang kết nối server...</span>
      <span class="pill">${VERSION}</span>
      <span id="lastUpdated" class="pill">--:--:--</span>
    </section>

    <section class="grid metrics" id="metrics"></section>

    <section class="grid main-grid">
      <article class="card wide-card">
        <div class="card-header">
          <div>
            <div class="card-title">Room online</div>
            <div class="card-sub">Theo dõi room, quản lý trận, mở replay hành động để debug lỗi online.</div>
          </div>
          <select id="roomFilter" class="select">
            <option value="all">Tất cả</option>
            <option value="lobby">Lobby</option>
            <option value="running">Running</option>
          </select>
        </div>
        <div class="card-body" id="roomsPanel"></div>
      </article>

      <aside class="grid side-stack">
        <article class="card">
          <div class="card-header"><div><div class="card-title">Realtime chart</div><div class="card-sub">Action/room/player theo từng lần refresh.</div></div></div>
          <div class="card-body"><div id="chart" class="chart-wrap"></div></div>
        </article>
        <article class="card">
          <div class="card-header"><div><div class="card-title">Server detail</div><div class="card-sub">Runtime, memory, endpoint và file dữ liệu.</div></div></div>
          <div class="card-body" id="serverPanel"></div>
        </article>
      </aside>
    </section>

    <section class="grid triple-grid">
      <article class="card">
        <div class="card-header"><div><div class="card-title">Leaderboard</div><div class="card-sub">Tự cập nhật khi match online được archive.</div></div><button id="resetLeaderboard" class="btn small danger">Reset</button></div>
        <div class="card-body" id="leaderboardPanel"></div>
      </article>
      <article class="card">
        <div class="card-header"><div><div class="card-title">Audit events</div><div class="card-sub">Dấu vết vận hành: room, action, archive, admin.</div></div></div>
        <div class="card-body" id="eventsPanel"></div>
      </article>
      <article class="card">
        <div class="card-header"><div><div class="card-title">Replay inspector</div><div class="card-sub">Chọn room running rồi bấm Replay để xem timeline.</div></div></div>
        <div class="card-body" id="replayPanel"></div>
      </article>
    </section>

    <section class="grid main-grid">
      <article class="card">
        <div class="card-header"><div><div class="card-title">Lịch sử trận gần đây</div><div class="card-sub">Lưu trong apps/server/data/match-history.json.</div></div></div>
        <div class="card-body" id="historyPanel"></div>
      </article>
      <article class="card">
        <div class="card-header"><div><div class="card-title">Nhật ký dashboard</div><div class="card-sub">Log thao tác của dashboard admin.</div></div></div>
        <div class="card-body"><div class="log-list" id="adminLog"></div></div>
      </article>
    </section>

    <p class="footer-note">Docker/Nginx: game ở <strong>/</strong>, admin ở <strong>/admin/</strong>, API ở <strong>/api/</strong>, metrics ở <strong>/metrics</strong>.</p>
  </main>
`;

const el = {
  apiBase: document.querySelector('#apiBase'),
  token: document.querySelector('#token'),
  saveConfig: document.querySelector('#saveConfig'),
  refreshNow: document.querySelector('#refreshNow'),
  statusDot: document.querySelector('#statusDot'),
  statusText: document.querySelector('#statusText'),
  lastUpdated: document.querySelector('#lastUpdated'),
  metrics: document.querySelector('#metrics'),
  roomsPanel: document.querySelector('#roomsPanel'),
  roomFilter: document.querySelector('#roomFilter'),
  chart: document.querySelector('#chart'),
  serverPanel: document.querySelector('#serverPanel'),
  historyPanel: document.querySelector('#historyPanel'),
  adminLog: document.querySelector('#adminLog'),
  openGame: document.querySelector('#openGame'),
  leaderboardPanel: document.querySelector('#leaderboardPanel'),
  eventsPanel: document.querySelector('#eventsPanel'),
  replayPanel: document.querySelector('#replayPanel'),
  resetLeaderboard: document.querySelector('#resetLeaderboard')
};

el.apiBase.value = state.apiBase;
el.token.value = state.token;
updateGameLink();

el.saveConfig.addEventListener('click', () => {
  state.apiBase = el.apiBase.value.trim().replace(/\/$/, '') || defaultApiBase();
  state.token = el.token.value.trim();
  localStorage.setItem('vietopoly_admin_api', state.apiBase);
  if (state.token) localStorage.setItem('vietopoly_admin_token', state.token);
  else localStorage.removeItem('vietopoly_admin_token');
  updateGameLink();
  addLog('Đã lưu cấu hình admin dashboard.');
  loadDashboard(true);
});
el.refreshNow.addEventListener('click', () => loadDashboard(true));
el.roomFilter.addEventListener('change', () => renderAll(state.lastData));
el.resetLeaderboard.addEventListener('click', async () => {
  if (!confirm('Reset leaderboard hiện tại?')) return;
  try {
    await fetchAdmin('/api/admin/leaderboard/reset', { method: 'POST', body: '{}' });
    addLog('Đã reset leaderboard.');
    await loadDashboard(true);
  } catch (err) {
    addLog(`Reset leaderboard lỗi: ${err.message}`);
  }
});

loadDashboard(true);
state.timer = window.setInterval(() => loadDashboard(false), REFRESH_MS);

function updateGameLink() {
  const envGameUrl = import.meta.env.VITE_GAME_URL;
  if (envGameUrl) {
    el.openGame.href = envGameUrl;
    return;
  }
  const url = new URL(location.href);
  el.openGame.href = url.port === '5174' ? `${url.protocol}//${url.hostname}:5173` : `${url.origin}/`;
}

async function fetchAdmin(path, options = {}) {
  const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
  if (state.token) headers['x-admin-token'] = state.token;
  const response = await fetch(`${state.apiBase}${path}`, { ...options, headers });
  if (response.status === 401) throw new Error('ADMIN_TOKEN_REQUIRED');
  if (!response.ok) throw new Error(`${response.status} ${await response.text()}`);
  return response.json();
}

async function loadDashboard(showLoading) {
  if (showLoading) setStatus('loading', 'Đang tải dữ liệu admin API...');
  try {
    const data = await fetchAdmin('/api/admin/summary');
    state.lastData = data;
    pushSnapshot(data);
    renderAll(data);
    setStatus('ok', `Kết nối OK tới ${state.apiBase}`);
    el.lastUpdated.textContent = `Cập nhật ${new Date().toLocaleTimeString()}`;
  } catch (error) {
    setStatus('bad', error.message === 'ADMIN_TOKEN_REQUIRED' ? 'Server đang bật ADMIN_TOKEN. Nhập token rồi bấm Lưu cấu hình.' : `Không đọc được server: ${error.message}`);
    addLog(`Lỗi refresh: ${error.message}`);
  }
}

function renderAll(data) {
  if (!data) return;
  renderMetrics(data);
  renderRooms(data.rooms || []);
  renderChart();
  renderServer(data);
  renderHistory(data.recentMatches || []);
  renderLeaderboard(data.leaderboard || []);
  renderEvents(data.events || []);
  renderReplay();
}

function setStatus(kind, text) {
  el.statusDot.className = `dot ${kind === 'ok' ? 'ok' : kind === 'bad' ? 'bad' : ''}`;
  el.statusText.textContent = text;
}

function metric(label, value, hint, accent) {
  return `<article class="card metric-card" style="--accent:${accent}"><div class="metric-label">${escapeHtml(label)}</div><div class="metric-value">${escapeHtml(String(value))}</div><div class="metric-hint">${escapeHtml(hint)}</div></article>`;
}

function renderMetrics(data) {
  const s = data.summary || {};
  el.metrics.innerHTML = [
    metric('ROOMS', s.roomsTotal ?? 0, `Lobby ${s.roomsLobby ?? 0} • Running ${s.roomsRunning ?? 0}`, 'var(--cyan)'),
    metric('PLAYERS', s.playersTotal ?? 0, `Human ${s.humanPlayers ?? 0} • Bot ${s.botPlayers ?? 0}`, 'var(--pink)'),
    metric('ACTIONS', s.actionsTotal ?? 0, `Socket connects ${s.socketConnections ?? 0}`, 'var(--orange)'),
    metric('SYSTEM', `${s.memoryRssMb ?? 0}MB`, `LB ${s.leaderboardRows ?? 0} • Events ${s.auditEvents ?? 0}`, 'var(--green)')
  ].join('');
}

function renderRooms(rooms) {
  const filter = el.roomFilter.value;
  const visible = rooms.filter(room => filter === 'all' || room.status === filter);
  if (!visible.length) {
    el.roomsPanel.innerHTML = `<div class="empty">Không có room ${filter === 'all' ? '' : filter}. Mở game → Online → Tạo phòng để test realtime.</div>`;
    return;
  }
  el.roomsPanel.innerHTML = `<table class="table"><thead><tr><th>Room</th><th>Người chơi</th><th>State</th><th>Admin action</th></tr></thead><tbody>${visible.map(renderRoomRow).join('')}</tbody></table>`;
  el.roomsPanel.querySelectorAll('[data-action]').forEach(btn => btn.addEventListener('click', () => runRoomAction(btn.dataset.roomId, btn.dataset.action)));
}

function renderRoomRow(room) {
  const players = (room.players || []).map(p => `<div class="player-line"><span>${escapeHtml(p.characterEmoji || '🙂')} ${escapeHtml(p.name || p.id)} ${p.isBot ? '<span class="badge">AI</span>' : ''}</span><span>${p.isHost ? 'host' : ''}</span></div>`).join('');
  const gameState = room.state ? `Lượt ${room.state.turn} • ${escapeHtml(room.state.phase || '')}<br/>Hiện tại: <strong>${escapeHtml(room.state.currentPlayer || '-')}</strong><br/><span class="card-sub">Replay ${room.replayCount || 0}</span>` : `Tạo lúc ${formatTime(room.createdAt)}<br/>Chưa start`;
  return `<tr><td><strong>${escapeHtml(room.roomId)}</strong><br/><span class="badge ${escapeHtml(room.status)}">${escapeHtml(room.status.toUpperCase())}</span></td><td><div class="players">${players}</div></td><td>${gameState}<br/><span class="card-sub">Actions ${room.actionCount || 0}</span></td><td><div class="room-actions"><button class="btn small warn" data-action="fill" data-room-id="${escapeAttr(room.roomId)}">Fill bot</button><button class="btn small" data-action="start" data-room-id="${escapeAttr(room.roomId)}">Start</button><button class="btn small secondary" data-action="replay" data-room-id="${escapeAttr(room.roomId)}">Replay</button><button class="btn small danger" data-action="end" data-room-id="${escapeAttr(room.roomId)}">End</button><button class="btn small ghost-dark" data-action="delete" data-room-id="${escapeAttr(room.roomId)}">Delete</button></div></td></tr>`;
}

async function runRoomAction(roomId, action) {
  const label = `${action.toUpperCase()} room ${roomId}`;
  try {
    addLog(`Đang chạy ${label}...`);
    if (action === 'delete') await fetchAdmin(`/api/admin/rooms/${roomId}`, { method: 'DELETE' });
    else if (action === 'end') await fetchAdmin(`/api/admin/rooms/${roomId}/end`, { method: 'POST', body: JSON.stringify({ reason: 'admin_dashboard_end' }) });
    else if (action === 'fill') await fetchAdmin(`/api/admin/rooms/${roomId}/fill-bots`, { method: 'POST', body: '{}' });
    else if (action === 'start') await fetchAdmin(`/api/admin/rooms/${roomId}/start`, { method: 'POST', body: '{}' });
    else if (action === 'replay') {
      const replay = await fetchAdmin(`/api/admin/rooms/${roomId}/replay`);
      state.selectedRoomId = roomId;
      state.selectedReplay = replay;
      renderReplay();
      addLog(`Đã tải replay room ${roomId}.`);
      return;
    }
    addLog(`OK: ${label}.`);
    await loadDashboard(true);
  } catch (error) {
    addLog(`Lỗi ${label}: ${error.message}`);
  }
}

function pushSnapshot(data) {
  const s = data.summary || {};
  const previous = state.history[state.history.length - 1];
  const previousActions = previous?.actionsTotal ?? s.actionsTotal ?? 0;
  state.history.push({ at: Date.now(), rooms: s.roomsTotal || 0, players: s.playersTotal || 0, actionsTotal: s.actionsTotal || 0, actionDelta: Math.max(0, (s.actionsTotal || 0) - previousActions) });
  state.history = state.history.slice(-24);
}

function renderChart() {
  const values = state.history.map(x => Math.max(x.actionDelta, x.rooms, x.players));
  const max = Math.max(1, ...values);
  el.chart.innerHTML = state.history.map(point => {
    const height = Math.max(5, Math.round((Math.max(point.actionDelta, point.rooms, point.players) / max) * 100));
    const title = `${new Date(point.at).toLocaleTimeString()} • rooms ${point.rooms} • players ${point.players} • actions +${point.actionDelta}`;
    return `<div class="bar" style="height:${height}%" title="${escapeAttr(title)}"></div>`;
  }).join('');
  while (el.chart.children.length < 24) {
    const ghost = document.createElement('div');
    ghost.className = 'bar'; ghost.style.height = '4px'; ghost.style.opacity = '.22'; el.chart.prepend(ghost);
  }
}

function renderServer(data) {
  const s = data.summary || {};
  const files = data.dataFiles || {};
  el.serverPanel.innerHTML = `<div class="history-list"><div class="history-item"><strong>Version:</strong> ${escapeHtml(data.version || '-')}</div><div class="history-item"><strong>Node:</strong> ${escapeHtml(data.node || '-')} • <strong>PID:</strong> ${escapeHtml(String(data.pid || '-'))}</div><div class="history-item"><strong>Uptime:</strong> ${fmtSeconds(s.uptimeSeconds || 0)} • <strong>RSS:</strong> ${s.memoryRssMb || 0}MB</div><div class="history-item"><strong>Prometheus:</strong> <a href="${escapeAttr(state.apiBase)}/metrics" target="_blank" rel="noreferrer">/metrics</a> • <strong>Health:</strong> <a href="${escapeAttr(state.apiBase)}/health" target="_blank" rel="noreferrer">/health</a></div><div class="history-item tiny"><strong>Data:</strong><br/>${escapeHtml(files.history || '')}<br/>${escapeHtml(files.leaderboard || '')}<br/>${escapeHtml(files.audit || '')}</div></div>`;
}

function renderHistory(history) {
  if (!history.length) { el.historyPanel.innerHTML = `<div class="empty">Chưa có lịch sử trận.</div>`; return; }
  el.historyPanel.innerHTML = `<div class="history-list">${history.slice(0, 10).map(match => `<div class="history-item"><strong>${escapeHtml(match.roomId || match.matchId || '-')}</strong> <span class="badge ${escapeHtml(match.status || 'finished')}">${escapeHtml(match.status || 'finished')}</span><br/>Winner: <strong>${escapeHtml(match.winnerName || 'chưa có')}</strong> • Lượt ${match.turn || 0} • Actions ${match.actionCount || 0} • Replay ${(match.replay || []).length}<br/><span class="card-sub">${formatTime(match.endedAt)}</span></div>`).join('')}</div>`;
}

function renderLeaderboard(rows) {
  if (!rows.length) { el.leaderboardPanel.innerHTML = `<div class="empty">Leaderboard chưa có dữ liệu. Kết thúc một trận online để cập nhật.</div>`; return; }
  el.leaderboardPanel.innerHTML = `<table class="table compact"><thead><tr><th>#</th><th>Tên</th><th>Win</th><th>NW TB</th></tr></thead><tbody>${rows.map((r, i) => `<tr><td>${i + 1}</td><td><strong>${escapeHtml(r.name)}</strong> ${r.isBot ? '<span class="badge">AI</span>' : ''}<br/><span class="card-sub">${r.games} trận • winrate ${r.winRate || 0}%</span></td><td>${r.wins}</td><td>${r.avgNetWorth || 0}K</td></tr>`).join('')}</tbody></table>`;
}

function renderEvents(events) {
  if (!events.length) { el.eventsPanel.innerHTML = `<div class="empty">Chưa có audit event.</div>`; return; }
  el.eventsPanel.innerHTML = `<div class="log-list">${events.slice(0, 14).map(e => `<div class="log-item"><strong>${formatTime(e.at)}</strong> — ${escapeHtml(e.type)}<br/><span class="card-sub">${escapeHtml(JSON.stringify(e.detail || {}))}</span></div>`).join('')}</div>`;
}

function renderReplay() {
  const replay = state.selectedReplay;
  if (!replay) { el.replayPanel.innerHTML = `<div class="empty">Chọn một room rồi bấm Replay để xem timeline.</div>`; return; }
  const items = replay.replay || [];
  if (!items.length) { el.replayPanel.innerHTML = `<div class="empty">Room ${escapeHtml(replay.roomId)} chưa có action replay.</div>`; return; }
  el.replayPanel.innerHTML = `<div class="history-list replay-list"><div class="history-item"><strong>Room ${escapeHtml(replay.roomId)}</strong> • ${escapeHtml(replay.status)} • ${items.length} action</div>${items.slice(-16).reverse().map(item => `<div class="history-item"><strong>#${item.seq} ${escapeHtml(item.type)}</strong> • ${escapeHtml(item.actorName || item.actorId || '-')} • ${escapeHtml(item.source || '-')}<br/><span class="card-sub">${formatTime(item.at)} • ${item.roll ? `🎲 ${item.roll.d1}+${item.roll.d2}=${item.roll.steps}` : 'no dice'} • ${item.after?.phase || ''}</span><br/><span class="tiny">${escapeHtml((item.log || []).slice(-1)[0] || '')}</span></div>`).join('')}</div>`;
}

function addLog(message) {
  const item = document.createElement('div');
  item.className = 'log-item';
  item.innerHTML = `<strong>${new Date().toLocaleTimeString()}</strong> — ${escapeHtml(message)}`;
  el.adminLog.prepend(item);
  while (el.adminLog.children.length > 8) el.adminLog.lastElementChild.remove();
}

function formatTime(value) {
  if (!value) return '-';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '-';
  return date.toLocaleString();
}
function fmtSeconds(seconds) { const s = Math.floor(seconds || 0); const h = Math.floor(s / 3600); const m = Math.floor((s % 3600) / 60); const rest = s % 60; return h ? `${h}h ${m}m ${rest}s` : `${m}m ${rest}s`; }
function escapeHtml(value) { return String(value).replace(/[&<>'"]/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', "'": '&#39;', '"': '&quot;' }[ch])); }
function escapeAttr(value) { return escapeHtml(value); }

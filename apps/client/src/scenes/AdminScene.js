import { addButton, addTitle, drawPanel } from '../ui.js';
import { getAudio } from '../audio.js';

function getApiBase() {
  return import.meta.env.VITE_API_URL || (location.port === '5173'
    ? `${location.protocol}//${location.hostname}:3000`
    : location.origin);
}

function fmtSeconds(seconds = 0) {
  const s = Math.floor(seconds);
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rest = s % 60;
  return h ? `${h}h ${m}m ${rest}s` : `${m}m ${rest}s`;
}

function safeJson(value) {
  try { return JSON.stringify(value, null, 2); } catch (_) { return String(value); }
}

export default class AdminScene extends Phaser.Scene {
  constructor() { super('AdminScene'); }

  create() {
    this.audio = getAudio();
    this.apiBase = getApiBase();
    this.adminToken = localStorage.getItem('vietopoly_admin_token') || '';
    this.refreshTimer = null;
    this.dynamic = this.add.container(0, 0);

    this.add.rectangle(683, 384, 1366, 768, 0x14213d);
    this.add.rectangle(683, 384, 1366, 768, 0x000000, 0.12);
    addTitle(this, 58, 'ADMIN CONTROL PANEL');
    this.add.text(683, 104, 'Quản lý room online, trạng thái server, match history và metric để chuẩn bị host trên Ubuntu.', {
      fontFamily: 'Arial', fontSize: 18, color: '#ffffff', align: 'center'
    }).setOrigin(0.5);

    addButton(this, 70, 55, '←', () => this.scene.start('ModeScene'), { width: 70, height: 46, color: 0x457b9d, fontSize: 26 });
    addButton(this, 1120, 55, 'REFRESH', () => this.loadSummary(true), { width: 150, height: 46, color: 0x2ec4b6, fontSize: 18 });
    addButton(this, 1270, 55, 'TOKEN', () => this.askToken(), { width: 120, height: 46, color: 0xff9f1c, fontSize: 18 });

    this.status = this.add.text(683, 138, 'Đang tải dữ liệu server...', {
      fontFamily: 'Arial', fontSize: 18, color: '#ffd166', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.loadSummary(true);
    this.refreshTimer = this.time.addEvent({ delay: 4000, loop: true, callback: () => this.loadSummary(false) });
  }

  shutdown() {
    if (this.refreshTimer) this.refreshTimer.remove(false);
  }

  async fetchAdmin(path, options = {}) {
    const headers = { 'Content-Type': 'application/json', ...(options.headers || {}) };
    if (this.adminToken) headers['x-admin-token'] = this.adminToken;
    const res = await fetch(`${this.apiBase}${path}`, { ...options, headers });
    if (res.status === 401) {
      this.askToken('Server yêu cầu ADMIN_TOKEN. Nhập token rồi thử lại.');
      throw new Error('UNAUTHORIZED');
    }
    if (!res.ok) throw new Error(`${res.status} ${await res.text()}`);
    return res.json();
  }

  askToken(message = 'Nhập ADMIN_TOKEN của server. Để trống nếu chạy local không bật token.') {
    const value = window.prompt(message, this.adminToken || '');
    if (value === null) return;
    this.adminToken = value.trim();
    if (this.adminToken) localStorage.setItem('vietopoly_admin_token', this.adminToken);
    else localStorage.removeItem('vietopoly_admin_token');
    this.loadSummary(true);
  }

  async loadSummary(showLoading = false) {
    if (showLoading) this.status.setText('Đang tải dữ liệu server...');
    try {
      const data = await this.fetchAdmin('/api/admin/summary');
      this.renderSummary(data);
      this.status.setText(`Kết nối OK • ${this.apiBase} • ${new Date().toLocaleTimeString()}`);
    } catch (err) {
      if (err.message === 'UNAUTHORIZED') return;
      this.status.setText(`Không đọc được admin API: ${err.message}`);
    }
  }

  renderSummary(data) {
    this.dynamic.removeAll(true);
    const summary = data.summary || {};
    const rooms = data.rooms || [];
    const history = data.recentMatches || [];

    this.drawMetricCard(115, 170, 250, 132, 'ROOMS', `${summary.roomsTotal || 0}`, `Lobby ${summary.roomsLobby || 0} • Running ${summary.roomsRunning || 0}`);
    this.drawMetricCard(390, 170, 250, 132, 'PLAYERS', `${summary.playersTotal || 0}`, `Human ${summary.humanPlayers || 0} • Bot ${summary.botPlayers || 0}`);
    this.drawMetricCard(665, 170, 250, 132, 'MATCHES', `${summary.matchesFinished || 0}`, `Uptime ${fmtSeconds(summary.uptimeSeconds || 0)}`);
    this.drawMetricCard(940, 170, 310, 132, 'SERVER', data.version || 'v1.5', `${data.node || 'Node'} • PID ${data.pid || '-'}`);

    this.drawRoomsPanel(90, 330, 585, 340, rooms);
    this.drawHistoryPanel(710, 330, 565, 340, history);
  }

  drawMetricCard(x, y, w, h, title, value, sub) {
    const g = drawPanel(this, x, y, w, h, 0xffffff, 0.92);
    this.dynamic.add(g);
    this.dynamic.add(this.add.text(x + 22, y + 18, title, { fontFamily: 'Arial', fontSize: 16, color: '#457b9d', fontStyle: '900' }));
    this.dynamic.add(this.add.text(x + 22, y + 50, value, { fontFamily: 'Arial', fontSize: 36, color: '#14213d', fontStyle: '900' }));
    this.dynamic.add(this.add.text(x + 22, y + 96, sub, { fontFamily: 'Arial', fontSize: 15, color: '#495057' }));
  }

  drawRoomsPanel(x, y, w, h, rooms) {
    const g = drawPanel(this, x, y, w, h, 0xfff8df, 0.95);
    this.dynamic.add(g);
    this.dynamic.add(this.add.text(x + w / 2, y + 28, 'ROOM ONLINE ĐANG MỞ', {
      fontFamily: 'Arial', fontSize: 24, color: '#14213d', fontStyle: '900'
    }).setOrigin(0.5));

    if (!rooms.length) {
      this.dynamic.add(this.add.text(x + w / 2, y + 172, 'Chưa có room nào. Vào Online → Tạo phòng để test.', {
        fontFamily: 'Arial', fontSize: 18, color: '#6c757d', align: 'center'
      }).setOrigin(0.5));
      return;
    }

    rooms.slice(0, 5).forEach((room, index) => {
      const rowY = y + 68 + index * 50;
      const row = this.add.rectangle(x + w / 2, rowY + 20, w - 34, 42, index % 2 ? 0xffffff : 0xf1f3f5, 0.82).setOrigin(0.5);
      this.dynamic.add(row);
      const text = this.add.text(x + 26, rowY + 4,
        `${room.roomId} • ${room.status.toUpperCase()} • ${room.players.length}/4 người\n${room.players.map(p => `${p.characterEmoji || '🙂'} ${p.name}${p.isBot ? ' AI' : ''}`).join('  ')}`,
        { fontFamily: 'Arial', fontSize: 14, color: '#14213d', lineSpacing: 3 }
      );
      this.dynamic.add(text);
      const endBtn = addButton(this, x + w - 128, rowY + 21, 'END', () => this.adminRoom(room.roomId, 'end'), { width: 76, height: 32, color: 0xef476f, fontSize: 13 });
      const delBtn = addButton(this, x + w - 46, rowY + 21, 'DEL', () => this.adminRoom(room.roomId, 'delete'), { width: 64, height: 32, color: 0x6c757d, fontSize: 13 });
      this.dynamic.add([endBtn.bg, endBtn.text, delBtn.bg, delBtn.text]);
    });
  }

  drawHistoryPanel(x, y, w, h, history) {
    const g = drawPanel(this, x, y, w, h, 0xffffff, 0.92);
    this.dynamic.add(g);
    this.dynamic.add(this.add.text(x + w / 2, y + 28, 'LỊCH SỬ TRẬN GẦN ĐÂY', {
      fontFamily: 'Arial', fontSize: 24, color: '#14213d', fontStyle: '900'
    }).setOrigin(0.5));

    if (!history.length) {
      this.dynamic.add(this.add.text(x + w / 2, y + 172, 'Chưa có trận online kết thúc.\nAdmin sẽ tự lưu khi room kết thúc/game over.', {
        fontFamily: 'Arial', fontSize: 18, color: '#6c757d', align: 'center', lineSpacing: 8
      }).setOrigin(0.5));
      return;
    }

    history.slice(0, 6).forEach((match, index) => {
      const rowY = y + 68 + index * 42;
      this.dynamic.add(this.add.rectangle(x + w / 2, rowY + 16, w - 34, 36, index % 2 ? 0xf8f9fa : 0xfff3b0, 0.82).setOrigin(0.5));
      const line = `${match.roomId || match.matchId} • ${match.status || 'finished'} • winner: ${match.winnerName || 'chưa có'} • ${match.turn || 0} lượt`;
      this.dynamic.add(this.add.text(x + 24, rowY + 5, line, { fontFamily: 'Arial', fontSize: 15, color: '#14213d' }));
    });

    const hint = this.add.text(x + 22, y + h - 34, 'File history: apps/server/data/match-history.json', {
      fontFamily: 'Arial', fontSize: 14, color: '#6c757d'
    });
    this.dynamic.add(hint);
  }

  async adminRoom(roomId, action) {
    try {
      if (action === 'delete') {
        await this.fetchAdmin(`/api/admin/rooms/${roomId}`, { method: 'DELETE' });
      } else if (action === 'end') {
        await this.fetchAdmin(`/api/admin/rooms/${roomId}/end`, { method: 'POST', body: safeJson({ reason: 'admin_end' }) });
      }
      await this.loadSummary(true);
    } catch (err) {
      this.status.setText(`Admin action lỗi: ${err.message}`);
    }
  }
}

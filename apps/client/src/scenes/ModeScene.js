import Phaser from 'phaser';
import { store } from '../store.js';
import { addButton, addTitle, drawPanel } from '../ui.js';
import { getAudio } from '../audio.js';

export default class ModeScene extends Phaser.Scene {
  constructor() { super('ModeScene'); }

  create() {
    this.audio = getAudio();
    this.add.rectangle(640, 360, 1280, 720, 0x14213d);
    this.add.rectangle(640, 360, 980, 560, 0xfff3b0, 0.95).setStrokeStyle(6, 0xffffff);
    addTitle(this, 105, 'CHỌN CHẾ ĐỘ');
    this.add.text(640, 160, `${store.playerName} • ${store.selectedCharacter.emoji} ${store.selectedCharacter.name}`, {
      fontFamily: 'Arial', fontSize: 24, color: '#14213d', fontStyle: 'bold'
    }).setOrigin(0.5);

    this.createModeCard(385, 365, 'OFFLINE', 'Bạn đấu với 3 bot AI heuristic.\nChạy được 100% trên máy local.\nPhù hợp demo core game nhanh.', 0x2ec4b6, () => {
      this.scene.start('GameScene', { mode: 'offline' });
    });

    this.createModeCard(895, 365, 'ONLINE', 'Tạo/join phòng realtime.\nTối đa 4 người, thiếu người sẽ fill bot.\nServer authoritative bằng Socket.IO.', 0xef476f, () => {
      this.scene.start('LobbyScene');
    });

    addButton(this, 640, 635, 'ĐỔI NHÂN VẬT', () => this.scene.start('CharacterScene'), { width: 230, color: 0x457b9d });
    this.leaderboardText = this.add.text(640, 684, 'Đang tải leaderboard online...', {
      fontFamily: 'Arial', fontSize: 14, color: '#14213d', fontStyle: 'bold', align: 'center'
    }).setOrigin(0.5);
    this.loadLeaderboardPreview();
  }


  async loadLeaderboardPreview() {
    try {
      const api = getApiBase();
      const res = await fetch(`${api}/api/leaderboard`);
      if (!res.ok) throw new Error('no leaderboard');
      const data = await res.json();
      const rows = (data.leaderboard || []).slice(0, 3);
      if (!rows.length) {
        this.leaderboardText.setText('Leaderboard online sẽ xuất hiện sau khi kết thúc trận đầu tiên. Admin: domain admin riêng');
        return;
      }
      this.leaderboardText.setText(`🏆 Top online: ${rows.map((r, i) => `${i + 1}. ${r.name} (${r.wins}W)`).join('  •  ')}\nAdmin System Center: dashboard riêng`);
    } catch (_) {
      this.leaderboardText.setText('Admin System Center đã tách riêng. Local: http://localhost:5174 • Production: domain admin Vercel');
    }
  }

  createModeCard(x, y, title, desc, color, onClick) {
    drawPanel(this, x - 210, y - 165, 420, 330, 0xffffff, 0.95);
    this.add.circle(x, y - 80, 58, color, 1).setStrokeStyle(5, 0xffffff);
    this.add.text(x, y - 80, title === 'OFFLINE' ? '🤖' : '🌐', { fontSize: 58 }).setOrigin(0.5);
    this.add.text(x, y, title, { fontFamily: 'Arial', fontSize: 38, color: '#14213d', fontStyle: '900' }).setOrigin(0.5);
    this.add.text(x, y + 62, desc, { fontFamily: 'Arial', fontSize: 18, color: '#495057', align: 'center', lineSpacing: 8 }).setOrigin(0.5);
    addButton(this, x, y + 145, 'CHƠI NGAY', onClick, { width: 190, color });
  }
}


function getApiBase() {
  const envUrl = import.meta.env.VITE_API_URL;
  if (envUrl) return envUrl.replace(/\/$/, '');
  if (location.port === '5173') return `${location.protocol}//${location.hostname}:3000`;
  return location.origin;
}

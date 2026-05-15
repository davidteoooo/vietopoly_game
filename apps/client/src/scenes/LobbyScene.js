import Phaser from 'phaser';
import { io } from 'socket.io-client';
import { store } from '../store.js';
import { addButton, addTitle, drawPanel } from '../ui.js';

function getSocketUrl() {
  return import.meta.env.VITE_SOCKET_URL || (location.port === '5173'
    ? `${location.protocol}//${location.hostname}:3000`
    : location.origin);
}

export default class LobbyScene extends Phaser.Scene {
  constructor() { super('LobbyScene'); }

  create() {
    this.players = [];
    this.statusText = null;
    this.add.rectangle(640, 360, 1280, 720, 0x1d3557);
    addTitle(this, 80, 'ONLINE LOBBY');
    drawPanel(this, 245, 135, 790, 445, 0xffffff, 0.92);
    this.statusText = this.add.text(640, 160, 'Kết nối server...', { fontFamily: 'Arial', fontSize: 22, color: '#14213d', fontStyle: 'bold' }).setOrigin(0.5);

    this.playerListText = this.add.text(330, 230, '', { fontFamily: 'Arial', fontSize: 22, color: '#14213d', lineSpacing: 12 }).setOrigin(0, 0);
    this.roomText = this.add.text(640, 520, '', { fontFamily: 'Arial', fontSize: 24, color: '#ef476f', fontStyle: 'bold' }).setOrigin(0.5);

    addButton(this, 440, 620, 'TẠO PHÒNG', () => this.createRoom(), { width: 200, color: 0x2ec4b6 });
    addButton(this, 640, 620, 'JOIN PHÒNG', () => this.joinRoomPrompt(), { width: 200, color: 0xff9f1c });
    this.startBtn = addButton(this, 840, 620, 'START', () => this.startRoom(), { width: 170, color: 0xef476f });
    addButton(this, 120, 60, '←', () => this.scene.start('ModeScene'), { width: 72, height: 50, color: 0x457b9d, fontSize: 28 });

    this.connectSocket();
  }

  connectSocket() {
    if (store.socket) store.socket.disconnect();
    const socket = io(getSocketUrl(), { transports: ['websocket', 'polling'] });
    store.socket = socket;

    socket.on('connect', () => {
      this.statusText.setText(`Đã kết nối server: ${socket.id.slice(0, 6)}`);
    });
    socket.on('disconnect', () => this.statusText.setText('Mất kết nối server.'));
    socket.on('room:update', room => this.renderRoom(room));
    socket.on('match:state', payload => {
      store.lastOnlineState = payload.state;
      store.playerId = payload.playerId || store.playerId;
      this.scene.start('GameScene', { mode: 'online', socket, playerId: store.playerId, initialState: payload.state, roomId: store.roomId });
    });
    socket.on('room:error', msg => this.statusText.setText(`Lỗi: ${msg}`));
  }

  createRoom() {
    const socket = store.socket;
    socket.emit('room:create', {
      name: store.playerName,
      characterId: store.selectedCharacter.id,
      characterEmoji: store.selectedCharacter.emoji,
      color: store.selectedCharacter.color
    }, res => {
      if (!res?.ok) return this.statusText.setText(res?.error || 'Không tạo được phòng.');
      store.roomId = res.room.roomId;
      store.playerId = res.playerId;
      this.renderRoom(res.room);
    });
  }

  joinRoomPrompt() {
    const roomId = window.prompt('Nhập mã phòng:');
    if (!roomId) return;
    const socket = store.socket;
    socket.emit('room:join', {
      roomId: roomId.trim().toUpperCase(),
      name: store.playerName,
      characterId: store.selectedCharacter.id,
      characterEmoji: store.selectedCharacter.emoji,
      color: store.selectedCharacter.color
    }, res => {
      if (!res?.ok) return this.statusText.setText(res?.error || 'Không join được phòng.');
      store.roomId = res.room.roomId;
      store.playerId = res.playerId;
      this.renderRoom(res.room);
    });
  }

  startRoom() {
    if (!store.roomId) return this.statusText.setText('Bạn cần tạo hoặc join phòng trước.');
    store.socket.emit('room:start', { roomId: store.roomId }, res => {
      if (!res?.ok) this.statusText.setText(res?.error || 'Không start được.');
    });
  }

  renderRoom(room) {
    store.roomId = room.roomId;
    const lines = room.players.map((p, idx) => `${idx + 1}. ${p.characterEmoji || '🙂'} ${p.name}${p.isHost ? '  👑 host' : ''}`).join('\n');
    this.playerListText.setText(lines || 'Chưa có người chơi.');
    this.roomText.setText(`Mã phòng: ${room.roomId} • ${room.players.length}/4 người`);
    this.statusText.setText(room.hostId === store.socket.id ? 'Bạn là host. Có thể START để fill bot và chơi.' : 'Đợi host start trận.');
  }
}

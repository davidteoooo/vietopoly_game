import Phaser from 'phaser';
import {
  CHARACTERS,
  createInitialState,
  applyAction,
  chooseBotAction,
  getCurrentPlayer,
  getNetWorth,
  getPropertyCell,
  cloneState,
  GAME_CONFIG,
  getTakeoverPrice
} from '@vietopoly/rules-engine';
import { store } from '../store.js';
import { addButton } from '../ui.js';
import { getAudio } from '../audio.js';

export default class GameScene extends Phaser.Scene {
  constructor() { super('GameScene'); }

  init(data) {
    this.mode = data.mode || 'offline';
    this.socket = data.socket || null;
    this.localPlayerId = data.playerId || 'p1';
    this.roomId = data.roomId || null;
    this.state = data.initialState || null;
    this.botTimerActive = false;
    this.isAnimating = false;
    this.deferPendingModal = false;
    this.modalUnlockAt = 0;
    this.remoteStateQueue = [];
    this.processingRemoteState = false;
    this.latestRemoteSeq = 0;
    this.tileSize = 80;
    this.tileGap = 4;
  }

  create() {
    this.root = this.add.container(0, 0);
    this.boardLayer = this.add.container(0, 0);
    this.uiLayer = this.add.container(0, 0);
    this.modalLayer = this.add.container(0, 0);
    this.fxLayer = this.add.container(0, 0).setDepth(50);
    this.audio = getAudio();
    this.audio.startBackground();

    if (this.mode === 'offline') {
      this.localPlayerId = 'p1';
      this.state = createInitialState({
        seed: `${Date.now()}`,
        mode: 'offline',
        playerConfigs: [
          { id: 'p1', name: store.playerName, characterId: store.selectedCharacter.id, color: store.selectedCharacter.color },
          { id: 'bot2', name: 'Bot Mía', characterId: 'robot', isBot: true, botLevel: 'easy' },
          { id: 'bot3', name: 'Bot Bắp', characterId: 'business', isBot: true, botLevel: 'normal' },
          { id: 'bot4', name: 'Bot Rồng', characterId: 'dragon', isBot: true, botLevel: 'hard' }
        ]
      });
    }

    if (this.mode === 'online' && this.socket) {
      this.socket.on('match:state', payload => {
        this.localPlayerId = payload.playerId || this.localPlayerId;
        this.enqueueRemoteState(payload);
      });
      this.socket.on('room:error', msg => this.showToast(msg));
    }

    this.rollBtn = addButton(this, 382, 610, 'TUNG XÚC XẮC', () => this.dispatch('ROLL'), { width: 235, height: 54, color: 0xef476f, fontSize: 19 });
    this.jailPayBtn = addButton(this, 270, 610, `TRẢ ${GAME_CONFIG.jailBail}K`, () => this.dispatch('JAIL_PAY'), { width: 175, height: 50, color: 0x2ec4b6, fontSize: 17 });
    this.jailRollBtn = addButton(this, 510, 610, 'TUNG ĐÔI RA TÙ', () => this.dispatch('JAIL_ROLL'), { width: 220, height: 50, color: 0xef476f, fontSize: 16 });
    this.buyBtn = addButton(this, 285, 610, 'MUA', () => this.dispatch(this.state?.pendingDecision?.kind === 'takeover' ? 'TAKEOVER' : 'BUY'), { width: 170, height: 50, color: 0x2ec4b6, fontSize: 18 });
    this.upgradeBtn = addButton(this, 300, 610, 'NÂNG CẤP', () => this.dispatch('UPGRADE'), { width: 175, height: 50, color: 0x52b788, fontSize: 17 });
    this.skipBtn = addButton(this, 530, 610, 'BỎ QUA', () => this.dispatch('SKIP'), { width: 150, height: 50, color: 0x457b9d, fontSize: 18 });
    this.endBtn = addButton(this, 382, 610, 'KẾT THÚC LƯỢT', () => this.dispatch('END_TURN'), { width: 240, height: 50, color: 0xff9f1c, fontSize: 17 });
    this.exitBtn = addButton(this, 55, 42, '←', () => this.scene.start('ModeScene'), { width: 66, height: 44, color: 0x457b9d, fontSize: 25 });
    this.soundBtn = addButton(this, 1298, 42, '🔊', () => {
      const on = this.audio.toggle();
      this.soundBtn?.setLabel(on ? '🔊' : '🔇');
    }, { width: 64, height: 44, color: 0x2ec4b6, fontSize: 22 });

    this.render();
    this.maybeRunOfflineBot();
  }

  dispatch(type) {
    if (this.isAnimating) return this.showToast('Đợi animation hoàn tất đã nhé.');
    const actorId = this.localPlayerId;
    if (this.mode === 'online') {
      this.socket?.emit('match:action', { roomId: this.roomId || store.roomId, action: { type, actorId } }, res => {
        if (!res?.ok) this.showToast(res?.error || 'Action không hợp lệ.');
      });
      return;
    }
    const current = getCurrentPlayer(this.state);
    if (current?.id !== actorId) return this.showToast('Chưa tới lượt bạn.');
    if (current?.isBot) return this.showToast('Bot đang thao tác.');
    this.performLocalAction(type, actorId, { source: 'human' }).finally(() => this.maybeRunOfflineBot());
  }

  async performLocalAction(type, actorId, { source = 'human' } = {}) {
    if (this.isAnimating || !this.state) return;
    this.isAnimating = true;
    this.updateButtons();
    const before = cloneState(this.state);
    this.deferPendingModal = true;
    this.modalLayer?.removeAll(true);
    const actorBefore = before.players.find(p => p.id === actorId) || getCurrentPlayer(before);

    try {
      if (source === 'bot') {
        this.showFloatingNotice(`${actorBefore.name} đang ${actionVerb(type)}...`, 850);
        await sleep(GAME_CONFIG.botPauseBetweenActionsMs);
      }

      const after = applyAction(before, { type, actorId });
      const diceAction = type === 'ROLL' || type === 'JAIL_ROLL';
      if (diceAction) {
        this.audio?.diceRoll?.();
        await this.playDiceAnimation(after.lastRoll);
        await this.animateMovedPlayer(before, after, actorId);
      } else {
        if (type === 'BUY' || type === 'UPGRADE' || type === 'JAIL_PAY') this.audio?.coin?.();
        if (type === 'JAIL_PAY') this.audio?.jail?.();
        await this.playClickFeedback(type);
      }

      const actorAfter = after.players.find(p => p.id === actorId);
      if ((actorAfter?.jailTurns || 0) > (actorBefore?.jailTurns || 0)) this.audio?.jail?.();

      this.state = after;
      this.render();
      const newestLog = after.log?.[after.log.length - 1];
      if (newestLog) this.showFloatingNotice(newestLog, 1300);
    } finally {
      this.isAnimating = false;
      this.deferPendingModal = false;
      this.modalUnlockAt = Date.now() + 420;
      this.render();
      this.updateButtons();
      this.time.delayedCall(430, () => this.render());
    }
  }

  maybeRunOfflineBot() {
    if (this.mode !== 'offline' || this.botTimerActive || this.isAnimating || this.state?.phase === 'gameover') return;
    const current = getCurrentPlayer(this.state);
    if (!current?.isBot) return;

    const action = chooseBotAction(this.state);
    if (!action) return;

    this.botTimerActive = true;
    this.time.delayedCall(GAME_CONFIG.botActionDelayMs, async () => {
      try {
        await this.performLocalAction(action.type, current.id, { source: 'bot' });
      } finally {
        this.botTimerActive = false;
        this.time.delayedCall(GAME_CONFIG.botPauseBetweenActionsMs, () => this.maybeRunOfflineBot());
      }
    });
  }

  enqueueRemoteState(payload) {
    if (!payload?.state) return;
    this.remoteStateQueue.push(payload);
    this.processRemoteStateQueue();
  }

  async processRemoteStateQueue() {
    if (this.processingRemoteState) return;
    this.processingRemoteState = true;
    while (this.remoteStateQueue.length) {
      const payload = this.remoteStateQueue.shift();
      await this.applyRemotePayload(payload);
    }
    this.processingRemoteState = false;
    this.render();
    this.time.delayedCall(540, () => this.render());
  }

  async applyRemotePayload(payload) {
    const nextState = payload?.state;
    if (!nextState) return;

    const seq = Number(payload.action?.seq || 0);
    if (seq && seq < this.latestRemoteSeq) return;
    if (seq) this.latestRemoteSeq = seq;

    if (!this.state) {
      this.state = nextState;
      this.render();
      return;
    }

    const before = cloneState(this.state);
    this.deferPendingModal = true;
    this.modalLayer?.removeAll(true);
    const action = payload.action || inferRemoteAction(before, nextState);
    const actorId = action?.actorId || findAnimatedActorId(before, nextState);
    const actorBefore = before.players.find(p => p.id === actorId) || getCurrentPlayer(before);
    const hasMovement = Boolean(actorId && didPlayerMove(before, nextState, actorId));
    const diceAction = action?.type === 'ROLL' || action?.type === 'JAIL_ROLL' || lastRollChanged(before, nextState);
    const isBotAction = actorBefore?.isBot || action?.source === 'bot';

    this.isAnimating = true;
    this.updateButtons();
    try {
      if (action?.type && actorBefore) {
        const prefix = isBotAction ? `${actorBefore.name} đang` : `${actorBefore.name} vừa`;
        this.showFloatingNotice(`${prefix} ${actionVerb(action.type)}...`, isBotAction ? 900 : 520);
        await sleep(isBotAction ? 650 : 180);
      }

      if (diceAction && nextState.lastRoll) {
        this.audio?.diceRoll?.();
        await this.playDiceAnimation(nextState.lastRoll);
      }

      if (hasMovement) {
        await this.animateMovedPlayer(before, nextState, actorId);
      } else if (action?.type && !diceAction) {
        if (['BUY', 'UPGRADE', 'JAIL_PAY'].includes(action.type)) this.audio?.coin?.();
        if (action.type === 'JAIL_PAY') this.audio?.jail?.();
        await this.playClickFeedback(action.type);
      }

      const beforeActor = before.players.find(p => p.id === actorId);
      const afterActor = nextState.players.find(p => p.id === actorId);
      if ((afterActor?.jailTurns || 0) > (beforeActor?.jailTurns || 0)) this.audio?.jail?.();

      this.state = nextState;
      this.render();
      const newestLog = nextState.log?.[nextState.log.length - 1];
      if (newestLog) this.showFloatingNotice(newestLog, isBotAction ? 1200 : 850);
      await sleep(isBotAction ? 420 : 160);
    } finally {
      this.isAnimating = false;
      this.deferPendingModal = false;
      this.modalUnlockAt = Date.now() + 520;
      this.render();
      this.updateButtons();
    }
  }

  render() {
    if (!this.state) return;
    this.boardLayer.removeAll(true);
    this.uiLayer.removeAll(true);
    this.modalLayer.removeAll(true);
    this.drawBackground();
    this.drawBoard();
    this.drawPlayersPanel();
    this.drawCenterPanel();
    this.drawLog();
    this.drawPendingModal();
    this.updateButtons();
  }

  drawBackground() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x6a4c93, 0x1982c4, 0xffca3a, 0xff595e, 1);
    g.fillRect(0, 0, 1366, 768);
    g.fillStyle(0xffffff, 0.08);
    for (let i = 0; i < 26; i++) g.fillCircle(Phaser.Math.Between(0, 1366), Phaser.Math.Between(0, 768), Phaser.Math.Between(8, 22));
    this.boardLayer.add(g);
    this.boardLayer.add(this.add.text(684, 28, 'VIETOPOLY v2.0 • SYSTEM UPGRADE', { fontFamily: 'Arial', fontSize: 18, color: '#ffffff', fontStyle: '900', backgroundColor: '#00000033', padding: { x: 14, y: 6 } }).setOrigin(0.5));
  }

  getBoardMetrics() {
    const tile = this.tileSize;
    const gap = this.tileGap;
    const left = 36;
    const top = 54;
    const right = left + 7 * (tile + gap);
    const bottom = top + 7 * (tile + gap);
    return { tile, gap, left, top, right, bottom };
  }

  getTilePositions() {
    const { tile, gap, left, top, right, bottom } = this.getBoardMetrics();
    const positions = [];
    for (let i = 0; i < 8; i++) positions.push({ x: right - i * (tile + gap), y: bottom });
    for (let i = 1; i < 8; i++) positions.push({ x: left, y: bottom - i * (tile + gap) });
    for (let i = 1; i < 8; i++) positions.push({ x: left + i * (tile + gap), y: top });
    for (let i = 1; i < 7; i++) positions.push({ x: right, y: top + i * (tile + gap) });
    return positions;
  }

  drawBoard() {
    const positions = this.getTilePositions();
    const { tile, gap, left, top, right, bottom } = this.getBoardMetrics();
    const g = this.add.graphics();
    const boardX = left - 30;
    const boardY = top - 30;
    const boardW = right - left + tile + 60;
    const boardH = bottom - top + tile + 60;
    g.fillStyle(0x000000, 0.12);
    g.fillRoundedRect(boardX + 10, boardY + 12, boardW, boardH, 30);
    g.fillStyle(0xffffff, 0.24);
    g.fillRoundedRect(boardX, boardY, boardW, boardH, 30);
    // Inner board must stay completely inside the tile ring.
    // v1.3 had the cream/white panel extending over the right/bottom tiles.
    const innerX = left + tile + gap + 14;
    const innerY = top + tile + gap + 14;
    const innerW = right - left - tile - gap * 2 - 28;
    const innerH = bottom - top - tile - gap * 2 - 28;
    g.fillStyle(0xfff8df, 0.90);
    g.fillRoundedRect(innerX, innerY, innerW, innerH, 26);
    g.lineStyle(4, 0xffffff, 0.70);
    g.strokeRoundedRect(innerX, innerY, innerW, innerH, 26);
    g.lineStyle(5, 0xffffff, 0.85);
    g.strokeRoundedRect(boardX, boardY, boardW, boardH, 30);
    this.boardLayer.add(g);
    this.boardLayer.add(this.add.text(boardX + boardW / 2, boardY + 18, 'BẢN ĐỒ VIỆT NAM', {
      fontFamily: 'Arial', fontSize: 16, color: '#ffffff', fontStyle: '900', letterSpacing: 1
    }).setOrigin(0.5));

    this.state.board.forEach((cell, index) => {
      const pos = positions[index];
      const tileObj = this.drawTile(cell, index, pos.x, pos.y);
      this.boardLayer.add(tileObj);
    });

    this.drawTokens(positions);
  }

  drawTile(cell, index, x, y) {
    const size = this.tileSize;
    const c = this.add.container(x, y);
    const g = this.add.graphics();
    const prop = this.state.properties[cell.id];
    const owner = prop?.ownerId ? this.state.players.find(p => p.id === prop.ownerId) : null;
    const color = this.getTileColor(cell);
    g.fillStyle(color, 0.98);
    g.fillRoundedRect(0, 0, size, size, 13);
    g.lineStyle(owner ? 4 : 3, owner ? 0xffffff : 0xffffff, owner ? 0.95 : 0.82);
    g.strokeRoundedRect(0, 0, size, size, 13);

    if (cell.type === 'property') {
      // Unowned property uses one neutral land color. When owned, the whole tile becomes
      // the owner's bright player color so ownership is visible at a glance.
      g.fillStyle(0xffffff, owner ? 0.26 : 0.16);
      g.fillRoundedRect(5, 5, size - 10, size - 10, 11);
      if (owner) {
        g.fillStyle(0xffffff, 0.95);
        g.fillRoundedRect(8, 8, size - 16, 11, 6);
        g.fillStyle(0x14213d, 0.92);
        g.fillRoundedRect(size - 28, 7, 21, 14, 7);
        for (let i = 0; i < prop.level; i++) {
          g.fillStyle(0xffffff, 0.98);
          g.fillRect(9 + i * 13, size - 16, 9, 9);
        }
      }
    }

    c.add(g);
    const labelColor = cell.type === 'jail' ? '#ffffff' : '#14213d';
    if (cell.type === 'jail') {
      const bars = this.add.graphics();
      bars.lineStyle(3, 0xffffff, 0.82);
      for (let bx = -13; bx <= 13; bx += 13) bars.lineBetween(size / 2 + bx, 17, size / 2 + bx, 41);
      c.add(bars);
      c.add(this.add.text(size / 2, 13, '🚔', { fontSize: 24 }).setOrigin(0.5));
      c.add(this.add.text(size / 2, 40, 'NHÀ TÙ', {
        fontFamily: 'Arial Black, Arial', fontSize: 10, color: '#ffffff',
        fontStyle: '900', align: 'center'
      }).setOrigin(0.5));
      c.add(this.add.text(size / 2, 52, 'CALI', {
        fontFamily: 'Arial Black, Arial', fontSize: 11, color: '#ffd166',
        fontStyle: '900', align: 'center'
      }).setOrigin(0.5));
      c.add(this.add.text(size / 2, size - 7, 'GIỮ 3 LƯỢT', {
        fontFamily: 'Arial', fontSize: 7.5, color: '#14213d', fontStyle: '900',
        backgroundColor: '#ffd166', padding: { x: 4, y: 1 }
      }).setOrigin(0.5));
    } else {
      if (cell.type === 'property') {
        this.drawLandmarkModel(c, cell, size, owner?.color, prop?.level || 0, Boolean(owner));
      } else {
        c.add(this.add.text(size / 2, 22, this.iconForCell(cell), { fontSize: 24 }).setOrigin(0.5));
      }
      c.add(this.add.text(size / 2, cell.type === 'property' ? 57 : 49, shortName(cell.name), {
        fontFamily: 'Arial', fontSize: cell.type === 'property' ? 9.5 : 9.5, color: owner ? '#ffffff' : labelColor,
        fontStyle: '900', align: 'center', wordWrap: { width: size - 8 }, lineSpacing: -2,
        stroke: owner ? '#00000066' : undefined, strokeThickness: owner ? 2 : 0
      }).setOrigin(0.5));
    }
    c.add(this.add.text(5, 5, String(index), { fontFamily: 'Arial', fontSize: 8, color: owner ? '#ffffff' : labelColor, fontStyle: '900' }));
    c.setSize(size, size);
    c.setInteractive(new Phaser.Geom.Rectangle(0, 0, size, size), Phaser.Geom.Rectangle.Contains);
    c.on('pointerdown', () => this.showTileInfo(index));
    c.on('pointerover', () => c.setScale(1.035));
    c.on('pointerout', () => c.setScale(1));
    return c;
  }

  drawLandmarkModel(c, cell, size, ownerColor, level = 0, isOwned = false) {
    const accent = isOwned ? Phaser.Display.Color.HexStringToColor(ownerColor || '#ffffff').color : 0x64748b;
    const g = this.add.graphics();
    const cx = size / 2;
    const y = 27;
    g.fillStyle(0x000000, 0.14);
    g.fillEllipse(cx, y + 20, 48, 14);

    // Pseudo-3D stylized landmark block, varied lightly by landmark type.
    const type = cell.icon;
    const body = isOwned ? 0xffffff : 0xf8fafc;
    const side = isOwned ? 0xdbeafe : 0xcbd5e1;
    const roof = type === 'golden_bridge' ? 0xffd166 : type === 'bridge' ? 0xffbe0b : accent;

    if (['bridge', 'golden_bridge'].includes(type)) {
      g.lineStyle(5, roof, 1);
      g.beginPath();
      g.arc(cx, y + 16, 25, Math.PI, 0);
      g.strokePath();
      g.lineStyle(3, body, 0.95);
      g.lineBetween(cx - 25, y + 16, cx + 25, y + 16);
      g.lineBetween(cx - 16, y + 9, cx - 16, y + 26);
      g.lineBetween(cx, y + 5, cx, y + 26);
      g.lineBetween(cx + 16, y + 9, cx + 16, y + 26);
    } else if (['skyscraper', 'tower', 'flag'].includes(type)) {
      g.fillStyle(side, 1); g.fillRect(cx - 3, y - 10, 16, 42);
      g.fillStyle(body, 1); g.fillRoundedRect(cx - 17, y - 14, 22, 46, 4);
      g.fillStyle(roof, 1); g.fillTriangle(cx - 19, y - 14, cx - 6, y - 28, cx + 7, y - 14);
      g.fillStyle(accent, 0.85); g.fillRect(cx - 12, y - 4, 6, 6); g.fillRect(cx - 12, y + 9, 6, 6);
    } else {
      g.fillStyle(side, 1); g.fillRoundedRect(cx - 2, y - 3, 28, 32, 5);
      g.fillStyle(body, 1); g.fillRoundedRect(cx - 24, y - 8, 34, 37, 5);
      g.fillStyle(roof, 1);
      g.fillTriangle(cx - 28, y - 8, cx - 7, y - 28, cx + 14, y - 8);
      g.fillStyle(accent, isOwned ? 0.9 : 0.65);
      g.fillRect(cx - 16, y + 4, 8, 10);
      g.fillRect(cx - 2, y + 4, 8, 10);
    }

    if (level > 0) {
      g.fillStyle(0xfff3b0, 1);
      for (let i = 0; i < level; i++) g.fillCircle(cx - 18 + i * 18, y + 31, 5);
    }
    c.add(g);
  }

  drawTokens(positions) {
    const grouped = new Map();
    this.state.players.forEach(p => {
      if (p.bankrupt) return;
      if (!grouped.has(p.position)) grouped.set(p.position, []);
      grouped.get(p.position).push(p);
    });

    for (const [position, players] of grouped.entries()) {
      const pos = positions[position];
      players.forEach((p, idx) => {
        const point = this.getTokenPoint(pos, idx);
        this.drawTokenAt(point.x, point.y, p, this.boardLayer, 1);
      });
    }
  }

  drawTokenAt(x, y, player, layer = this.boardLayer, scale = 1) {
    const color = Phaser.Display.Color.HexStringToColor(player.color || '#ffffff').color;
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillCircle(x, y, 12 * scale);
    g.lineStyle(3, 0xffffff, 1);
    g.strokeCircle(x, y, 12 * scale);
    layer.add(g);
    const ch = CHARACTERS.find(c => c.id === player.characterId);
    const t = this.add.text(x, y - 1, ch?.emoji || '🙂', { fontSize: Math.round(15 * scale) }).setOrigin(0.5);
    layer.add(t);
    return { g, t, setPosition(nx, ny) { g.setPosition(nx - x, ny - y); t.setPosition(nx, ny - 1); }, destroy() { g.destroy(); t.destroy(); } };
  }

  getTokenPoint(tilePos, idx = 0) {
    const offsetX = (idx % 2) * 22 + 14;
    const offsetY = Math.floor(idx / 2) * 22 + 15;
    return { x: tilePos.x + offsetX, y: tilePos.y + offsetY };
  }

  drawPlayersPanel() {
    const panel = this.add.graphics();
    panel.fillStyle(0xffffff, 0.9);
    panel.fillStyle(0x000000, 0.1);
    panel.fillRoundedRect(805, 92, 505, 205, 22);
    panel.fillStyle(0xffffff, 0.9);
    panel.fillRoundedRect(790, 80, 505, 205, 22);
    panel.lineStyle(4, 0xffffff, 0.65);
    panel.strokeRoundedRect(790, 80, 505, 205, 22);
    this.uiLayer.add(panel);
    this.uiLayer.add(this.add.text(1042, 104, this.mode === 'offline' ? 'OFFLINE MATCH' : `ROOM ${this.roomId || store.roomId || ''}`, {
      fontFamily: 'Arial', fontSize: 22, color: '#14213d', fontStyle: '900'
    }).setOrigin(0.5));

    this.state.players.forEach((p, i) => {
      const y = 140 + i * 38;
      const active = this.state.currentPlayerIndex === i;
      const ch = CHARACTERS.find(c => c.id === p.characterId);
      const row = this.add.graphics();
      row.fillStyle(active ? 0xfff3b0 : 0xffffff, active ? 1 : 0.55);
      row.fillRoundedRect(815, y - 16, 430, 32, 12);
      row.fillStyle(Phaser.Display.Color.HexStringToColor(p.color).color, 1);
      row.fillCircle(838, y, 12);
      if (p.jailTurns > 0) {
        row.fillStyle(0x14213d, 0.95);
        row.fillRoundedRect(819, y + 8, 34, 14, 7);
      }
      this.uiLayer.add(row);
      const jailBadge = p.jailTurns > 0 ? ` 🔒${p.jailTurns}` : '';
      const cardBadge = p.getOutOfJailCards > 0 ? ` 🎟${p.getOutOfJailCards}` : '';
      this.uiLayer.add(this.add.text(865, y - 12, `${ch?.emoji || '🙂'} ${p.name}${p.isBot ? ' AI' : ''}${jailBadge}${cardBadge}`, { fontFamily: 'Arial', fontSize: 14, color: p.bankrupt ? '#999999' : '#14213d', fontStyle: active ? 'bold' : 'normal' }));
      this.uiLayer.add(this.add.text(1248, y - 12, `${p.cash}K`, { fontFamily: 'Arial', fontSize: 14, color: p.cash < 0 ? '#e63946' : '#14213d', fontStyle: 'bold' }).setOrigin(1, 0));
      this.uiLayer.add(this.add.text(1248, y + 2, `NW ${getNetWorth(this.state, p.id)}K`, { fontFamily: 'Arial', fontSize: 11, color: '#6c757d' }).setOrigin(1, 0));
    });
  }

  drawCenterPanel() {
    const current = getCurrentPlayer(this.state);
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.09);
    panel.fillRoundedRect(196, 222, 370, 245, 28);
    panel.fillStyle(0xffffff, 0.84);
    panel.fillRoundedRect(188, 214, 370, 245, 28);
    panel.lineStyle(4, 0xffffff, 0.75);
    panel.strokeRoundedRect(188, 214, 370, 245, 28);
    this.uiLayer.add(panel);
    const ch = CHARACTERS.find(c => c.id === current?.characterId);
    this.uiLayer.add(this.add.text(373, 254, `${ch?.emoji || '🙂'} Lượt của ${current?.name || ''}`, {
      fontFamily: 'Arial', fontSize: 20, color: '#14213d', fontStyle: 'bold', align: 'center', wordWrap: { width: 260 }
    }).setOrigin(0.5));
    const roll = this.state.lastRoll ? `${this.state.lastRoll.d1} + ${this.state.lastRoll.d2} = ${this.state.lastRoll.steps}` : 'Chưa tung';
    this.uiLayer.add(this.add.text(373, 318, `🎲 ${roll}`, { fontFamily: 'Arial', fontSize: 32, color: '#ef476f', fontStyle: '900' }).setOrigin(0.5));
    const phaseText = this.state.phase === 'gameover' ? 'Kết thúc trận' : this.state.phase === 'jail' ? 'Đang ở Nhà tù Cali' : this.state.phase === 'roll' ? 'Tung xúc xắc' : 'Ra quyết định';
    this.uiLayer.add(this.add.text(373, 373, `${phaseText} • Vòng ${this.state.round}`, { fontFamily: 'Arial', fontSize: 16, color: '#495057' }).setOrigin(0.5));

    if (this.state.phase === 'jail' && current) {
      this.uiLayer.add(this.add.text(373, 418, `Còn ${current.jailTurns} lượt. Trả ${GAME_CONFIG.jailBail}K hoặc tung đôi.`, {
        fontFamily: 'Arial', fontSize: 13.5, color: '#14213d', align: 'center', wordWrap: { width: 250 }
      }).setOrigin(0.5));
    }

    if (this.state.phase === 'gameover') {
      const winner = this.state.players.find(p => p.id === this.state.winnerId);
      this.uiLayer.add(this.add.text(373, 418, `🏆 ${winner?.name || 'Người chơi'} chiến thắng!`, {
        fontFamily: 'Arial', fontSize: 20, color: '#2ec4b6', fontStyle: '900'
      }).setOrigin(0.5));
    }
  }

  drawLog() {
    const panel = this.add.graphics();
    panel.fillStyle(0x000000, 0.10);
    panel.fillRoundedRect(805, 324, 505, 300, 22);
    panel.fillStyle(0xffffff, 0.88);
    panel.fillRoundedRect(790, 312, 505, 300, 22);
    panel.lineStyle(4, 0xffffff, 0.58);
    panel.strokeRoundedRect(790, 312, 505, 300, 22);
    this.uiLayer.add(panel);
    this.uiLayer.add(this.add.text(1042, 338, 'NHẬT KÝ TRẬN', { fontFamily: 'Arial', fontSize: 19, color: '#14213d', fontStyle: '900' }).setOrigin(0.5));
    const lines = (this.state.log || []).slice(-9).map(s => `• ${s}`).join('\n');
    this.uiLayer.add(this.add.text(817, 370, lines, { fontFamily: 'Arial', fontSize: 13.5, color: '#343a40', wordWrap: { width: 455 }, lineSpacing: 4 }));
  }

  drawPendingModal() {
    // Không hiện popup mua/nâng cấp khi xúc xắc hoặc token còn đang chạy animation.
    // Với online mode, server gửi state cuối rất nhanh, nên popup phải đợi animation kết thúc
    // rồi mới hiện để người chơi thấy rõ: tung xúc xắc -> di chuyển -> mới ra quyết định.
    if (this.isAnimating || this.deferPendingModal || Date.now() < this.modalUnlockAt || this.remoteStateQueue.length > 0 || this.processingRemoteState) return;
    const decision = this.state.pendingDecision;
    if (!decision) return;
    const cell = getPropertyCell(this.state, decision.propertyId);
    if (!cell) return;
    const prop = this.state.properties[cell.id];
    const current = getCurrentPlayer(this.state);
    if (current?.id !== decision.playerId) return;

    const overlay = this.add.graphics();
    overlay.fillStyle(0x000000, 0.28);
    overlay.fillRect(0, 0, 1366, 768);
    overlay.fillStyle(0xffffff, 0.97);
    overlay.fillRoundedRect(360, 120, 560, 330, 28);
    overlay.lineStyle(6, 0xef476f, 1);
    overlay.strokeRoundedRect(360, 120, 560, 330, 28);
    this.modalLayer.add(overlay);
    this.modalLayer.add(this.add.text(640, 155, cell.name.toUpperCase(), { fontFamily: 'Arial', fontSize: 28, color: '#ef476f', fontStyle: '900' }).setOrigin(0.5));
    this.modalLayer.add(this.add.text(683, 212, `${cell.city} • Giá ${cell.price}K • Thuê gốc ${cell.baseRent}K`, { fontFamily: 'Arial', fontSize: 17, color: '#495057' }).setOrigin(0.5));

    const levels = ['Đất', 'Nhà 1', 'Nhà 2', 'Nhà 3'];
    for (let i = 0; i < 4; i++) {
      const x = 450 + i * 125;
      const card = this.add.graphics();
      card.fillStyle(i <= prop.level ? 0xfff3b0 : 0xf1f3f5, 1);
      card.fillRoundedRect(x - 48, 220, 96, 110, 12);
      card.lineStyle(3, i === prop.level ? 0x2ec4b6 : 0xadb5bd, 1);
      card.strokeRoundedRect(x - 48, 220, 96, 110, 12);
      this.modalLayer.add(card);
      this.modalLayer.add(this.add.text(x, 252, this.iconForCell(cell), { fontSize: 30 }).setOrigin(0.5));
      for (let h = 0; h < i; h++) {
        const house = this.add.graphics();
        house.fillStyle(0xef476f, 1);
        house.fillTriangle(x - 20 + h * 14, 292, x - 10 + h * 14, 276, x + h * 14, 292);
        house.fillRect(x - 18 + h * 14, 292, 16, 14);
        this.modalLayer.add(house);
      }
      this.modalLayer.add(this.add.text(x, 348, levels[i], { fontFamily: 'Arial', fontSize: 14, color: '#14213d', fontStyle: 'bold' }).setOrigin(0.5));
    }

    let message = `Nâng cấp ${cell.name} với ${cell.upgradeCost}K?`;
    if (decision.kind === 'buy') message = `Bạn có muốn mua ${cell.name} với ${cell.price}K?`;
    if (decision.kind === 'takeover') {
      const oldOwner = this.state.players.find(p => p.id === decision.previousOwnerId || p.id === prop.ownerId);
      const price = decision.price || getTakeoverPrice(cell, prop);
      message = `Bạn đã trả tiền thuê. Mua lại từ ${oldOwner?.name || 'đối thủ'} với ${price}K?`;
    }
    this.modalLayer.add(this.add.text(640, 410, message, { fontFamily: 'Arial', fontSize: 19, color: '#14213d', fontStyle: 'bold', align: 'center', wordWrap: { width: 490 } }).setOrigin(0.5));
  }

  updateButtons() {
    if (!this.rollBtn) return;
    const current = getCurrentPlayer(this.state);
    const myTurn = current?.id === this.localPlayerId;
    const busy = this.isAnimating || Date.now() < this.modalUnlockAt || this.remoteStateQueue.length > 0 || this.processingRemoteState;
    const humanCanAct = myTurn && !current?.isBot && this.state.phase !== 'gameover' && !busy;
    const decision = this.state.pendingDecision;
    this.rollBtn.setVisible(humanCanAct && this.state.phase === 'roll');
    this.jailPayBtn.setVisible(humanCanAct && this.state.phase === 'jail');
    this.jailRollBtn.setVisible(humanCanAct && this.state.phase === 'jail');
    this.buyBtn.setLabel(decision?.kind === 'takeover' ? 'MUA LẠI' : 'MUA');
    this.buyBtn.setVisible(humanCanAct && (decision?.kind === 'buy' || decision?.kind === 'takeover'));
    this.upgradeBtn.setVisible(humanCanAct && decision?.kind === 'upgrade');
    this.skipBtn.setVisible(humanCanAct && Boolean(decision));
    this.endBtn.setVisible(humanCanAct && this.state.phase === 'decision' && !decision);
  }

  async playDiceAnimation(finalRoll) {
    const layer = this.fxLayer;
    const container = this.add.container(0, 0).setDepth(100);
    layer.add(container);

    const backdrop = this.add.graphics();
    backdrop.fillStyle(0x000000, 0.20);
    backdrop.fillRoundedRect(443, 170, 480, 270, 34);
    backdrop.lineStyle(5, 0xffffff, 0.35);
    backdrop.strokeRoundedRect(443, 170, 480, 270, 34);
    container.add(backdrop);

    const title = this.add.text(683, 212, finalRoll?.jail ? 'THỬ RA TÙ' : 'TUNG XÚC XẮC 3D', {
      fontFamily: 'Arial', fontSize: 29, color: '#ffffff', fontStyle: '900'
    }).setOrigin(0.5);
    container.add(title);

    const dice = [
      createDiceCube(this, 608, 322, 0xef476f),
      createDiceCube(this, 758, 322, 0x1982c4)
    ];
    dice.forEach(d => container.add(d));

    await new Promise(resolve => {
      let count = 0;
      const spin = () => {
        count += 1;
        const done = count >= 15;
        dice[0].setValue(done ? finalRoll?.d1 || 1 : Phaser.Math.Between(1, 6));
        dice[1].setValue(done ? finalRoll?.d2 || 1 : Phaser.Math.Between(1, 6));
        dice.forEach((d, idx) => {
          d.angle = done ? 0 : d.angle + (idx === 0 ? 34 : -39);
          d.y = 322 + Math.sin(count * 0.9 + idx) * 12;
          d.scale = done ? 1.08 : 0.92 + (count % 4) * 0.035;
        });
        if (done) {
          this.tweens.add({ targets: dice, scale: 1.16, duration: 130, yoyo: true, ease: 'Back.Out' });
          this.time.delayedCall(560, resolve);
        } else {
          this.time.delayedCall(62, spin);
        }
      };
      spin();
    });

    const result = this.add.text(683, 405, `${finalRoll?.d1 || 1} + ${finalRoll?.d2 || 1} = ${finalRoll?.steps || 2}`, {
      fontFamily: 'Arial', fontSize: 28, color: '#ffd166', fontStyle: '900', backgroundColor: '#14213dcc', padding: { x: 18, y: 6 }
    }).setOrigin(0.5);
    container.add(result);
    await sleep(500);

    this.tweens.add({ targets: container, alpha: 0, y: -12, duration: 260, onComplete: () => container.destroy() });
    await sleep(280);
  }

  async animateMovedPlayer(before, after, actorId) {
    const beforePlayer = before.players.find(p => p.id === actorId);
    const afterPlayer = after.players.find(p => p.id === actorId);
    if (!beforePlayer || !afterPlayer || beforePlayer.position === afterPlayer.position) return;

    const positions = this.getTilePositions();
    const boardLen = before.board.length;
    const delta = (afterPlayer.position - beforePlayer.position + boardLen) % boardLen;
    const steps = after.lastRoll?.steps && ((beforePlayer.position + after.lastRoll.steps) % boardLen === afterPlayer.position)
      ? after.lastRoll.steps
      : Math.max(1, Math.min(delta || 1, 12));

    const startPos = positions[beforePlayer.position];
    const startPoint = this.getTokenPoint(startPos, 0);
    const token = this.createMovingToken(startPoint.x, startPoint.y, beforePlayer);

    for (let i = 1; i <= steps; i++) {
      const tileIndex = (beforePlayer.position + i) % boardLen;
      const tilePos = positions[tileIndex];
      const point = this.getTokenPoint(tilePos, 0);
      this.audio?.moveTick?.();
      await tweenPromise(this, token, {
        x: point.x,
        y: point.y,
        duration: 170,
        ease: 'Sine.easeInOut'
      });
      await tweenPromise(this, token, { scale: 1.16, duration: 65, yoyo: true, ease: 'Sine.easeInOut' });
      await sleep(40);
    }

    this.tweens.add({ targets: token, alpha: 0, scale: 0.6, duration: 140, onComplete: () => token.destroy() });
    await sleep(150);
  }

  createMovingToken(x, y, player) {
    const container = this.add.container(x, y).setDepth(120);
    const color = Phaser.Display.Color.HexStringToColor(player.color || '#ffffff').color;
    const g = this.add.graphics();
    g.fillStyle(color, 1);
    g.fillCircle(0, 0, 16);
    g.lineStyle(4, 0xffffff, 1);
    g.strokeCircle(0, 0, 16);
    const ch = CHARACTERS.find(c => c.id === player.characterId);
    const t = this.add.text(0, -1, ch?.emoji || '🙂', { fontSize: 19 }).setOrigin(0.5);
    container.add([g, t]);
    this.fxLayer.add(container);
    return container;
  }

  async playClickFeedback(type) {
    const text = type === 'BUY' ? 'Đang mua tài sản...' : type === 'UPGRADE' ? 'Đang nâng cấp...' : type === 'JAIL_PAY' ? 'Đang trả tiền ra tù...' : type === 'END_TURN' ? 'Kết thúc lượt...' : 'Đang xử lý...';
    this.showFloatingNotice(text, 500);
    await sleep(260);
  }


  showTileInfo(index) {
    const cell = this.state?.board?.[index];
    if (!cell) return;
    if (cell.type !== 'property') {
      this.showFloatingNotice(`#${index} • ${cell.name}: ${cell.subtitle || cell.type}`, 1100);
      return;
    }
    const prop = this.state.properties[cell.id];
    const owner = prop?.ownerId ? this.state.players.find(p => p.id === prop.ownerId) : null;
    const rent = Math.ceil(cell.baseRent * ((prop?.level || 0) + 1) * (1 + (prop?.level || 0) * 0.55));
    const takeover = owner ? getTakeoverPrice(cell, prop) : 0;
    const text = owner
      ? `#${index} • ${cell.name} • Chủ: ${owner.name} • Cấp ${prop.level} • Thuê ~${rent}K • Mua lại ${takeover}K`
      : `#${index} • ${cell.name} • Chưa có chủ • Giá ${cell.price}K • Thuê gốc ${cell.baseRent}K • Nâng cấp ${cell.upgradeCost}K`;
    this.showFloatingNotice(text, 1700);
  }

  showToast(message) {
    const text = this.add.text(683, 42, message, { fontFamily: 'Arial', fontSize: 18, color: '#ffffff', backgroundColor: '#000000aa', padding: { x: 16, y: 8 } }).setOrigin(0.5).setDepth(200);
    this.tweens.add({ targets: text, alpha: 0, duration: 1800, delay: 900, onComplete: () => text.destroy() });
  }

  showFloatingNotice(message, holdMs = 900) {
    if (!message) return;
    const text = this.add.text(683, 76, message, {
      fontFamily: 'Arial', fontSize: 18, color: '#ffffff', fontStyle: 'bold', align: 'center',
      backgroundColor: '#14213ddd', padding: { x: 18, y: 10 }, wordWrap: { width: 820 }
    }).setOrigin(0.5).setDepth(150);
    text.setScale(0.92);
    this.tweens.add({ targets: text, scale: 1, duration: 160, ease: 'Back.Out' });
    this.tweens.add({ targets: text, alpha: 0, y: 62, duration: 280, delay: holdMs, onComplete: () => text.destroy() });
  }

  getTileColor(cell) {
    if (cell.type === 'property') {
      const prop = this.state?.properties?.[cell.id];
      const owner = prop?.ownerId ? this.state.players.find(p => p.id === prop.ownerId) : null;
      if (owner?.color) return Phaser.Display.Color.HexStringToColor(owner.color).color;
      // Unified unowned construction color, intentionally not matching any player color.
      return 0xdff7ff;
    }
    if (cell.type === 'start') return 0x2ec4b6;
    if (cell.type === 'chance') return 0x9b5de5;
    if (cell.type === 'tax') return 0xef476f;
    if (cell.type === 'festival') return 0xffd166;
    if (cell.type === 'airport') return 0x00bbf9;
    if (cell.type === 'rest') return 0xcaffbf;
    if (cell.type === 'jail') return 0x1d1b31;
    return 0xffffff;
  }

  iconForCell(cell) {
    if (cell.type === 'start') return '🏁';
    if (cell.type === 'chance') return '❓';
    if (cell.type === 'tax') return '💸';
    if (cell.type === 'festival') return '🎉';
    if (cell.type === 'airport') return '✈️';
    if (cell.type === 'rest') return '☕';
    if (cell.type === 'jail') return '🚔';
    const map = { market: '🏪', town: '🏘️', bridge: '🌉', golden_bridge: '🌁', citadel: '🏯', pagoda: '⛩️', lake: '🌊', church: '⛪', post: '🏤', bay: '⛰️', mountain: '🏔️', palace: '🏛️', cave: '🕳️', tower: '🗼', skyscraper: '🏙️', flag: '🚩' };
    return map[cell.icon] || '🏠';
  }
}

function shortName(name) {
  return name.replace('Hoàng Thành ', '').replace('Nhà thờ ', '').replace('Bưu điện ', '').replace('Chợ ', '').replace('Tháp Chăm ', '').replace('Bà Nà', 'Bà Nà');
}

function actionVerb(type) {
  const map = {
    ROLL: 'tung xúc xắc',
    JAIL_ROLL: 'thử tung đôi để ra tù',
    JAIL_PAY: 'trả tiền ra tù',
    BUY: 'cân nhắc mua đất',
    TAKEOVER: 'cân nhắc mua lại công trình',
    UPGRADE: 'nâng cấp công trình',
    SKIP: 'bỏ qua',
    END_TURN: 'kết thúc lượt'
  };
  return map[type] || 'suy nghĩ';
}

function findAnimatedActorId(before, after) {
  const moved = findMovedPlayerId(before, after);
  if (moved) return moved;
  if (lastRollChanged(before, after)) {
    return after.lastRoll?.actorId || getCurrentPlayer(before)?.id || getCurrentPlayer(after)?.id || null;
  }
  const diff = findMeaningfulChangedPlayerId(before, after);
  return diff || getCurrentPlayer(before)?.id || null;
}

function findMovedPlayerId(before, after) {
  for (const p of before.players || []) {
    const next = after.players?.find(x => x.id === p.id);
    if (next && next.position !== p.position) return p.id;
  }
  return null;
}

function didPlayerMove(before, after, playerId) {
  const oldPlayer = before.players?.find(p => p.id === playerId);
  const newPlayer = after.players?.find(p => p.id === playerId);
  return Boolean(oldPlayer && newPlayer && oldPlayer.position !== newPlayer.position);
}

function lastRollChanged(before, after) {
  return JSON.stringify(before?.lastRoll || null) !== JSON.stringify(after?.lastRoll || null);
}

function findMeaningfulChangedPlayerId(before, after) {
  for (const p of before.players || []) {
    const next = after.players?.find(x => x.id === p.id);
    if (!next) continue;
    if (next.cash !== p.cash || next.jailTurns !== p.jailTurns || next.getOutOfJailCards !== p.getOutOfJailCards || next.bankrupt !== p.bankrupt) {
      return p.id;
    }
  }
  return null;
}

function inferRemoteAction(before, after) {
  const oldCurrent = getCurrentPlayer(before);
  if (!oldCurrent) return null;
  if (lastRollChanged(before, after)) {
    return { type: after.lastRoll?.jail ? 'JAIL_ROLL' : 'ROLL', actorId: after.lastRoll?.actorId || oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
  }
  if (before.pendingDecision && !after.pendingDecision) {
    const oldProp = before.properties?.[before.pendingDecision.propertyId];
    const newProp = after.properties?.[before.pendingDecision.propertyId];
    if (newProp?.ownerId && !oldProp?.ownerId) return { type: 'BUY', actorId: oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
    if ((newProp?.level || 0) > (oldProp?.level || 0)) return { type: 'UPGRADE', actorId: oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
    return { type: 'SKIP', actorId: oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
  }
  if (before.phase === 'jail' && after.phase !== 'jail') {
    const oldP = before.players.find(p => p.id === oldCurrent.id);
    const newP = after.players.find(p => p.id === oldCurrent.id);
    if ((newP?.cash || 0) < (oldP?.cash || 0)) return { type: 'JAIL_PAY', actorId: oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
  }
  if (before.currentPlayerIndex !== after.currentPlayerIndex) return { type: 'END_TURN', actorId: oldCurrent.id, source: oldCurrent.isBot ? 'bot' : 'human' };
  return null;
}

function createDiceCube(scene, x, y, accent = 0xef476f) {
  const c = scene.add.container(x, y);
  const g = scene.add.graphics();
  const dots = scene.add.graphics();
  c.add([g, dots]);

  c.setValue = (value) => {
    g.clear();
    dots.clear();
    g.fillStyle(0x000000, 0.16);
    g.fillRoundedRect(-43, -24, 90, 78, 12);
    g.fillStyle(0xffffff, 1);
    g.fillRoundedRect(-46, -40, 84, 84, 14);
    g.fillStyle(0xe9ecef, 1);
    g.fillPoints([
      new Phaser.Geom.Point(-46, -40), new Phaser.Geom.Point(-24, -60),
      new Phaser.Geom.Point(58, -60), new Phaser.Geom.Point(38, -40)
    ], true);
    g.fillStyle(0xcbd5e1, 1);
    g.fillPoints([
      new Phaser.Geom.Point(38, -40), new Phaser.Geom.Point(58, -60),
      new Phaser.Geom.Point(58, 22), new Phaser.Geom.Point(38, 44)
    ], true);
    g.lineStyle(4, accent, 1);
    g.strokeRoundedRect(-46, -40, 84, 84, 14);
    g.lineStyle(2, 0xffffff, 0.7);
    g.strokePoints([
      new Phaser.Geom.Point(-46, -40), new Phaser.Geom.Point(-24, -60),
      new Phaser.Geom.Point(58, -60), new Phaser.Geom.Point(38, -40),
      new Phaser.Geom.Point(38, 44)
    ], false);

    const layouts = {
      1: [[0, 2]],
      2: [[-18, -16], [18, 20]],
      3: [[-18, -17], [0, 2], [18, 21]],
      4: [[-18, -18], [18, -18], [-18, 22], [18, 22]],
      5: [[-19, -19], [19, -19], [0, 2], [-19, 23], [19, 23]],
      6: [[-20, -20], [20, -20], [-20, 2], [20, 2], [-20, 24], [20, 24]]
    };
    dots.fillStyle(0x14213d, 1);
    for (const [dx, dy] of layouts[value] || layouts[1]) dots.fillCircle(dx, dy, 6);
  };

  c.setValue(1);
  return c;
}

function sleep(ms) {
  return new Promise(resolve => setTimeout(resolve, ms));
}

function tweenPromise(scene, targets, config) {
  return new Promise(resolve => scene.tweens.add({ targets, ...config, onComplete: resolve }));
}

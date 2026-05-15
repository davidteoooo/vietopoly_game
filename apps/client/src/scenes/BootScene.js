import Phaser from 'phaser';
import { addTitle, addButton } from '../ui.js';

export default class BootScene extends Phaser.Scene {
  constructor() { super('BootScene'); }

  create() {
    this.createBackground();
    addTitle(this, 145, 'VIETOPOLY');
    this.add.text(640, 215, 'Cờ Tỷ Phú Việt Nam - bản đồ án web game', {
      fontFamily: 'Arial', fontSize: 26, color: '#fff3b0', fontStyle: 'bold'
    }).setOrigin(0.5);
    this.drawCuteBoardPreview();
    addButton(this, 640, 600, 'BẮT ĐẦU', () => this.scene.start('CharacterScene'), { width: 260, height: 64, color: 0xef476f });
    this.add.text(640, 665, 'Offline + Bot AI • Online Room • Ubuntu-ready', {
      fontFamily: 'Arial', fontSize: 18, color: '#d8f3dc'
    }).setOrigin(0.5);
  }

  createBackground() {
    const g = this.add.graphics();
    g.fillGradientStyle(0x14213d, 0x14213d, 0x2a9d8f, 0xffb703, 1);
    g.fillRect(0, 0, 1280, 720);
    for (let i = 0; i < 42; i++) {
      const x = Phaser.Math.Between(20, 1260);
      const y = Phaser.Math.Between(20, 700);
      g.fillStyle(0xffffff, 0.08);
      g.fillCircle(x, y, Phaser.Math.Between(3, 12));
    }
  }

  drawCuteBoardPreview() {
    const g = this.add.graphics();
    const cx = 640, cy = 390;
    g.fillStyle(0xffffff, 0.16);
    g.fillRoundedRect(cx - 260, cy - 160, 520, 250, 32);
    g.lineStyle(5, 0xffffff, 0.6);
    g.strokeRoundedRect(cx - 260, cy - 160, 520, 250, 32);
    const colors = [0xff4d6d, 0x35a7ff, 0x52b788, 0xffd166];
    for (let i = 0; i < 16; i++) {
      const angle = (i / 16) * Math.PI * 2;
      const x = cx + Math.cos(angle) * 210;
      const y = cy + Math.sin(angle) * 100;
      g.fillStyle(colors[i % colors.length], 0.95);
      g.fillRoundedRect(x - 32, y - 22, 64, 44, 10);
      g.fillStyle(0xffffff, 0.7);
      g.fillTriangle(x - 12, y + 12, x + 12, y + 12, x, y - 12);
    }
    this.add.text(cx, cy - 5, 'Board 2D cute\nLandmark Việt Nam', {
      fontFamily: 'Arial', fontSize: 28, color: '#ffffff', align: 'center', fontStyle: 'bold'
    }).setOrigin(0.5);
  }
}

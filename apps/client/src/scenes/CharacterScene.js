import Phaser from 'phaser';
import { CHARACTERS } from '@vietopoly/rules-engine';
import { store, setPlayerName } from '../store.js';
import { addButton, addTitle, drawPanel } from '../ui.js';

export default class CharacterScene extends Phaser.Scene {
  constructor() { super('CharacterScene'); }

  create() {
    this.add.rectangle(640, 360, 1280, 720, 0xfff3b0);
    this.add.rectangle(640, 0, 1280, 240, 0x2ec4b6).setOrigin(0.5, 0);
    addTitle(this, 72, 'CHỌN NHÂN VẬT');
    this.add.text(640, 128, 'Chọn mascot đại diện. Art hiện là placeholder để nhóm thay dần bằng sprite thật.', {
      fontFamily: 'Arial', fontSize: 20, color: '#ffffff'
    }).setOrigin(0.5);

    drawPanel(this, 110, 165, 1060, 415, 0xffffff, 0.82);
    this.cards = [];
    CHARACTERS.forEach((ch, index) => this.createCharacterCard(ch, index));

    this.nameInput = this.add.dom(640, 610, 'input', 'width: 300px', store.playerName);
    this.nameInput.node.className = 'phaser-input';
    this.nameInput.node.placeholder = 'Tên người chơi';
    addButton(this, 945, 610, 'TIẾP TỤC', () => {
      setPlayerName(this.nameInput.node.value);
      this.scene.start('ModeScene');
    }, { width: 210, color: 0xef476f });
    addButton(this, 315, 610, 'QUAY LẠI', () => this.scene.start('BootScene'), { width: 180, color: 0x457b9d });

    this.refreshSelection();
  }

  createCharacterCard(ch, index) {
    const col = index % 4;
    const row = Math.floor(index / 4);
    const x = 230 + col * 275;
    const y = 265 + row * 170;
    const container = this.add.container(x, y);
    const bg = this.add.graphics();
    container.add(bg);
    const emoji = this.add.text(0, -25, ch.emoji, { fontSize: 52 }).setOrigin(0.5);
    const name = this.add.text(0, 42, ch.name, { fontFamily: 'Arial', fontSize: 20, color: '#14213d', fontStyle: 'bold' }).setOrigin(0.5);
    const trait = this.add.text(0, 70, ch.trait, { fontFamily: 'Arial', fontSize: 15, color: '#6c757d' }).setOrigin(0.5);
    container.add([emoji, name, trait]);
    const hit = this.add.zone(x, y, 210, 132).setInteractive();
    hit.on('pointerup', () => { store.selectedCharacter = ch; this.refreshSelection(); });
    this.cards.push({ ch, bg, container });
  }

  refreshSelection() {
    for (const card of this.cards) {
      const selected = card.ch.id === store.selectedCharacter.id;
      card.bg.clear();
      card.bg.fillStyle(Phaser.Display.Color.HexStringToColor(card.ch.color).color, selected ? 0.98 : 0.25);
      card.bg.fillRoundedRect(-105, -72, 210, 144, 22);
      card.bg.lineStyle(selected ? 7 : 3, selected ? 0xffffff : 0x14213d, selected ? 1 : 0.35);
      card.bg.strokeRoundedRect(-105, -72, 210, 144, 22);
      if (selected) {
        if (!card.stamp) {
          card.stamp = this.add.text(card.container.x + 55, card.container.y - 58, 'SELECTED', {
            fontFamily: 'Arial', fontSize: 14, color: '#ef476f', fontStyle: '900', backgroundColor: '#ffffff'
          }).setOrigin(0.5).setAngle(-12);
        }
        card.stamp.setVisible(true);
      } else if (card.stamp) card.stamp.setVisible(false);
    }
  }
}

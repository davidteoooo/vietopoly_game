import Phaser from 'phaser';
export function addButton(scene, x, y, label, onClick, opts = {}) {
  const width = opts.width || 220;
  const height = opts.height || 58;
  const bg = scene.add.graphics();
  const draw = (color, scale = 1) => {
    bg.clear();
    bg.fillStyle(color, 1);
    bg.fillRoundedRect(-width / 2, -height / 2, width, height, 18);
    bg.lineStyle(4, 0xffffff, 0.85);
    bg.strokeRoundedRect(-width / 2, -height / 2, width, height, 18);
    bg.setScale(scale);
  };
  draw(opts.color || 0xff9f1c);
  bg.setPosition(x, y).setInteractive(new Phaser.Geom.Rectangle(-width / 2, -height / 2, width, height), Phaser.Geom.Rectangle.Contains);
  const text = scene.add.text(x, y, label, {
    fontFamily: 'Arial', fontSize: opts.fontSize || 22, color: opts.textColor || '#ffffff', fontStyle: 'bold', align: 'center'
  }).setOrigin(0.5);
  bg.on('pointerover', () => draw(opts.hoverColor || 0xffb703, 1.04));
  bg.on('pointerout', () => draw(opts.color || 0xff9f1c, 1));
  bg.on('pointerdown', () => {
    draw(opts.downColor || 0xfb8500, 0.98);
    scene.tweens.add({ targets: [bg, text], scale: 0.96, duration: 70, ease: 'Sine.easeOut' });
  });
  bg.on('pointerup', () => {
    scene.audio?.click?.();
    draw(opts.hoverColor || 0xffb703, 1.04);
    scene.tweens.add({ targets: [bg, text], scale: 1.04, duration: 120, yoyo: true, ease: 'Back.Out' });
    onClick?.();
  });
  return {
    bg,
    text,
    setVisible(v) { bg.setVisible(v); text.setVisible(v); },
    setLabel(v) { text.setText(v); },
    destroy() { bg.destroy(); text.destroy(); }
  };
}

export function addTitle(scene, y, text) {
  scene.add.text(640, y + 5, text, { fontFamily: 'Arial', fontSize: 54, color: '#00000055', fontStyle: '900' }).setOrigin(0.5);
  return scene.add.text(640, y, text, { fontFamily: 'Arial', fontSize: 54, color: '#ffffff', fontStyle: '900' }).setOrigin(0.5);
}

export function drawPanel(scene, x, y, w, h, color = 0xffffff, alpha = 0.92) {
  const g = scene.add.graphics();
  g.fillStyle(color, alpha);
  g.fillRoundedRect(x, y, w, h, 24);
  g.lineStyle(4, 0xffffff, 0.75);
  g.strokeRoundedRect(x, y, w, h, 24);
  return g;
}

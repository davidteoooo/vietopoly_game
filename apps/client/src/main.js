import Phaser from 'phaser';
import BootScene from './scenes/BootScene.js';
import CharacterScene from './scenes/CharacterScene.js';
import ModeScene from './scenes/ModeScene.js';
import LobbyScene from './scenes/LobbyScene.js';
import GameScene from './scenes/GameScene.js';

const config = {
  type: Phaser.AUTO,
  parent: 'game',
  width: 1366,
  height: 768,
  backgroundColor: '#14213d',
  scale: {
    mode: Phaser.Scale.FIT,
    autoCenter: Phaser.Scale.CENTER_BOTH
  },
  dom: { createContainer: true },
  scene: [BootScene, CharacterScene, ModeScene, LobbyScene, GameScene]
};

new Phaser.Game(config);

// Khi chạy local bằng Vite, service worker cũ có thể giữ cache bản game cũ.
// Vì vậy dev mode sẽ tự hủy SW + cache để mỗi lần Ctrl+F5 luôn thấy source mới.
if ('serviceWorker' in navigator) {
  const isLocalDev = location.hostname === 'localhost' || location.hostname === '127.0.0.1';
  if (isLocalDev) {
    navigator.serviceWorker.getRegistrations?.().then(regs => regs.forEach(reg => reg.unregister()));
    caches?.keys?.().then(keys => keys.forEach(key => caches.delete(key)));
  } else if (location.protocol === 'https:') {
    window.addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));
  }
}

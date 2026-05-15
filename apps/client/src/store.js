import { CHARACTERS } from '@vietopoly/rules-engine';

export const store = {
  selectedCharacter: CHARACTERS[0],
  playerName: localStorage.getItem('vietopoly:name') || 'Bạn',
  socket: null,
  roomId: null,
  playerId: 'p1',
  lastOnlineState: null
};

export function setPlayerName(name) {
  store.playerName = name?.trim() || 'Bạn';
  localStorage.setItem('vietopoly:name', store.playerName);
}

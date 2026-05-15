export const GAME_CONFIG = Object.freeze({
  maxPlayers: 4,
  startCash: 1800,
  salary: 200,
  maxPropertyLevel: 3,
  maxLogItems: 22,
  bankruptcyLimit: -250,
  botThinkMs: 950,
  botActionDelayMs: 1050,
  botPauseBetweenActionsMs: 850,
  jailRounds: 3,
  jailBail: 200,
  takeoverMultiplier: 1.3
});

export const PLAYER_COLORS = ['#ff4d6d', '#35a7ff', '#52b788', '#ffd166'];

export const CHARACTERS = [
  { id: 'traveler', name: 'Phượt Thủ', emoji: '🎒', color: '#2ec4b6', trait: 'Cân bằng' },
  { id: 'business', name: 'Doanh Nhân', emoji: '💼', color: '#ff9f1c', trait: 'Ưa đầu tư' },
  { id: 'student', name: 'Sinh Viên', emoji: '🎧', color: '#9b5de5', trait: 'May mắn' },
  { id: 'artist', name: 'Họa Sĩ', emoji: '🎨', color: '#f15bb5', trait: 'Cá tính' },
  { id: 'engineer', name: 'Kỹ Sư', emoji: '🛠️', color: '#00bbf9', trait: 'Tối ưu' },
  { id: 'chef', name: 'Đầu Bếp', emoji: '🍜', color: '#fee440', trait: 'Vui vẻ' },
  { id: 'robot', name: 'Robot', emoji: '🤖', color: '#8d99ae', trait: 'Logic' },
  { id: 'dragon', name: 'Rồng Con', emoji: '🐉', color: '#ef476f', trait: 'Mạo hiểm' }
];

export const BOARD_CELLS = [
  { id: 'start', type: 'start', name: 'Khởi hành', subtitle: '+200K khi đi qua' },
  property('p1', 'Chợ Bến Thành', 'TP.HCM', 'south', 120, 22, 80, 'market'),
  { id: 'chance1', type: 'chance', name: 'Tin Vui', subtitle: 'Bốc thẻ may rủi' },
  property('p2', 'Phố cổ Hội An', 'Quảng Nam', 'central', 140, 26, 90, 'town'),
  { id: 'tax1', type: 'tax', name: 'Thuế đường bộ', amount: 90 },
  property('p3', 'Cầu Rồng', 'Đà Nẵng', 'central', 170, 32, 110, 'bridge'),
  property('p4', 'Cầu Vàng Bà Nà', 'Đà Nẵng', 'central', 190, 36, 125, 'golden_bridge'),
  { id: 'jail1', type: 'jail', name: 'Nhà tù Cali', subtitle: 'Bị giữ 3 lượt nếu đi vào' },
  property('p5', 'Chùa Một Cột', 'Hà Nội', 'north', 210, 42, 140, 'pagoda'),
  { id: 'chance2', type: 'chance', name: 'Cơ Hội', subtitle: 'Du lịch bất ngờ' },
  property('p6', 'Hồ Gươm', 'Hà Nội', 'north', 230, 46, 150, 'lake'),
  { id: 'festival1', type: 'festival', name: 'Lễ hội', amount: 120 },
  property('p7', 'Nhà thờ Đức Bà', 'TP.HCM', 'south', 250, 52, 160, 'church'),
  property('p8', 'Bưu điện Sài Gòn', 'TP.HCM', 'south', 270, 56, 180, 'post'),
  { id: 'tax2', type: 'tax', name: 'Phí bảo trì', amount: 120 },
  property('p9', 'Vịnh Hạ Long', 'Quảng Ninh', 'north', 300, 65, 190, 'bay'),
  { id: 'airport1', type: 'airport', name: 'Sân bay Nội Bài', subtitle: 'Bay nhanh' },
  property('p10', 'Sa Pa', 'Lào Cai', 'north', 320, 70, 210, 'mountain'),
  { id: 'chance3', type: 'chance', name: 'Biến Động', subtitle: 'Thị trường đổi chiều' },
  property('p11', 'Dinh Độc Lập', 'TP.HCM', 'south', 350, 78, 230, 'palace'),
  property('p12', 'Hoàng Thành Thăng Long', 'Hà Nội', 'north', 380, 86, 250, 'citadel'),
  { id: 'rest2', type: 'rest', name: 'Trạm nghỉ', subtitle: 'Không có gì xảy ra' },
  property('p13', 'Phong Nha', 'Quảng Bình', 'central', 400, 94, 260, 'cave'),
  { id: 'tax3', type: 'tax', name: 'Thuế xa xỉ', amount: 160 },
  property('p14', 'Kinh thành Huế', 'Huế', 'central', 430, 105, 285, 'citadel'),
  { id: 'chance4', type: 'chance', name: 'Quỹ cộng đồng', subtitle: 'May hoặc rủi' },
  property('p15', 'Landmark 81', 'TP.HCM', 'south', 520, 135, 340, 'skyscraper'),
  property('p16', 'Cột cờ Lũng Cú', 'Hà Giang', 'north', 560, 150, 360, 'flag')
];

function property(id, name, city, group, price, baseRent, upgradeCost, icon) {
  return { id, type: 'property', name, city, group, price, baseRent, upgradeCost, icon };
}

export function createInitialState({ seed = Date.now(), playerConfigs = [], mode = 'offline', roomId = null } = {}) {
  const configs = normalizePlayerConfigs(playerConfigs);
  const properties = Object.fromEntries(
    BOARD_CELLS.filter(c => c.type === 'property').map(c => [c.id, {
      id: c.id,
      ownerId: null,
      level: 0,
      locked: false
    }])
  );

  return {
    id: `match_${Math.abs(hashSeed(String(seed))).toString(36)}`,
    roomId,
    mode,
    seed: String(seed),
    turn: 1,
    round: 1,
    currentPlayerIndex: 0,
    phase: 'roll',
    board: BOARD_CELLS,
    players: configs.map((cfg, index) => ({
      id: cfg.id || `p${index + 1}`,
      name: cfg.name || `Người chơi ${index + 1}`,
      characterId: cfg.characterId || CHARACTERS[index % CHARACTERS.length].id,
      color: cfg.color || PLAYER_COLORS[index % PLAYER_COLORS.length],
      cash: GAME_CONFIG.startCash,
      position: 0,
      isBot: Boolean(cfg.isBot),
      botLevel: cfg.botLevel || 'normal',
      bankrupt: false,
      skippedTurns: 0,
      jailTurns: 0,
      getOutOfJailCards: 0,
      consecutiveDoubles: 0,
      stats: { propertiesBought: 0, rentPaid: 0, rentEarned: 0, upgrades: 0 }
    })),
    properties,
    pendingDecision: null,
    lastRoll: null,
    winnerId: null,
    log: [`Trận đấu bắt đầu. ${configs[0]?.name || 'Người chơi 1'} đi trước.`]
  };
}

function normalizePlayerConfigs(playerConfigs) {
  const result = playerConfigs.slice(0, GAME_CONFIG.maxPlayers);
  while (result.length < GAME_CONFIG.maxPlayers) {
    const i = result.length;
    result.push({
      id: `bot${i + 1}`,
      name: `Bot ${i + 1}`,
      characterId: CHARACTERS[(i + 2) % CHARACTERS.length].id,
      color: PLAYER_COLORS[i % PLAYER_COLORS.length],
      isBot: true,
      botLevel: i === 1 ? 'easy' : i === 2 ? 'normal' : 'hard'
    });
  }
  return result;
}

export function cloneState(state) {
  return JSON.parse(JSON.stringify(state));
}

export function getCurrentPlayer(state) {
  return state.players[state.currentPlayerIndex];
}

export function getCell(state, position) {
  return state.board[position % state.board.length];
}

export function getPropertyCell(state, propertyId) {
  return state.board.find(c => c.id === propertyId);
}

export function getAlivePlayers(state) {
  return state.players.filter(p => !p.bankrupt);
}

export function getPlayerProperties(state, playerId) {
  return Object.values(state.properties)
    .filter(prop => prop.ownerId === playerId)
    .map(prop => ({ ...prop, cell: getPropertyCell(state, prop.id) }));
}

export function getNetWorth(state, playerId) {
  const player = state.players.find(p => p.id === playerId);
  if (!player) return 0;
  const assets = getPlayerProperties(state, playerId).reduce((sum, prop) => {
    const cell = prop.cell;
    return sum + Math.floor(cell.price * 0.7) + prop.level * Math.floor(cell.upgradeCost * 0.65);
  }, 0);
  return player.cash + assets;
}

export function isGameOver(state) {
  return Boolean(state.winnerId) || getAlivePlayers(state).length <= 1 || state.turn > 220;
}

export function availableActions(state, actorId) {
  const player = getCurrentPlayer(state);
  if (!player || player.id !== actorId || player.bankrupt || isGameOver(state)) return [];
  if (state.phase === 'jail') return ['JAIL_PAY', 'JAIL_ROLL'];
  if (state.phase === 'roll') return ['ROLL'];
  if (state.phase === 'decision') {
    const actions = ['END_TURN'];
    if (state.pendingDecision?.playerId === actorId) {
      if (state.pendingDecision.kind === 'buy') actions.unshift('BUY', 'SKIP');
      if (state.pendingDecision.kind === 'upgrade') actions.unshift('UPGRADE', 'SKIP');
      if (state.pendingDecision.kind === 'takeover') actions.unshift('TAKEOVER', 'SKIP');
    }
    return actions;
  }
  return [];
}

export function applyAction(state, action = {}) {
  if (isGameOver(state)) return finalizeGame(state);
  const actorId = action.actorId;
  const current = getCurrentPlayer(state);
  if (!current || current.bankrupt) return endTurn(state);
  if (actorId && actorId !== current.id) return state;

  switch (action.type) {
    case 'ROLL': return rollDice(state);
    case 'JAIL_PAY': return payJailBail(state);
    case 'JAIL_ROLL': return rollForJail(state);
    case 'BUY': return buyProperty(state);
    case 'UPGRADE': return upgradeProperty(state);
    case 'TAKEOVER': return takeoverProperty(state);
    case 'SKIP': return skipDecision(state);
    case 'END_TURN': return endTurn(state);
    default: return state;
  }
}

export function rollDice(state) {
  const next = cloneState(state);
  if (next.phase !== 'roll' || isGameOver(next)) return next;
  const player = getCurrentPlayer(next);
  if (!player || player.bankrupt) return endTurn(next);
  if (player.jailTurns > 0) {
    next.phase = 'jail';
    addLog(next, `${player.name} đang ở Nhà tù Cali, cần chọn trả tiền hoặc thử tung đôi.`);
    return next;
  }

  const rng = createRng(`${next.seed}:dice:${next.turn}:${player.id}:${player.consecutiveDoubles || 0}`);
  const d1 = rng.int(1, 6);
  const d2 = rng.int(1, 6);
  const steps = d1 + d2;
  const isDouble = d1 === d2;
  player.consecutiveDoubles = isDouble ? (player.consecutiveDoubles || 0) + 1 : 0;
  next.lastRoll = { d1, d2, steps, actorId: player.id, turn: next.turn, isDouble, doubleCount: player.consecutiveDoubles };

  if (isDouble && player.consecutiveDoubles >= 3) {
    addLog(next, `${player.name} tung đôi lần thứ 3 (${d1}-${d2}) nên bị đưa thẳng vào Nhà tù Cali.`);
    player.consecutiveDoubles = 0;
    next.extraTurnPlayerId = null;
    enterJail(next, player);
    next.phase = 'decision';
    next.pendingDecision = null;
    return endTurn(finalizeGame(next));
  }

  const oldPosition = player.position;
  const newPosition = (oldPosition + steps) % next.board.length;
  const passedStart = oldPosition + steps >= next.board.length;

  if (passedStart) {
    player.cash += GAME_CONFIG.salary;
    addLog(next, `${player.name} đi qua Khởi hành và nhận ${GAME_CONFIG.salary}K.`);
  }

  player.position = newPosition;
  addLog(next, `${player.name} tung ${d1} + ${d2} = ${steps}, đến ô ${getCell(next, newPosition).name}.`);
  if (isDouble) {
    next.extraTurnPlayerId = player.id;
    addLog(next, `${player.name} tung đôi nên sẽ được đi tiếp sau khi xử lý ô hiện tại.`);
  } else {
    next.extraTurnPlayerId = null;
  }
  next.phase = 'decision';
  next.pendingDecision = null;
  resolveLanding(next, player);
  if (player.jailTurns > 0) next.extraTurnPlayerId = null;
  return finalizeGame(next);
}

function resolveLanding(state, player) {
  const cell = getCell(state, player.position);
  if (cell.type === 'start') {
    addLog(state, `${player.name} đứng tại Khởi hành.`);
    return;
  }

  if (cell.type === 'property') {
    const prop = state.properties[cell.id];
    if (!prop.ownerId) {
      state.pendingDecision = { kind: 'buy', playerId: player.id, propertyId: cell.id, price: cell.price };
      addLog(state, `${cell.name} chưa có chủ. Giá mua ${cell.price}K.`);
      return;
    }
    if (prop.ownerId === player.id) {
      if (prop.level < GAME_CONFIG.maxPropertyLevel && player.cash >= cell.upgradeCost) {
        state.pendingDecision = { kind: 'upgrade', playerId: player.id, propertyId: cell.id, cost: cell.upgradeCost };
        addLog(state, `${player.name} có thể nâng cấp ${cell.name} với ${cell.upgradeCost}K.`);
      } else {
        addLog(state, `${player.name} ghé thăm tài sản của mình: ${cell.name}.`);
      }
      return;
    }
    payRent(state, player, prop.ownerId, cell, prop);
    return;
  }

  if (cell.type === 'tax') {
    transferCash(state, player.id, null, cell.amount, `${player.name} nộp ${cell.amount}K cho ${cell.name}.`);
    return;
  }

  if (cell.type === 'festival') {
    player.cash += cell.amount;
    addLog(state, `${player.name} tham gia ${cell.name} và nhận ${cell.amount}K.`);
    return;
  }

  if (cell.type === 'chance') {
    applyChance(state, player, cell);
    return;
  }

  if (cell.type === 'jail') {
    enterJail(state, player, `${player.name} đi vào Nhà tù Cali và bị giữ ${GAME_CONFIG.jailRounds} lượt.`);
    return;
  }

  if (cell.type === 'airport') {
    const fee = 60;
    transferCash(state, player.id, null, fee, `${player.name} dùng ${cell.name}, trả phí ${fee}K.`);
    const rng = createRng(`${state.seed}:airport:${state.turn}:${player.id}`);
    const target = rng.int(0, state.board.length - 1);
    player.position = target;
    addLog(state, `${player.name} bay đến ${getCell(state, target).name}.`);
    const newCell = getCell(state, target);
    if (newCell.type !== 'airport') {
      resolveLanding(state, player);
    }
    return;
  }

  addLog(state, `${player.name} nghỉ tại ${cell.name}.`);
}

function payRent(state, tenant, ownerId, cell, prop) {
  const owner = state.players.find(p => p.id === ownerId);
  if (!owner || owner.bankrupt) return;
  const groupMultiplier = countOwnedGroup(state, ownerId, cell.group) >= 3 ? 1.25 : 1;
  const rent = Math.ceil(cell.baseRent * (prop.level + 1) * (1 + prop.level * 0.55) * groupMultiplier);
  transferCash(state, tenant.id, owner.id, rent, `${tenant.name} trả ${rent}K tiền thuê ${cell.name} cho ${owner.name}.`);
  tenant.stats.rentPaid += rent;
  owner.stats.rentEarned += rent;
  if (!tenant.bankrupt) {
    const takeoverPrice = getTakeoverPrice(cell, prop);
    if (tenant.cash >= takeoverPrice) {
      state.pendingDecision = {
        kind: 'takeover',
        playerId: tenant.id,
        propertyId: cell.id,
        previousOwnerId: owner.id,
        price: takeoverPrice,
        rentPaid: rent
      };
      addLog(state, `${tenant.name} có thể mua lại ${cell.name} từ ${owner.name} với ${takeoverPrice}K (+30% vốn đầu tư).`);
    }
  }
}

export function getPropertyInvestment(cell, prop) {
  if (!cell || !prop) return 0;
  return cell.price + (prop.level || 0) * cell.upgradeCost;
}

export function getTakeoverPrice(cell, prop) {
  return Math.ceil(getPropertyInvestment(cell, prop) * GAME_CONFIG.takeoverMultiplier);
}

function countOwnedGroup(state, ownerId, group) {
  return Object.values(state.properties).filter(prop => {
    const cell = getPropertyCell(state, prop.id);
    return prop.ownerId === ownerId && cell?.group === group;
  }).length;
}

function transferCash(state, fromId, toId, amount, message) {
  const from = state.players.find(p => p.id === fromId);
  const to = toId ? state.players.find(p => p.id === toId) : null;
  if (from) from.cash -= amount;
  if (to) to.cash += amount;
  addLog(state, message);
  if (from && from.cash < GAME_CONFIG.bankruptcyLimit) {
    bankruptPlayer(state, from, toId);
  }
}

function applyChance(state, player, cell) {
  const rng = createRng(`${state.seed}:chance:${state.turn}:${player.id}:${cell.id}`);
  const choices = [
    { text: 'Trúng hợp đồng quảng cáo', cash: 180 },
    { text: 'Sửa đường trước nhà', cash: -130 },
    { text: 'Được tài trợ du lịch', cash: 120 },
    { text: 'Mất ví ở sân bay', cash: -100 },
    { text: 'Bán hàng online thắng lớn', cash: 160 },
    { text: 'Đóng góp quỹ cộng đồng', cash: -80 },
    { text: 'Nhận thẻ Thoát khỏi Nhà tù Cali', jailFree: true },
    { text: 'Di chuyển đến Chợ Bến Thành', moveTo: 1 },
    { text: 'Đi thăm Cầu Rồng', moveTo: 5 },
    { text: 'Bị bảo vệ mời vào Nhà tù Cali', goToJail: true }
  ];
  const card = choices[rng.int(0, choices.length - 1)];
  if (card.cash) {
    if (card.cash > 0) {
      player.cash += card.cash;
      addLog(state, `${player.name}: ${card.text}, nhận ${card.cash}K.`);
    } else {
      transferCash(state, player.id, null, Math.abs(card.cash), `${player.name}: ${card.text}, mất ${Math.abs(card.cash)}K.`);
    }
  }
  if (card.jailFree) {
    player.getOutOfJailCards = (player.getOutOfJailCards || 0) + 1;
    addLog(state, `${player.name}: ${card.text}. Thẻ sẽ tự dùng ở lần vào tù tiếp theo.`);
  }
  if (card.goToJail) {
    addLog(state, `${player.name}: ${card.text}.`);
    enterJail(state, player);
  }
  if (typeof card.moveTo === 'number') {
    const old = player.position;
    player.position = card.moveTo;
    if (card.moveTo < old) {
      player.cash += GAME_CONFIG.salary;
      addLog(state, `${player.name} đi qua Khởi hành và nhận ${GAME_CONFIG.salary}K.`);
    }
    addLog(state, `${player.name}: ${card.text}.`);
    const movedCell = getCell(state, player.position);
    if (movedCell.type === 'property') resolveLanding(state, player);
  }
}

export function payJailBail(state) {
  const next = cloneState(state);
  const player = getCurrentPlayer(next);
  if (next.phase !== 'jail' || !player || player.jailTurns <= 0) return next;
  if (player.cash < GAME_CONFIG.jailBail) {
    addLog(next, `${player.name} không đủ ${GAME_CONFIG.jailBail}K để ra tù ngay.`);
    return next;
  }
  player.cash -= GAME_CONFIG.jailBail;
  player.jailTurns = 0;
  next.phase = 'roll';
  addLog(next, `${player.name} trả ${GAME_CONFIG.jailBail}K và được ra khỏi Nhà tù Cali ngay.`);
  return finalizeGame(next);
}

export function rollForJail(state) {
  const next = cloneState(state);
  if (next.phase !== 'jail' || isGameOver(next)) return next;
  const player = getCurrentPlayer(next);
  if (!player || player.bankrupt || player.jailTurns <= 0) return next;

  const rng = createRng(`${next.seed}:jail:${next.turn}:${player.id}:${player.jailTurns}`);
  const d1 = rng.int(1, 6);
  const d2 = rng.int(1, 6);
  const steps = d1 + d2;
  next.lastRoll = { d1, d2, steps, jail: true, actorId: player.id, turn: next.turn };

  if (d1 === d2) {
    player.jailTurns = 0;
    const oldPosition = player.position;
    const newPosition = (oldPosition + steps) % next.board.length;
    const passedStart = oldPosition + steps >= next.board.length;
    if (passedStart) {
      player.cash += GAME_CONFIG.salary;
      addLog(next, `${player.name} đi qua Khởi hành và nhận ${GAME_CONFIG.salary}K.`);
    }
    player.position = newPosition;
    next.phase = 'decision';
    next.pendingDecision = null;
    addLog(next, `${player.name} tung đôi ${d1}-${d2}, thoát tù và đi ${steps} bước đến ${getCell(next, newPosition).name}.`);
    resolveLanding(next, player);
    return finalizeGame(next);
  }

  player.jailTurns = Math.max(0, player.jailTurns - 1);
  addLog(next, `${player.name} tung ${d1} + ${d2}, chưa được ra tù. Còn ${player.jailTurns} lượt bị giữ.`);
  if (player.jailTurns === 0) addLog(next, `${player.name} đã hết thời hạn giữ và sẽ được đi ở lượt sau.`);
  return endTurn(finalizeGame(next));
}

function enterJail(state, player, message = null) {
  const jailIndex = getJailIndex(state);
  if ((player.getOutOfJailCards || 0) > 0) {
    player.getOutOfJailCards -= 1;
    if (jailIndex >= 0) player.position = jailIndex;
    addLog(state, `${player.name} dùng thẻ Thoát khỏi Nhà tù Cali và không bị giữ.`);
    return;
  }
  if (jailIndex >= 0) player.position = jailIndex;
  player.jailTurns = GAME_CONFIG.jailRounds;
  addLog(state, message || `${player.name} bị đưa vào Nhà tù Cali trong ${GAME_CONFIG.jailRounds} lượt.`);
}

export function getJailIndex(state) {
  return state.board.findIndex(c => c.type === 'jail');
}

export function buyProperty(state) {
  const next = cloneState(state);
  const decision = next.pendingDecision;
  const player = getCurrentPlayer(next);
  if (next.phase !== 'decision' || !decision || decision.kind !== 'buy' || decision.playerId !== player.id) return next;
  const cell = getPropertyCell(next, decision.propertyId);
  const prop = next.properties[decision.propertyId];
  if (!cell || !prop || prop.ownerId || player.cash < cell.price) {
    addLog(next, `${player.name} không đủ tiền để mua.`);
    next.pendingDecision = null;
    return endTurn(next);
  }
  player.cash -= cell.price;
  prop.ownerId = player.id;
  prop.level = 0;
  player.stats.propertiesBought += 1;
  addLog(next, `${player.name} mua ${cell.name} với giá ${cell.price}K.`);
  next.pendingDecision = null;
  return endTurn(finalizeGame(next));
}

export function upgradeProperty(state) {
  const next = cloneState(state);
  const decision = next.pendingDecision;
  const player = getCurrentPlayer(next);
  if (next.phase !== 'decision' || !decision || decision.kind !== 'upgrade' || decision.playerId !== player.id) return next;
  const cell = getPropertyCell(next, decision.propertyId);
  const prop = next.properties[decision.propertyId];
  if (!cell || !prop || prop.ownerId !== player.id || prop.level >= GAME_CONFIG.maxPropertyLevel || player.cash < cell.upgradeCost) {
    addLog(next, `${player.name} chưa thể nâng cấp.`);
    next.pendingDecision = null;
    return endTurn(next);
  }
  player.cash -= cell.upgradeCost;
  prop.level += 1;
  player.stats.upgrades += 1;
  addLog(next, `${player.name} nâng cấp ${cell.name} lên cấp ${prop.level}.`);
  next.pendingDecision = null;
  return endTurn(finalizeGame(next));
}

export function takeoverProperty(state) {
  const next = cloneState(state);
  const decision = next.pendingDecision;
  const player = getCurrentPlayer(next);
  if (next.phase !== 'decision' || !decision || decision.kind !== 'takeover' || decision.playerId !== player.id) return next;
  const cell = getPropertyCell(next, decision.propertyId);
  const prop = next.properties[decision.propertyId];
  const oldOwner = next.players.find(p => p.id === prop?.ownerId);
  const price = getTakeoverPrice(cell, prop);
  if (!cell || !prop || !oldOwner || oldOwner.id === player.id || player.cash < price) {
    addLog(next, `${player.name} chưa đủ điều kiện mua lại công trình.`);
    next.pendingDecision = null;
    return endTurn(next);
  }
  player.cash -= price;
  oldOwner.cash += price;
  prop.ownerId = player.id;
  player.stats.propertiesBought += 1;
  addLog(next, `${player.name} mua lại ${cell.name} từ ${oldOwner.name} với ${price}K. Cấp công trình được giữ nguyên.`);
  next.pendingDecision = null;
  return endTurn(finalizeGame(next));
}

export function skipDecision(state) {
  const next = cloneState(state);
  const player = getCurrentPlayer(next);
  if (next.pendingDecision) {
    addLog(next, `${player.name} bỏ qua quyết định.`);
  }
  next.pendingDecision = null;
  return endTurn(finalizeGame(next));
}

export function endTurn(state) {
  const next = cloneState(state);
  if (isGameOver(next)) return finalizeGame(next);
  next.pendingDecision = null;
  next.phase = 'roll';
  const alive = getAlivePlayers(next);
  if (alive.length <= 1) return finalizeGame(next);

  const previousIndex = next.currentPlayerIndex;
  const current = next.players[previousIndex];
  if (next.extraTurnPlayerId && current?.id === next.extraTurnPlayerId && !current.bankrupt && current.jailTurns <= 0) {
    next.extraTurnPlayerId = null;
    next.turn += 1;
    next.phase = 'roll';
    addLog(next, `${current.name} được đi tiếp vì tung hai xúc xắc giống nhau.`);
    return finalizeGame(next);
  }
  next.extraTurnPlayerId = null;

  let index = previousIndex;
  for (let step = 0; step < next.players.length; step++) {
    index = (index + 1) % next.players.length;
    if (!next.players[index].bankrupt) break;
  }
  next.currentPlayerIndex = index;
  if (index <= previousIndex) next.round += 1;
  next.turn += 1;
  const newCurrent = getCurrentPlayer(next);
  next.phase = newCurrent?.jailTurns > 0 ? 'jail' : 'roll';
  addLog(next, `Đến lượt ${newCurrent.name}.`);
  if (newCurrent?.jailTurns > 0) addLog(next, `${newCurrent.name} đang ở Nhà tù Cali. Còn ${newCurrent.jailTurns} lượt bị giữ.`);
  return finalizeGame(next);
}

function bankruptPlayer(state, player, creditorId = null) {
  if (player.bankrupt) return;
  player.bankrupt = true;
  addLog(state, `${player.name} phá sản!`);
  for (const prop of Object.values(state.properties)) {
    if (prop.ownerId === player.id) {
      prop.ownerId = creditorId || null;
      if (!creditorId) prop.level = 0;
    }
  }
}

export function finalizeGame(state) {
  const next = cloneState(state);
  const alive = getAlivePlayers(next);
  if (alive.length === 1) {
    next.winnerId = alive[0].id;
    next.phase = 'gameover';
    addLog(next, `${alive[0].name} thắng vì là người cuối cùng còn lại!`);
    return next;
  }
  if (next.turn > 220) {
    const ranked = [...next.players].sort((a, b) => getNetWorth(next, b.id) - getNetWorth(next, a.id));
    next.winnerId = ranked[0]?.id || null;
    next.phase = 'gameover';
    addLog(next, `${ranked[0]?.name || 'Người chơi'} thắng theo tổng tài sản sau giới hạn lượt.`);
  }
  return next;
}

export function runBotDecision(state) {
  let next = cloneState(state);
  const bot = getCurrentPlayer(next);
  if (!bot || !bot.isBot || bot.bankrupt || isGameOver(next)) return next;
  const botAction = chooseBotAction(next);
  if (!botAction) return next;
  return applyAction(next, { type: botAction.type, actorId: bot.id });
}

export function chooseBotAction(state) {
  const bot = getCurrentPlayer(state);
  if (!bot || !bot.isBot || bot.bankrupt || isGameOver(state)) return null;
  if (state.phase === 'jail') {
    const buffer = bot.botLevel === 'hard' ? 360 : bot.botLevel === 'easy' ? 620 : 480;
    if (bot.cash - GAME_CONFIG.jailBail >= buffer) return { type: 'JAIL_PAY' };
    return { type: 'JAIL_ROLL' };
  }
  if (state.phase === 'roll') return { type: 'ROLL' };

  if (state.phase === 'decision') {
    const decision = state.pendingDecision;
    if (!decision) return { type: 'END_TURN' };
    if (decision.kind === 'buy') {
      return shouldBotBuy(state, bot, decision.propertyId)
        ? { type: 'BUY' }
        : { type: 'SKIP' };
    }
    if (decision.kind === 'upgrade') {
      return shouldBotUpgrade(state, bot, decision.propertyId)
        ? { type: 'UPGRADE' }
        : { type: 'SKIP' };
    }
    if (decision.kind === 'takeover') {
      return shouldBotTakeover(state, bot, decision.propertyId)
        ? { type: 'TAKEOVER' }
        : { type: 'SKIP' };
    }
    return { type: 'END_TURN' };
  }
  return null;
}

export function runBotsUntilHuman(state, maxSteps = 30) {
  let next = cloneState(state);
  let steps = 0;
  while (!isGameOver(next) && getCurrentPlayer(next)?.isBot && steps < maxSteps) {
    next = runBotDecision(next);
    steps += 1;
  }
  return next;
}

function shouldBotBuy(state, bot, propertyId) {
  const cell = getPropertyCell(state, propertyId);
  if (!cell) return false;
  const buffer = bot.botLevel === 'hard' ? 250 : bot.botLevel === 'easy' ? 520 : 380;
  const roi = cell.baseRent / cell.price;
  const groupOwned = countOwnedGroup(state, bot.id, cell.group);
  const strategicBonus = groupOwned * 0.03;
  const threshold = bot.botLevel === 'hard' ? 0.12 : bot.botLevel === 'easy' ? 0.18 : 0.15;
  return bot.cash - cell.price >= buffer && roi + strategicBonus >= threshold;
}

function shouldBotUpgrade(state, bot, propertyId) {
  const cell = getPropertyCell(state, propertyId);
  const prop = state.properties[propertyId];
  if (!cell || !prop) return false;
  const buffer = bot.botLevel === 'hard' ? 300 : bot.botLevel === 'easy' ? 650 : 460;
  const worthIt = cell.baseRent * (prop.level + 2) > cell.upgradeCost * 0.35;
  return prop.level < GAME_CONFIG.maxPropertyLevel && bot.cash - cell.upgradeCost >= buffer && worthIt;
}

function shouldBotTakeover(state, bot, propertyId) {
  const cell = getPropertyCell(state, propertyId);
  const prop = state.properties[propertyId];
  if (!cell || !prop || prop.ownerId === bot.id) return false;
  const price = getTakeoverPrice(cell, prop);
  const buffer = bot.botLevel === 'hard' ? 420 : bot.botLevel === 'easy' ? 820 : 600;
  const strategic = countOwnedGroup(state, bot.id, cell.group) >= 2;
  const rentPower = cell.baseRent * (prop.level + 1) * (1 + prop.level * 0.55);
  const maxAcceptable = strategic ? price * 0.9 : price * 0.72;
  return bot.cash - price >= buffer && rentPower * 7 >= maxAcceptable;
}

export function summarizeState(state) {
  return state.players.map(p => ({
    id: p.id,
    name: p.name,
    cash: p.cash,
    position: p.position,
    bankrupt: p.bankrupt,
    netWorth: getNetWorth(state, p.id),
    properties: getPlayerProperties(state, p.id).length
  }));
}

function addLog(state, message) {
  state.log = state.log || [];
  if (state.log[state.log.length - 1] !== message) state.log.push(message);
  if (state.log.length > GAME_CONFIG.maxLogItems) state.log = state.log.slice(-GAME_CONFIG.maxLogItems);
}

function hashSeed(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

export function createRng(seed) {
  let t = hashSeed(String(seed));
  return {
    float() {
      t += 0x6D2B79F5;
      let x = t;
      x = Math.imul(x ^ (x >>> 15), x | 1);
      x ^= x + Math.imul(x ^ (x >>> 7), x | 61);
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    },
    int(min, max) {
      return Math.floor(this.float() * (max - min + 1)) + min;
    }
  };
}

import assert from 'assert/strict';
import {
  createInitialState,
  applyAction,
  runBotsUntilHuman,
  getCurrentPlayer,
  getJailIndex,
  GAME_CONFIG,
  getPropertyCell,
  getTakeoverPrice
} from '../src/index.js';

const tests = [];
function test(name, fn) {
  tests.push({ name, fn });
}

test('initial state has 4 players and starts in roll phase', () => {
  const state = createInitialState({ seed: 'test', playerConfigs: [{ id: 'p1', name: 'A' }] });
  assert.equal(state.players.length, 4);
  assert.equal(state.phase, 'roll');
  assert.equal(getCurrentPlayer(state).id, 'p1');
});

test('roll moves current player', () => {
  const state = createInitialState({ seed: 'test', playerConfigs: [{ id: 'p1', name: 'A' }] });
  const next = applyAction(state, { type: 'ROLL', actorId: 'p1' });
  assert.ok(next.lastRoll.steps >= 2 && next.lastRoll.steps <= 12);
  assert.notEqual(next.players[0].position, 0);
});

test('landing on Nhà tù Cali locks player for 3 rounds', () => {
  const state = createInitialState({ seed: 'jail-test', playerConfigs: [{ id: 'p1', name: 'A' }] });
  const jailIndex = getJailIndex(state);
  state.players[0].position = (jailIndex - 2 + state.board.length) % state.board.length;
  state.seed = 'force-jail-move';
  let found = null;
  for (let i = 0; i < 1000; i += 1) {
    const trial = createInitialState({ seed: `jail-${i}`, playerConfigs: [{ id: 'p1', name: 'A' }] });
    trial.players[0].position = (jailIndex - 2 + trial.board.length) % trial.board.length;
    const next = applyAction(trial, { type: 'ROLL', actorId: 'p1' });
    if (next.players[0].position === jailIndex) {
      found = next;
      break;
    }
  }
  assert.ok(found, 'need deterministic seed that lands on jail');
  assert.equal(found.players[0].jailTurns, GAME_CONFIG.jailRounds);
});

test('paying jail bail moves player back to roll phase', () => {
  const state = createInitialState({ seed: 'pay-jail', playerConfigs: [{ id: 'p1', name: 'A' }] });
  state.phase = 'jail';
  state.players[0].jailTurns = GAME_CONFIG.jailRounds;
  const next = applyAction(state, { type: 'JAIL_PAY', actorId: 'p1' });
  assert.equal(next.players[0].jailTurns, 0);
  assert.equal(next.phase, 'roll');
  assert.equal(next.players[0].cash, GAME_CONFIG.startCash - GAME_CONFIG.jailBail);
});

test('get out of jail card is consumed on next jail entry', () => {
  const state = createInitialState({ seed: 'card-jail', playerConfigs: [{ id: 'p1', name: 'A' }] });
  const jailIndex = getJailIndex(state);
  state.players[0].getOutOfJailCards = 1;
  state.players[0].position = (jailIndex - 2 + state.board.length) % state.board.length;
  let found = null;
  for (let i = 0; i < 1000; i += 1) {
    const trial = createInitialState({ seed: `card-jail-${i}`, playerConfigs: [{ id: 'p1', name: 'A' }] });
    trial.players[0].getOutOfJailCards = 1;
    trial.players[0].position = (jailIndex - 2 + trial.board.length) % trial.board.length;
    const next = applyAction(trial, { type: 'ROLL', actorId: 'p1' });
    if (next.players[0].position === jailIndex) {
      found = next;
      break;
    }
  }
  assert.ok(found, 'need deterministic seed that lands on jail');
  assert.equal(found.players[0].jailTurns, 0);
  assert.equal(found.players[0].getOutOfJailCards, 0);
});


test('takeover lets a player buy opponent property for 130 percent of investment', () => {
  const state = createInitialState({ seed: 'takeover', playerConfigs: [{ id: 'p1', name: 'A' }, { id: 'p2', name: 'B' }] });
  state.currentPlayerIndex = 0;
  state.phase = 'decision';
  state.players[0].cash = 2000;
  state.players[1].cash = 100;
  state.properties.p1.ownerId = 'p2';
  state.properties.p1.level = 3;
  state.pendingDecision = { kind: 'takeover', playerId: 'p1', propertyId: 'p1', previousOwnerId: 'p2' };
  const price = getTakeoverPrice(getPropertyCell(state, 'p1'), state.properties.p1);
  const next = applyAction(state, { type: 'TAKEOVER', actorId: 'p1' });
  assert.equal(next.properties.p1.ownerId, 'p1');
  assert.equal(next.properties.p1.level, 3);
  assert.equal(next.players[0].cash, 2000 - price);
  assert.equal(next.players[1].cash, 100 + price);
});

test('three consecutive doubles sends player to Nhà tù Cali', () => {
  let found = null;
  for (let i = 0; i < 1000; i += 1) {
    const trial = createInitialState({ seed: `third-double-${i}`, playerConfigs: [{ id: 'p1', name: 'A' }] });
    trial.players[0].consecutiveDoubles = 2;
    const next = applyAction(trial, { type: 'ROLL', actorId: 'p1' });
    if (next.lastRoll?.isDouble) {
      found = next;
      break;
    }
  }
  assert.ok(found, 'need deterministic seed that rolls a double');
  assert.equal(found.players[0].jailTurns, GAME_CONFIG.jailRounds);
  assert.equal(found.players[0].position, getJailIndex(found));
});

test('bot loop eventually returns to human', () => {
  let state = createInitialState({ seed: 'test', playerConfigs: [{ id: 'p1', name: 'A' }] });
  state = applyAction(state, { type: 'ROLL', actorId: 'p1' });
  state = applyAction(state, { type: 'END_TURN', actorId: 'p1' });
  const next = runBotsUntilHuman(state, 80);
  assert.equal(getCurrentPlayer(next).id, 'p1');
});

let failed = 0;
for (const t of tests) {
  try {
    await t.fn();
    console.log(`✓ ${t.name}`);
  } catch (error) {
    failed += 1;
    console.error(`✗ ${t.name}`);
    console.error(error);
  }
}

if (failed > 0) {
  process.exitCode = 1;
} else {
  console.log(`All ${tests.length} tests passed.`);
}

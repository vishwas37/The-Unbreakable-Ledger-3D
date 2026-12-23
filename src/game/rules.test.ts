import test from 'node:test';
import assert from 'node:assert/strict';
import {
  BASE_HONEST_NODES,
  GamePhase,
  QUORUM_THRESHOLD,
  SakshiLedger,
  buildEscrowLog,
  computeLampTargetWattage,
  computeSignalStrength,
  getObjectiveText,
} from './rules';

test('SakshiLedger starts at 18 honest votes under Clause 11(c) green state', () => {
  const ledger = new SakshiLedger();
  assert.equal(ledger.getVotesForBreach(), BASE_HONEST_NODES);
  assert.equal(ledger.status, 'GREEN');
  assert.equal(ledger.isLockedCrimson(), false);
  assert.equal(ledger.getCloudNodesHeld(), 22);
});

test('Activating rural trustee keys flips quorum to 22/42 CRIMSON_LOCKED', () => {
  const ledger = new SakshiLedger();
  ledger.activateLocalKey(19);
  assert.equal(ledger.getVotesForBreach(), 19);
  assert.equal(ledger.status, 'AMBER');
  assert.equal(ledger.isLockedCrimson(), false);

  ledger.activateLocalKey(24);
  ledger.activateLocalKey(31);
  ledger.activateLocalKey(37);
  assert.equal(ledger.getVotesForBreach(), QUORUM_THRESHOLD);
  assert.equal(ledger.status, 'CRIMSON_LOCKED');
  assert.equal(ledger.isLockedCrimson(), true);
  assert.equal(ledger.blockHash, '0xE71C0B94');
  assert.equal(ledger.getCloudNodesHeld(), 20);
});

test('Duplicate trustee activation is idempotent', () => {
  const ledger = new SakshiLedger();
  ledger.activateLocalKey(19);
  ledger.activateLocalKey(19);
  assert.equal(ledger.getVotesForBreach(), 19);
});

test('computeSignalStrength drops smoothly inside RF jammer radius', () => {
  assert.equal(computeSignalStrength(20), 100);
  assert.equal(computeSignalStrength(14), 100);
  assert.equal(computeSignalStrength(2), 0);
  const mid = computeSignalStrength(8.25);
  assert.ok(mid > 10 && mid < 50, `expected mid signal between 10 and 50, got ${mid}`);
});

test('computeLampTargetWattage transitions between 40W amber and 110W white', () => {
  const idle = computeLampTargetWattage(12);
  assert.equal(idle.detected, false);
  assert.equal(idle.targetWatt, 40);

  const triggered = computeLampTargetWattage(3.5);
  assert.equal(triggered.detected, true);
  assert.equal(triggered.targetWatt, 110);
});

test('buildEscrowLog records story milestones progressively', () => {
  const ledger = new SakshiLedger();
  const baseLog = buildEscrowLog(GamePhase.INVESTIGATE_CORRIDOR, ledger, false, false, false, false);
  assert.equal(baseLog.length, 3);

  ledger.activateAllRuralTrustees();
  const finalLog = buildEscrowLog(GamePhase.VICTORY, ledger, true, true, true, true);
  assert.ok(finalLog.length >= 8);
  assert.ok(finalLog.some((e) => e.event.includes('CRIMSON LOCK')));
  assert.ok(getObjectiveText(GamePhase.VICTORY).includes('22/42'));
});

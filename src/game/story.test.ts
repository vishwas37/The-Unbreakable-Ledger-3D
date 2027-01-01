import assert from 'node:assert/strict';
import test from 'node:test';
import { buildEscrowLog, GamePhase, SakshiLedger } from './rules';
import { CaseFile, Choice, decide, Ending, epilogue, newCase, scene, trail } from './story';

const paths: [Choice, Choice, Choice, Ending][] = [
  ['keep', 'driver', 'publish', 'revolution'],
  ['mask', 'driver', 'publish', 'whistleblower'],
  ['keep', 'driver', 'sign', 'collaborator'],
  ['mask', 'driver', 'sign', 'collaborator'],
  ['keep', 'witness', 'publish', 'martyr'],
  ['mask', 'witness', 'publish', 'martyr'],
  ['keep', 'witness', 'trade', 'compromise'],
  ['mask', 'witness', 'trade', 'compromise'],
];

test('Each route is playable through the offered buttons and has a distinct epilogue', () => {
  const echoes = new Set<string>();
  const endings = new Set<Ending>();
  for (const [register, line, verdict, ending] of paths) {
    let file: CaseFile = newCase();
    for (const action of [register, line, verdict]) {
      assert.ok(file.stage !== 'closed');
      assert.ok(scene(file).options.some(option => option.id === action));
      file = decide(file, action);
      assert.equal(decide(file, action), file, 'repeated input must be ignored');
    }
    assert.ok(file.stage === 'closed');
    assert.equal(file.ending, ending);
    assert.equal(trail(file).length, 3);
    echoes.add(epilogue(file).echo);
    endings.add(file.ending);
    assert.deepEqual(trail(newCase()), []);
  }
  assert.equal(echoes.size, 8);
  assert.equal(endings.size, 5);
});

test('The last call determines which deal can be made', () => {
  const start = newCase();
  assert.equal(decide(start, 'publish'), start);
  const register = decide(start, 'keep');
  const witness = decide(register, 'witness');
  const driver = decide(register, 'driver');
  assert.equal(decide(witness, 'sign'), witness);
  assert.equal(decide(driver, 'trade'), driver);
  assert.equal(decide(driver, 'witness'), driver);
});

test('Extraction alone never reports a successful vote', () => {
  const ledger = new SakshiLedger();
  const log = buildEscrowLog(GamePhase.SETTLED, ledger, true, true, true, true);
  assert.match(log.at(-1)!.event, /no trustee broadcast/);
  assert.equal(log.some(entry => entry.node === 'QUORUM'), false);
  assert.equal(ledger.getVotesForBreach(), 18);
});

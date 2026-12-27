import test from 'node:test';
import assert from 'node:assert/strict';
import { LAST_ORDER_DIALOGUES } from '../data/lastOrderDialogues';
import {
  buildDeckForShift,
  buildShuffledRound,
  calculateTipEarned,
  computeAccuracyPercent,
  createEmptyLastOrderProgress,
  finalizeShiftProgress,
  formatShiftClock,
  getComboMultiplier,
  getDialoguesForDifficulty,
  getPatienceStatus,
  recordSeenDialogue,
  resolveLastOrderKeyAction,
} from './lastOrderLogic';

test('dialogue bank contains 45 varied dialogues evenly spread across 3 difficulties', () => {
  assert.equal(LAST_ORDER_DIALOGUES.length, 45);
  assert.equal(getDialoguesForDifficulty('a1a2').length, 15);
  assert.equal(getDialoguesForDifficulty('b1b2').length, 15);
  assert.equal(getDialoguesForDifficulty('c1').length, 15);

  const ids = new Set(LAST_ORDER_DIALOGUES.map((d) => d.id));
  assert.equal(ids.size, LAST_ORDER_DIALOGUES.length);
  for (const d of LAST_ORDER_DIALOGUES) {
    assert.ok(d.line.trim().length > 0);
    assert.ok(d.focusExpression.trim().length > 0);
    assert.ok(d.focusIpa.startsWith('/'));
    assert.ok(d.explanationEs.trim().length > 0);
    assert.equal(d.options.length, 3);
  }
});

test('buildShuffledRound preserves exact correct option text after shuffling', () => {
  const sample = LAST_ORDER_DIALOGUES[0];
  const expectedText = sample.options[sample.correctIndex];
  const deterministicRng = () => 0.1;
  const round = buildShuffledRound(sample, deterministicRng);
  assert.equal(round.options.length, 3);
  assert.equal(round.options[round.correctIndex], expectedText);
});

test('buildDeckForShift returns unique entries for the chosen difficulty', () => {
  const deck = buildDeckForShift('b1b2', () => 0.42);
  assert.equal(deck.length, 15);
  assert.ok(deck.every((item) => item.difficulty === 'b1b2'));
  assert.equal(new Set(deck.map((item) => item.id)).size, 15);
});

test('calculateTipEarned applies combo multiplier and patience speed bonus', () => {
  assert.equal(getComboMultiplier(1), 1);
  assert.equal(getComboMultiplier(3), 2);
  assert.equal(getComboMultiplier(6), 3);

  assert.equal(calculateTipEarned('a1a2', 1, 0.1), 3); // base 3 * 1 + 0
  assert.equal(calculateTipEarned('a1a2', 1, 0.7), 5); // base 3 * 1 + 2
  assert.equal(calculateTipEarned('b1b2', 3, 0.4), 11); // base 5 * 2 + 1
  assert.equal(calculateTipEarned('c1', 6, 0.8), 26); // base 8 * 3 + 2
});

test('formatShiftClock and getPatienceStatus return clear human-readable cues', () => {
  assert.equal(formatShiftClock(90), '1:30');
  assert.equal(formatShiftClock(59.2), '1:00');
  assert.equal(formatShiftClock(4.1), '0:05');
  assert.equal(formatShiftClock(-3), '0:00');

  assert.equal(getPatienceStatus(0.8).tone, 'calm');
  assert.equal(getPatienceStatus(0.4).tone, 'hurry');
  assert.equal(getPatienceStatus(0.1).tone, 'critical');
  assert.equal(computeAccuracyPercent(7, 10), 70);
  assert.equal(computeAccuracyPercent(0, 0), 0);
});

test('recordSeenDialogue and finalizeShiftProgress update records without mutating input', () => {
  const base = createEmptyLastOrderProgress();
  const seen = recordSeenDialogue(base, 'a1-01');
  assert.deepEqual(base.seenIds, []);
  assert.deepEqual(seen.seenIds, ['a1-01']);
  assert.equal(recordSeenDialogue(seen, 'a1-01').seenIds.length, 1);

  const firstRun = finalizeShiftProgress(seen, 'a1a2', 24);
  assert.equal(firstRun.isNewRecord, true);
  assert.equal(firstRun.bestBefore, 0);
  assert.equal(firstRun.next.bestTips.a1a2, 24);
  assert.equal(firstRun.next.totalShiftsPlayed, 1);

  const secondRun = finalizeShiftProgress(firstRun.next, 'a1a2', 18);
  assert.equal(secondRun.isNewRecord, false);
  assert.equal(secondRun.next.bestTips.a1a2, 24);
  assert.equal(secondRun.next.totalShiftsPlayed, 2);
});

test('resolveLastOrderKeyAction maps controls cleanly across phases', () => {
  assert.deepEqual(resolveLastOrderKeyAction('Enter', 'title'), { type: 'start-or-continue' });
  assert.deepEqual(resolveLastOrderKeyAction('1', 'playing'), { type: 'answer', index: 0 });
  assert.deepEqual(resolveLastOrderKeyAction('3', 'playing'), { type: 'answer', index: 2 });
  assert.deepEqual(resolveLastOrderKeyAction(' ', 'playing'), { type: 'replay', slow: false });
  assert.deepEqual(resolveLastOrderKeyAction('s', 'playing'), { type: 'replay', slow: true });
  assert.deepEqual(resolveLastOrderKeyAction('p', 'playing'), { type: 'toggle-pause' });
  assert.deepEqual(resolveLastOrderKeyAction('Escape', 'paused'), { type: 'toggle-pause' });
  assert.deepEqual(resolveLastOrderKeyAction('Enter', 'feedback'), { type: 'start-or-continue' });
  assert.deepEqual(resolveLastOrderKeyAction('1', 'title'), null);
});

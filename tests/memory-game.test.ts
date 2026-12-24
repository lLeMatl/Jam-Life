import test from "node:test";
import assert from "node:assert/strict";
import { createPracticeGame, revealPracticeCard } from "../src/lib/memory-game.ts";

test("practice game creates twelve cards as six matching pairs", () => {
  const game = createPracticeGame(() => 0.42);
  assert.equal(game.board.length, 12);
  assert.deepEqual(game.board, Array(12).fill(-1));
  assert.deepEqual(game.found, []);
  assert.equal(game.practice, true);
  for (let value = 0; value < 6; value++)
    assert.equal(game.deck?.filter((card) => card === value).length, 2);
});

test("practice game reveals and records matching cards", () => {
  const game = createPracticeGame(() => 0.25);
  const first = 0;
  const matching = game.deck!.findIndex((value, index) => index > first && value === game.deck![first]);
  const oneUp = revealPracticeCard(game, first);
  assert.equal(oneUp.board[first], game.deck![first]);
  assert.deepEqual(oneUp.found, []);
  const matched = revealPracticeCard(oneUp, matching);
  assert.deepEqual(matched.found, [first, matching]);
  assert.deepEqual(matched.open, []);
});

test("practice game hides a missed pair when the next card is selected", () => {
  const game = createPracticeGame(() => 0.73);
  const first = 0;
  const second = game.deck!.findIndex((value, index) => index > first && value !== game.deck![first]);
  const third = game.deck!.findIndex((value, index) => index > second && ![game.deck![first], game.deck![second]].includes(value));
  const twoUp = revealPracticeCard(revealPracticeCard(game, first), second);
  assert.deepEqual(twoUp.open, [first, second]);
  const next = revealPracticeCard(twoUp, third);
  assert.deepEqual(next.open, [third]);
  assert.equal(next.board[first], -1);
  assert.equal(next.board[second], -1);
  assert.equal(next.board[third], game.deck![third]);
});

test("practice game can complete all six pairs without an API", () => {
  let game = createPracticeGame(() => 0.58);
  for (let value = 0; value < 6; value++) {
    const pair = game.deck!.flatMap((card, index) => card === value ? [index] : []);
    game = revealPracticeCard(game, pair[0]);
    game = revealPracticeCard(game, pair[1]);
  }
  assert.equal(game.found.length, 12);
  assert.equal(game.open.length, 0);
});

test("practice game safely ignores invalid and completed-card selections", () => {
  const game = createPracticeGame();
  assert.strictEqual(revealPracticeCard(game, -1), game);
  assert.strictEqual(revealPracticeCard(game, 12), game);
  const oneUp = revealPracticeCard(game, 0);
  assert.strictEqual(revealPracticeCard(oneUp, 0), oneUp);
  const pair = game.deck!.findIndex((value, index) => index > 0 && value === game.deck![0]);
  const completePair = revealPracticeCard(revealPracticeCard(game, 0), pair);
  assert.strictEqual(revealPracticeCard(completePair, 0), completePair);
});

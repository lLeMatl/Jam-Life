export type MemoryGameState = {
  board: number[];
  found: number[];
  open: number[];
  deck?: number[];
  practice: boolean;
};

const PAIR_COUNT = 6;

/** Create a non-reward practice board that works without an account/API. */
export function createPracticeGame(random: () => number = Math.random): MemoryGameState {
  const deck = Array.from({ length: PAIR_COUNT }, (_, value) => [value, value]).flat();
  for (let index = deck.length - 1; index > 0; index--) {
    const swapIndex = Math.floor(random() * (index + 1));
    [deck[index], deck[swapIndex]] = [deck[swapIndex], deck[index]];
  }
  return {
    board: Array(deck.length).fill(-1),
    found: [],
    open: [],
    deck,
    practice: true,
  };
}

/** Reveal a practice card, resolve matches and hide a missed pair on next turn. */
export function revealPracticeCard(
  game: MemoryGameState,
  index: number,
): MemoryGameState {
  const deck = game.deck;
  if (
    !game.practice ||
    !deck ||
    !Number.isInteger(index) ||
    index < 0 ||
    index >= deck.length ||
    game.found.includes(index) ||
    game.open.includes(index)
  ) return game;

  const board = [...game.board];
  const open = [...game.open];
  if (open.length === 2) {
    for (const oldIndex of open) board[oldIndex] = -1;
    open.length = 0;
  }
  if (open.includes(index)) return game;

  board[index] = deck[index];
  open.push(index);
  const found = [...game.found];
  if (open.length === 2 && deck[open[0]] === deck[open[1]]) {
    found.push(...open);
    open.length = 0;
  }

  return { ...game, board, found, open };
}

/*
  Puzzles carrying `sd`, written by hand to the field contract in
  docs/night/2026-11-18-showdown-facts.md. PokerEdge may not send `sd` yet
  (night 2026-11-18), so the wording tests and the preview page
  (preview/index.html) are built against these. The numbers are worked
  out from each hand, not copied from a real summary.

  Every table is the same three-handed hand up to the river so the pot is
  easy to check: BTN raises to 2.5, SB folds, BB (hero) calls → 5.5bb;
  flop BB checks, BTN bets 1.8 (⅓), BB calls → 9.1bb; turn checked through;
  river BB checks, BTN bets 6.8 (¾). At the decision: 6.8 to call, 15.9 in
  the pot, so a call needs 6.8 / 22.7 = 30%.
*/

const SEATS = [
  ['SB', 20],
  ['BB', 40],
  ['BTN', 55],
]
const PRE = [
  [0, 0, 's', 0.5],
  [1, 0, 'B', 1],
  [2, 0, 'r', 2.5],
  [0, 0, 'f', 0],
  [1, 0, 'c', 1.5],
]
const TO_RIVER = [...PRE, [1, 1, 'x', 0], [2, 1, 'b', 1.8], [1, 1, 'c', 1.8], [1, 2, 'x', 0], [2, 2, 'x', 0], [1, 3, 'x', 0], [2, 3, 'b', 6.8]]

/** A river table: hero BB facing the ¾-pot river bet. */
const riverTable = (board, his) => ({ max: 3, seats: SEATS, h: 1, b: 2, acts: TO_RIVER, board, street: 3, shown: [[2, his]] })

/** A river puzzle with its grade fields. */
const river = (id, cards, board, g, sd) => ({
  id,
  game: 'tournament',
  date: '2026-11-16',
  group: 'river',
  lesson: `postflop:${g.better}`,
  answer: g.better,
  t: riverTable(board, sd.his),
  // equity / need / priced are what the grade lists word (flopGrades.js); the
  // grade's equity is the range one.
  g: { street: 'river', board, pot_bb: 9.1, bet_pct: 75, spr: 2.5, cards, equity: sd.eq_range, need: sd.need, priced: 'exact', ...g },
  sd: { line: 'r,b33,x,b75', draw: null, implied_bb: null, ...sd },
})

/**
 * `stg` examples (step A of the same brief). finalTable has the shape
 * PokerEdge's core/puzzle_stage.py writes today (rank as [rank, seats], the
 * ICM note from analysis/icm_notes.py); bubble uses every key the contract
 * allows, including the ones that builder does not set yet (paid, bubble).
 */
export const STAGES = {
  bubble: { lvl: 14, min: 112, bb: 18, avg: 31, rank: [6, 8], field: 312, paid: 45, phase: 'bubble' },
  finalTable: {
    lvl: 9,
    min: 48,
    bb: 7.4,
    avg: 12.2,
    rank: [4, 5],
    field: 9,
    itm: true,
    phase: 'final_table',
    icm: { left: 5, paid: 5, factor: 1.62, ev_icm_bb: -0.4, flips: true, bounty: false },
  },
}

export const FIXTURES = {
  // He had a set; the fold was graded a mistake against the range.
  riverFoldBeaten: river(
    'sd-river-beaten',
    'Kd Qc',
    'Kh 9c 4d 2s 7h',
    { action: 'fold', better: 'continue', verdict: 'mistake', cost_bb: 2.1, ev_bb: 2.1 },
    { his: '9s 9d', need: 30, eq_hand: 0, eq_range: 41.2, result: 'lose' },
  ),
  // A missed draw bluffed; the fold was right against the range but would have won.
  riverFoldWouldWin: river(
    'sd-river-would-win',
    'Jh Th',
    'Kh 9c 4d 2s 7c',
    { action: 'fold', better: 'fold', verdict: 'correct', cost_bb: 0, ev_bb: -1.4 },
    { his: '6c 5c', need: 30, eq_hand: 100, eq_range: 12, result: 'win' },
  ),
  // Broadway on the board: both play it.
  riverSplit: river(
    'sd-river-split',
    '4d 3d',
    'Ah Kd Qs Jc Tc',
    { action: 'fold', better: 'continue', verdict: 'mistake', cost_bb: 3.6, ev_bb: 3.6 },
    { his: '9s 8s', need: 30, eq_hand: 50, eq_range: 50, result: 'split' },
  ),
  // The nut flush draw against a set: two of the hearts pair the board and fill him.
  flopDirtyDraw: {
    id: 'sd-flop-dirty',
    game: 'tournament',
    date: '2026-11-16',
    group: 'flop',
    lesson: 'postflop:continue',
    answer: 'continue',
    t: { max: 3, seats: SEATS, h: 1, b: 2, acts: [...PRE, [1, 1, 'x', 0], [2, 1, 'b', 4.1]], board: 'Th 7h 2c 5s 9d', street: 1, shown: [[2, 'Tc Td']] },
    g: { street: 'flop', board: 'Th 7h 2c', pot_bb: 5.5, bet_pct: 75, spr: 6.5, cards: 'Ah Kh', action: 'fold', better: 'continue', verdict: 'mistake', cost_bb: 1.2, ev_bb: 1.2, ev_range: [0.4, 1.2], equity: 44.5, need: 30.1, priced: 'pot_odds' },
    sd: {
      his: 'Tc Td',
      need: 30.1,
      eq_hand: 26.2,
      eq_range: 44.5,
      result: 'lose',
      line: 'r,b75',
      draw: { kinds: ['nut_flush_draw'], outs: 9, clean: 7, rule: 28 },
      implied_bb: 1.4,
    },
  },
  // A♦ alone on a three-diamond turn: one card from the nuts, and the nut-flush blocker.
  turnOneCardNut: {
    id: 'sd-turn-one-card',
    game: 'tournament',
    date: '2026-11-16',
    group: 'turn',
    lesson: 'postflop:fold',
    answer: 'fold',
    t: {
      max: 3,
      seats: SEATS,
      h: 1,
      b: 2,
      acts: [...PRE, [1, 1, 'x', 0], [2, 1, 'b', 1.8], [1, 1, 'c', 1.8], [1, 2, 'x', 0], [2, 2, 'b', 9.1]],
      board: 'Kd 8d 3d 6s 2c',
      street: 2,
      shown: [[2, 'Ks Jh']],
    },
    g: { street: 'turn', board: 'Kd 8d 3d 6s', pot_bb: 9.1, bet_pct: 100, spr: 3.3, cards: 'Ad Qc', action: 'fold', better: 'fold', verdict: 'correct', cost_bb: 0, ev_bb: -0.8, ev_range: [-1.4, -0.8], equity: 27.9, need: 33.3, priced: 'pot_odds' },
    sd: {
      his: 'Ks Jh',
      need: 33.3,
      eq_hand: 20.5,
      eq_range: 27.9,
      result: 'lose',
      line: 'r,b33,b100',
      draw: { kinds: ['one_card_nut_flush_draw'], outs: 9, clean: 9, rule: 18 },
      implied_bb: 9.7,
      blk: ['nut_flush'],
    },
  },
  // A bluff-catch with the A♥ on a three-heart river: right by the range, lost to the pair.
  riverBlockerCall: river(
    'sd-river-blocker',
    'Ah Tc',
    'Kh 8h 3h 6s 2c',
    { action: 'call', better: 'continue', verdict: 'correct', cost_bb: 0, ev_bb: 0.9 },
    { his: '9s 9c', need: 30, eq_hand: 0, eq_range: 38.4, result: 'lose', blk: ['nut_flush'] },
  ),
  // The grader had no range number, and the old card puzzle (no table).
  riverNoRange: {
    id: 'sd-river-no-range',
    game: 'tournament',
    date: '2026-11-16',
    group: 'river',
    lesson: 'postflop:fold',
    answer: 'fold',
    g: { street: 'river', board: 'Qs Jd 5c 5h 2s', pot_bb: 12, bet_pct: 50, spr: 1.8, cards: 'Ac Qd', action: 'fold', better: 'fold', verdict: 'close', cost_bb: 0, ev_bb: 0.1, equity: 25.4, need: 25, priced: 'exact' },
    sd: { his: '5s 4s', need: 25, eq_hand: 0, eq_range: null, result: 'lose', line: 'c,x,b66,b50', draw: null, implied_bb: null },
  },
}

/*
  The Showdown block on a puzzle answer (night 2026-11-18, owner-approved
  11-17). When the bettor's cards were shown, PokerEdge adds `p.sd` to the
  puzzle (contract: docs/night/2026-11-18-showdown-facts.md, kept in sync with
  PokerEdge's brief of the same name):

    his         the bettor's cards, "9s 9d"
    need        equity % a call needs (pot odds)
    eq_hand     hero's exact equity % against `his` at the decision
    eq_range    hero's equity % against the range the grade used, or null
    result      'win' | 'lose' | 'split': hero vs `his` on the full board
    line        his actions per street up to the decision, "r,b33,x,b75"
    draw        null or {kinds, outs, clean, rule} (flop / turn only)
    implied_bb  extra bb to win later when hitting, for the call to break even
    blk         blockers hero holds: nut_flush | flush | straight (or absent)

  WHY this exists: the screen showed his cards and the runout, then "that was
  the mistake" when the fold was beaten. That reads as a contradiction unless
  it says the grade is judged against everything players bet there, not this
  hand, and shows the numbers. So the block always runs in this order: this
  hand, the math, what decides the grade. Exact numbers only, never "roughly":
  every figure here is one PokerEdge enumerated, the phone only words it.
*/

import { frames, toCall } from './table.js'

const RESULT = { win: 'won', lose: 'lost', split: 'split' }
const STREETS = ['Pre', 'Flop', 'Turn', 'River']

/** Draw kinds in plain words, as a chip says them. */
export const DRAW_TEXT = {
  nut_flush_draw: 'Nut flush draw',
  flush_draw: 'Flush draw',
  one_card_nut_flush_draw: 'One-card nut flush draw',
  one_card_flush_draw: 'One-card flush draw',
  oesd: 'Open-ended straight draw',
  gutshot: 'Gutshot',
  double_gutshot: 'Double gutshot',
  overcards: 'Overcards',
  backdoor_flush: 'Backdoor flush draw',
  backdoor_straight: 'Backdoor straight draw',
}

const BLOCKER_TEXT = {
  nut_flush: 'You block the nut flush',
  flush: 'You block a flush',
  straight: 'You block the straight',
}

/** "25", "9.5": a percentage as PokerEdge sent it, at most one decimal. */
export const pct = (v) => `${Math.round(v * 10) / 10}%`

/** Unsigned bb, one decimal: "3.5 bb". */
const bbs = (v) => `${(Math.round(Math.abs(v) * 10) / 10).toFixed(1)} bb`

/** Bet sizes as players say them: 33 → "⅓", 75 → "¾", 100 → "pot". Others stay a percent. */
const FRACTIONS = [
  [25, '¼'],
  [33, '⅓'],
  [50, '½'],
  [67, '⅔'],
  [75, '¾'],
  [100, 'pot'],
]
function sizeText(n) {
  const near = FRACTIONS.find(([v]) => Math.abs(v - n) <= 2)
  if (near) return near[1]
  if (n > 100) return `${Math.round(n / 10) / 10}× pot`
  return `${n}%`
}

/** One line token in words: "x" → "check", "b33" → "bet ⅓", "-" → null (did not act). */
export function actionText(token) {
  const t = String(token || '').trim()
  if (!t || t === '-') return null
  if (t === 'x') return 'check'
  if (t === 'c') return 'call'
  if (t === 'r') return 'raise'
  const m = /^([br])(\d+(?:\.\d+)?)$/.exec(t)
  if (m) return `${m[1] === 'b' ? 'bet' : 'raise'} ${sizeText(Number(m[2]))}`
  return t
}

/** His line as street chips: [{street: 'Pre', text: 'raise'}, …], streets he did not act on left out. */
export function lineChips(line) {
  return String(line || '')
    .split(',')
    .map((tok, k) => ({ street: STREETS[k] || `Street ${k + 1}`, text: actionText(tok) }))
    .filter((c) => c.text)
}

/** The draw kinds joined in words: "nut flush draw + gutshot". */
export const drawName = (kinds) => kinds.map((k) => (DRAW_TEXT[k] || k).toLowerCase()).join(' + ')

/** What hero did: true when he put the chips in (call, continue, shove, defend, raise). */
const acted = (g) => g.action !== 'fold'

/**
 * Which way the grade points: 'call' (playing on was better), 'fold', or
 * null when it is close. A mistake means the other play was better.
 */
function gradeSide(g) {
  if (g.verdict === 'close') return null
  const right = g.verdict !== 'mistake'
  return acted(g) === right ? 'call' : 'fold'
}

/**
 * The exact bb a fold saved or gave up against this hand, when the puzzle
 * gives it: only when nothing is left to bet after the call (the river, or a
 * call that puts hero all-in) and he was the only player left against hero,
 * so the result alone settles it. Read off the puzzle's table at the
 * decision: C = the call, P = the pot hero could win with that call (his bet
 * counted only up to what hero can match; an uncalled part goes back).
 * Calling wins P, loses C, or on a split gets back half of P + C.
 * null when the puzzle has no table, more betting could follow, someone
 * else was still in, or the board never ran out.
 */
export function foldDelta(p) {
  const sd = p.sd
  if (!p.t || acted(p.g) || !RESULT[sd?.result]) return null
  let all
  try {
    all = frames(p.t)
  } catch {
    return null
  }
  const last = all[all.length - 1]
  const me = last?.seats?.[p.t.h]
  if (!me) return null
  // Heads-up against the bettor: anyone else still in could beat both hands.
  if (last.seats.filter((s, i) => i !== p.t.h && !s.folded).length !== 1) return null
  const C = toCall(last, p.t.h)
  const allIn = C > 0 && C >= me.stack
  const river = (p.group || p.g.street) === 'river'
  if (!(C > 0) || !(river || allIn)) return null
  const cap = me.bet + C
  const P = Math.round((last.pot + last.seats.reduce((n, s) => n + Math.min(s.bet, cap), 0)) * 10) / 10
  // Calling's result minus folding's (0): what the fold "saved" when negative.
  const callNet = sd.result === 'win' ? P : sd.result === 'lose' ? -C : (P + C) / 2 - C
  return Math.round(callNet * 10) / 10
}

/**
 * Everything the Showdown block shows, worded. null when the puzzle has no
 * `sd` (the bettor never showed), so the answer renders exactly as before.
 *
 * @returns {null | {
 *   his: string, result: 'win'|'lose'|'split'|null, resultText: string|null, chip: string|null,
 *   disagree: boolean, hand: string, math: string[],
 *   bars: {need: number, hand: number, range: number|null},
 *   draw: null | {chips: string[], outs: number, clean: number, dirty: number, rule: string, text: string},
 *   implied: string|null, blockers: string[], line: {street: string, text: string}[],
 *   grade: string, verdict: string, lines: string[]
 * }}
 */
export function showdown(p) {
  const sd = p?.sd
  if (!sd || !sd.his || !Number.isFinite(sd.need) || !Number.isFinite(sd.eq_hand)) return null
  // PokerEdge sends result null when the board never ran out: the numbers
  // still stand, there is just no "this hand" outcome to show.
  const outcome = RESULT[sd.result] ? sd.result : null
  const g = p.g
  const cards = String(sd.his).split(/\s+/).filter(Boolean)
  const shown = cards.map((c) => `${c.slice(0, -1).replace('T', '10')}${{ s: '♠', h: '♥', d: '♦', c: '♣' }[c.slice(-1).toLowerCase()] || c.slice(-1)}`).join('')
  const side = gradeSide(g)
  // The grade and this hand disagree when the grade says call and calling
  // lost here, or it says fold and calling won. A split never disagrees.
  const disagree = (side === 'call' && outcome === 'lose') || (side === 'fold' && outcome === 'win')
  // 1. This hand. Whatever hero did, it is said as the call: the grade is
  // about calling, and "your call lost" / "calling would have won" is the fact.
  let handRest = !outcome
    ? ''
    : acted(g)
    ? `Your call ${{ win: 'won', lose: 'lost', split: 'split the pot' }[outcome]} here.`
    : `Calling ${{ win: 'would have won', lose: 'would have lost', split: 'would have split the pot' }[outcome]} here.`
  if (outcome && !acted(g)) {
    const d = foldDelta(p)
    if (d !== null && d !== 0) handRest += d < 0 ? ` Folding saved you ${bbs(d)}.` : ` Folding gave up ${bbs(d)}.`
  }
  // handRest is the sentence after "He showed …", for the block that draws the cards instead.
  const hand = `He showed ${shown}.${handRest ? ` ${handRest}` : ''}`

  // 2. The math. Short when the result and the grade agree.
  const hasRange = Number.isFinite(sd.eq_range)
  const math = []
  if (disagree) {
    math.push(`You needed ${pct(sd.need)}. Against his hand you had ${pct(sd.eq_hand)}.`)
    if (hasRange) math.push(`Against everything players bet here you had ${pct(sd.eq_range)}.`)
  } else {
    math.push(`Needed ${pct(sd.need)} · vs his hand ${pct(sd.eq_hand)}${hasRange ? ` · vs the range ${pct(sd.eq_range)}` : ''}.`)
  }

  let draw = null
  if (sd.draw && Array.isArray(sd.draw.kinds) && sd.draw.kinds.length) {
    const d = sd.draw
    const street = p.group === 'turn' || g.street === 'turn' ? 'turn' : 'flop'
    // Rule of 4 with two cards to come (flop), rule of 2 with one (turn).
    const n = street === 'turn' ? 2 : 4
    const rule = `rule of ${n}: ${pct(d.rule)} · exact ${pct(sd.eq_hand)}`
    const name = drawName(d.kinds)
    const text = `${name[0].toUpperCase()}${name.slice(1)}: ${d.outs} outs, ${d.clean} clean against his hand: rule of ${n} says ${pct(d.rule)}, exact ${pct(sd.eq_hand)}.`
    draw = { chips: d.kinds.map((k) => DRAW_TEXT[k] || k), outs: d.outs, clean: d.clean, dirty: Math.max(0, d.outs - d.clean), rule, text }
    math.push(text)
  }
  const implied = Number.isFinite(sd.implied_bb) && sd.implied_bb > 0 ? `To make the call pay you'd need to win +${bbs(sd.implied_bb)} more when you hit.` : null
  if (implied) math.push(implied)

  const blockers = (Array.isArray(sd.blk) ? sd.blk : []).map((b) => BLOCKER_TEXT[b]).filter(Boolean)

  // 3. What decides the grade.
  const line = lineChips(sd.line)
  const lineWords = line.map((c) => c.text).join(', ')
  const grade = `The grade uses the range, because you can't see his cards when you act. It doesn't see his line${lineWords ? ` (${lineWords})` : ''} or his bet sizes.`
  const verdict =
    side === null
      ? 'Over everything players bet here, calling and folding come out about the same.'
      : `Over everything players bet here, ${side === 'call' ? 'calling' : 'folding'} was the better play.`

  const lead = disagree ? 'This time the result and the grade disagree:' : null
  return {
    his: sd.his,
    result: outcome,
    resultText: outcome ? RESULT[outcome] : null,
    // The result chip beside his cards: what calling did, or would have done.
    chip: !outcome ? null : acted(g) ? { win: 'Your call won', lose: 'Your call lost', split: 'Split pot' }[outcome] : { win: 'Calling would win', lose: 'Calling would lose', split: 'Calling would split' }[outcome],
    disagree,
    hand,
    handRest,
    math,
    bars: { need: sd.need, hand: sd.eq_hand, range: hasRange ? sd.eq_range : null },
    draw,
    implied,
    blockers,
    line,
    grade,
    verdict,
    // The block as plain sentences, in order: for tests and screen readers.
    lines: [lead, hand, ...math, ...blockers.map((b) => `${b}.`), grade, verdict].filter(Boolean),
  }
}

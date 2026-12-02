import { describe, expect, it } from 'vitest'
import { explain } from './puzzles.js'
import { actionText, foldDelta, lineChips, showdown } from './showdown.js'
import { FIXTURES as F } from './showdown.fixtures.js'

const text = (p) => showdown(p).lines.join(' ')

describe('showdown block wording', () => {
  it('river fold beaten: says the fold saved the call, and that the result and grade disagree', () => {
    const s = showdown(F.riverFoldBeaten)
    expect(s.result).toBe('lose')
    expect(s.disagree).toBe(true)
    expect(s.lines[0]).toBe('This time the result and the grade disagree:')
    expect(s.hand).toBe('He showed 9♠9♦. Calling would have lost here. Folding saved you 6.8 bb.')
    expect(s.math).toEqual(['You needed 30%. Against his hand you had 0%.', 'Against everything players bet here you had 41.2%.'])
    expect(s.verdict).toBe('Over everything players bet here, calling was the better play.')
    expect(s.grade).toBe("The grade uses the range, because you can't see his cards when you act. It doesn't see his line (raise, bet ⅓, check, bet ¾) or his bet sizes.")
  })

  it('river fold that would have won: the fold gave up the whole pot, grade still says fold', () => {
    const s = showdown(F.riverFoldWouldWin)
    expect(s.disagree).toBe(true)
    expect(s.hand).toBe('He showed 6♣5♣. Calling would have won here. Folding gave up 15.9 bb.')
    expect(s.verdict).toBe('Over everything players bet here, folding was the better play.')
  })

  it('split: never a disagreement, and the fold gave up half the pot minus the call', () => {
    const s = showdown(F.riverSplit)
    expect(s.resultText).toBe('split')
    expect(s.disagree).toBe(false)
    // (15.9 + 6.8) / 2 − 6.8 = 4.55
    expect(foldDelta(F.riverSplit)).toBe(4.6)
    expect(s.hand).toBe('He showed 9♠8♠. Calling would have split the pot here. Folding gave up 4.6 bb.')
    // Agreeing: the math stays on one short line.
    expect(s.math).toEqual(['Needed 30% · vs his hand 50% · vs the range 50%.'])
  })

  it('flop draw with dirty outs: names it, counts clean against outs, rule of 4, implied bb', () => {
    const s = showdown(F.flopDirtyDraw)
    expect(s.draw).toMatchObject({ chips: ['Nut flush draw'], outs: 9, clean: 7, dirty: 2, rule: 'rule of 4: 28% · exact 26.2%' })
    expect(s.math).toContain('Nut flush draw: 9 outs, 7 clean against his hand: rule of 4 says 28%, exact 26.2%.')
    expect(s.implied).toBe("To make the call pay you'd need to win +1.4 bb more when you hit.")
    // More betting can follow on the flop, so no bb figure for the fold.
    expect(foldDelta(F.flopDirtyDraw)).toBeNull()
    expect(s.hand).toBe('He showed 10♣10♦. Calling would have lost here.')
    expect(s.disagree).toBe(true)
  })

  it('one-card nut flush draw on the turn: rule of 2, and the nut-flush blocker', () => {
    const s = showdown(F.turnOneCardNut)
    expect(s.draw.chips).toEqual(['One-card nut flush draw'])
    expect(s.draw.rule).toBe('rule of 2: 18% · exact 20.5%')
    expect(s.blockers).toEqual(['You block the nut flush'])
    expect(s.disagree).toBe(false)
    expect(s.line).toEqual([
      { street: 'Pre', text: 'raise' },
      { street: 'Flop', text: 'bet ⅓' },
      { street: 'Turn', text: 'bet pot' },
    ])
  })

  it('nut-flush blocker on the river: a right call that lost here', () => {
    const s = showdown(F.riverBlockerCall)
    expect(s.hand).toBe('He showed 9♠9♣. Your call lost here.')
    expect(s.disagree).toBe(true)
    expect(s.blockers).toEqual(['You block the nut flush'])
    expect(s.draw).toBeNull()
    expect(text(F.riverBlockerCall)).toContain('You block the nut flush.')
  })

  it('eq_range null: the range part is left out, and a close grade says so', () => {
    const s = showdown(F.riverNoRange)
    expect(s.bars.range).toBeNull()
    expect(s.math).toEqual(['Needed 25% · vs his hand 0%.'])
    expect(text(F.riverNoRange)).not.toMatch(/range \d|everything players bet here you had/)
    // No table on the puzzle: won/lost only, no bb figure.
    expect(s.hand).toBe('He showed 5♠4♠. Calling would have lost here.')
    expect(s.verdict).toBe('Over everything players bet here, calling and folding come out about the same.')
    expect(s.disagree).toBe(false)
  })

  it('no sd: no block, and explain() is as before', () => {
    const { sd: _sd, ...plain } = F.riverFoldBeaten
    expect(showdown(plain)).toBeNull()
    expect(explain(plain, 'fold').showdown).toBeNull()
    expect(explain(F.riverFoldBeaten, 'fold').showdown.result).toBe('lose')
  })

  it('result null (the board never ran out): the numbers stay, no outcome and no disagreement', () => {
    const p = { ...F.riverFoldBeaten, sd: { ...F.riverFoldBeaten.sd, result: null } }
    const s = showdown(p)
    expect(s.hand).toBe('He showed 9♠9♦.')
    expect(s.chip).toBeNull()
    expect(s.disagree).toBe(false)
    expect(foldDelta(p)).toBeNull()
  })

  it('a preflop all-in call counts only the part of his shove hero could match', () => {
    // Hero (BB, 10bb) faces a 30bb shove from the button: 9bb more to call,
    // 1bb already in, the SB's 0.5 dead. Folding ends at −1; calling and
    // winning at +10.5 (the SB's 0.5 and 10 of the shove; 20 go back).
    const p = {
      group: 'short_stack',
      g: { spot: 'call', action: 'fold', verdict: 'mistake' },
      t: { max: 3, seats: [['SB', 20], ['BB', 10], ['BTN', 30]], h: 1, b: 2, acts: [[0, 0, 's', 0.5], [1, 0, 'B', 1], [2, 0, 'A', 30], [0, 0, 'f', 0]], board: '', street: 0 },
      sd: { his: 'Ah 2c', need: 43.6, eq_hand: 52.1, eq_range: 55, result: 'win', line: 'r' },
    }
    expect(foldDelta(p)).toBe(11.5)
    expect(showdown(p).hand).toBe('He showed A♥2♣. Calling would have won here. Folding gave up 11.5 bb.')
  })

  it('no bb figure when someone else was still in the hand', () => {
    // The SB calls preflop and checks the river behind the bet still to act on.
    const acts = [
      [0, 0, 's', 0.5], [1, 0, 'B', 1], [2, 0, 'r', 2.5], [0, 0, 'c', 2], [1, 0, 'c', 1.5],
      [0, 3, 'x', 0], [1, 3, 'x', 0], [2, 3, 'b', 6.8], [0, 3, 'c', 6.8],
    ]
    const three = { ...F.riverFoldBeaten.t, acts }
    expect(foldDelta({ ...F.riverFoldBeaten, t: three })).toBeNull()
    expect(foldDelta(F.riverFoldBeaten)).toBe(-6.8) // the same spot heads-up
  })

  it('never says "roughly"', () => {
    for (const p of Object.values(F)) expect(text(p).toLowerCase()).not.toContain('roughly')
  })
})

describe('his line in words', () => {
  it('turns tokens into bet sizes players say', () => {
    expect(actionText('b33')).toBe('bet ⅓')
    expect(actionText('b66')).toBe('bet ⅔')
    expect(actionText('b60')).toBe('bet 60%')
    expect(actionText('b150')).toBe('bet 1.5× pot')
    expect(actionText('x')).toBe('check')
    expect(actionText('-')).toBeNull()
  })

  it('drops the streets he did not act on', () => {
    expect(lineChips('r,-,x,b75')).toEqual([
      { street: 'Pre', text: 'raise' },
      { street: 'Turn', text: 'check' },
      { street: 'River', text: 'bet ¾' },
    ])
  })
})

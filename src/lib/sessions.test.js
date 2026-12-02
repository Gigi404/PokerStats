/*
  The rules that turn a session into money.

  Her live results exist nowhere but her phone, so every rule in sessions.js is
  pinned here: a change in behaviour should fail a test before it reaches her
  numbers. stats.test.js covers what is built on top (cashStats, monthHeadline…).
*/
import { describe, expect, it } from 'vitest'
import { cashedIn, compareSessions, newSession, ordinal, profit, startSession, totalOut, validate } from './sessions.js'

const cash = (o) => newSession({ format: 'cash', ...o })
const mtt = (o) => newSession({ format: 'tournament', ...o })

describe('validate', () => {
  it('needs a date', () => {
    expect(validate(cash({ date: '', buyIns: [30000], cashOut: 0 }))).toMatch(/date/)
  })

  it('needs a buy-in above 0', () => {
    expect(validate(cash({ buyIns: [], cashOut: 0 }))).toMatch(/buy-in/)
    expect(validate(cash({ buyIns: [0, 0], cashOut: 0 }))).toMatch(/buy-in/)
    // A lone blank field is "no buy-in yet", not "not a number".
    expect(validate(cash({ buyIns: [null], cashOut: 0 }))).toBe('Enter the buy-in.')
  })

  it('refuses a blank or negative rebuy next to a real buy-in', () => {
    expect(validate(cash({ buyIns: [30000, null], cashOut: 0 }))).toMatch(/not a number/)
    expect(validate(cash({ buyIns: [30000, -100], cashOut: 0 }))).toMatch(/not a number/)
  })

  it('a finished cash session needs a cash-out; an active one does not', () => {
    expect(validate(cash({ buyIns: [30000], cashOut: null }))).toMatch(/cash-out/)
    expect(validate(cash({ buyIns: [30000], cashOut: 0 }))).toBeNull()
    expect(validate(cash({ status: 'active', buyIns: [30000], cashOut: null }))).toBeNull()
  })

  it('a finished tournament needs no cash-out (no prize = out of the money)', () => {
    expect(validate(mtt({ buyIns: [6000], cashOut: null }))).toBeNull()
  })

  it('refuses a place worse than the field, allows last place', () => {
    expect(validate(mtt({ buyIns: [6000], place: 121, entrants: 120 }))).toMatch(/entrants/)
    expect(validate(mtt({ buyIns: [6000], place: 120, entrants: 120 }))).toBeNull()
  })
})

describe('totalOut and profit', () => {
  it('a tournament with no prize or bounties took out 0 and lost the buy-in', () => {
    const s = mtt({ buyIns: [6000], prize: null, bounties: null })
    expect(totalOut(s)).toBe(0)
    expect(profit(s)).toBe(-6000)
  })

  it('a tournament sums prize and bounties', () => {
    const s = mtt({ buyIns: [6000, 6000], prize: 40000, bounties: 2500 })
    expect(totalOut(s)).toBe(42500)
    expect(profit(s)).toBe(42500 - 12000)
  })

  it('a cash session with no cash-out has no result', () => {
    const s = cash({ buyIns: [30000], cashOut: null })
    expect(totalOut(s)).toBeNull()
    expect(profit(s)).toBeNull()
  })

  it('a cash session ignores tournament fields left over from a format switch', () => {
    expect(totalOut(cash({ buyIns: [30000], cashOut: 50000, prize: 99900 }))).toBe(50000)
  })

  it('an active session has no profit even with a cash-out typed in', () => {
    expect(profit(cash({ status: 'active', buyIns: [30000], cashOut: 90000 }))).toBeNull()
    expect(profit(mtt({ status: 'active', buyIns: [6000], prize: 40000 }))).toBeNull()
  })
})

describe('cashedIn', () => {
  it('counts a tournament that paid anything, bounties alone included', () => {
    expect(cashedIn(mtt({ buyIns: [6000], prize: 20000 }))).toBe(true)
    expect(cashedIn(mtt({ buyIns: [6000], bounties: 1000 }))).toBe(true)
    expect(cashedIn(mtt({ buyIns: [6000], prize: 0, bounties: 0 }))).toBe(false)
    expect(cashedIn(mtt({ buyIns: [6000] }))).toBe(false)
  })

  it('is never true for a cash session, whatever it left with', () => {
    expect(cashedIn(cash({ buyIns: [30000], cashOut: 90000 }))).toBe(false)
    expect(cashedIn(cash({ buyIns: [30000], cashOut: 90000, prize: 5000, bounties: 500 }))).toBe(false)
  })
})

describe('compareSessions', () => {
  const sorted = (list) => [...list].sort(compareSessions).map((s) => s.id)

  it('orders by date first, then start time', () => {
    expect(sorted([
      cash({ id: 'late', date: '2026-11-02', start: '09:00' }),
      cash({ id: 'evening', date: '2026-11-01', start: '21:00' }),
      cash({ id: 'afternoon', date: '2026-11-01', start: '14:00' }),
    ])).toEqual(['afternoon', 'evening', 'late'])
  })

  it('puts a session with no start first that day, not before earlier days', () => {
    expect(sorted([
      cash({ id: 'timed', date: '2026-11-01', start: '10:00' }),
      cash({ id: 'untimed', date: '2026-11-01', start: '' }),
      cash({ id: 'yesterday', date: '2026-10-31', start: '23:00' }),
    ])).toEqual(['yesterday', 'untimed', 'timed'])
  })

  it('breaks a full tie by createdAt', () => {
    expect(sorted([
      cash({ id: 'second', date: '2026-11-01', start: '20:00', createdAt: '2026-11-01T20:05:00.000Z' }),
      cash({ id: 'first', date: '2026-11-01', start: '20:00', createdAt: '2026-11-01T20:01:00.000Z' }),
    ])).toEqual(['first', 'second'])
  })
})

describe('startSession', () => {
  const previous = [
    cash({ date: '2026-11-01', start: '20:00', venue: 'Playground', game: '1/2 NL' }),
    cash({ date: '2026-11-08', start: '19:00', venue: 'Casino de Montréal', game: '1/2 PLO' }),
    // Newer, but the wrong format or setting: must not leak into a live cash start.
    mtt({ date: '2026-11-12', venue: 'Playground', game: 'Daily $60' }),
    cash({ date: '2026-11-13', setting: 'online', venue: 'PokerStars', game: '0.05/0.10' }),
  ]

  it('carries venue and game from the latest session of the same format and setting', () => {
    const s = startSession('cash', 'live', previous)
    expect(s.venue).toBe('Casino de Montréal')
    expect(s.game).toBe('1/2 PLO')
  })

  it('picks the latest by date, not by list order', () => {
    const s = startSession('cash', 'live', [...previous].reverse())
    expect(s.venue).toBe('Casino de Montréal')
  })

  it('a tournament start takes the last tournament', () => {
    const s = startSession('tournament', 'live', previous)
    expect(s.game).toBe('Daily $60')
  })

  it('is active, starts now, and leaves venue/game blank with no history', () => {
    const s = startSession('cash', 'live', [])
    expect(s).toMatchObject({ format: 'cash', setting: 'live', status: 'active', venue: '', game: '' })
    expect(s.start).toMatch(/^\d{2}:\d{2}$/)
  })

  it('does not reorder the list it was given', () => {
    const list = [...previous]
    startSession('cash', 'live', list)
    expect(list).toEqual(previous)
  })
})

describe('ordinal', () => {
  it('words places the way they are said', () => {
    const cases = { 1: '1st', 2: '2nd', 3: '3rd', 4: '4th', 11: '11th', 12: '12th', 13: '13th', 21: '21st', 22: '22nd', 111: '111th', 112: '112th' }
    for (const [n, word] of Object.entries(cases)) expect(ordinal(Number(n))).toBe(word)
  })
})

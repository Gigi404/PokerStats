import { describe, expect, it } from 'vitest'
import { centsToInput, formatSigned, toCents } from './money.js'
import { durationMinutes } from './time.js'
import { newSession, profit, validate } from './sessions.js'
import { breakdown, cashStats, cumulative, filterSessions, groupByDay, monthHeadline, netProfit, tournamentStats } from './stats.js'
import { parseBackup, toBackupJSON, toCSV } from './backup.js'

const cash = (o) => newSession({ format: 'cash', ...o })
const mtt = (o) => newSession({ format: 'tournament', ...o })

describe('money', () => {
  it('parses what gets typed at a table', () => {
    expect(toCents('300')).toBe(30000)
    expect(toCents('$1,200')).toBe(120000)
    expect(toCents('12,50')).toBe(1250) // French decimal comma
    expect(toCents('0.1')).toBe(10)
    expect(toCents('')).toBeNull()
    expect(toCents('abc')).toBeNull()
    expect(centsToInput(1250)).toBe('12.5')
  })

  it('always writes the sign', () => {
    expect(formatSigned(4550)).toBe('+$45.50')
    expect(formatSigned(-30000)).toBe('−$300')
    expect(formatSigned(123456700)).toBe('+$1,234,567')
  })
})

describe('groupByDay', () => {
  it('puts same-day sessions together with the day total, in the order given', () => {
    const days = groupByDay([
      cash({ date: '2026-11-12', buyIns: [10000], cashOut: 15000 }),
      mtt({ date: '2026-11-12', buyIns: [6000], prize: 0 }),
      cash({ date: '2026-11-10', buyIns: [10000], cashOut: 8000 }),
      cash({ date: '2026-11-10', status: 'active', buyIns: [10000] }), // still in play: left out
    ])
    expect(days.map((d) => d.date)).toEqual(['2026-11-12', '2026-11-10'])
    expect(days[0].sessions).toHaveLength(2)
    expect(days[0].net).toBe(-1000)
    expect(days[1].sessions).toHaveLength(1)
    expect(days[1].net).toBe(-2000)
  })

  it('groups online tournaments by the calendar day they started, as the Online history does', () => {
    const t = (id, start, net, extra = {}) => ({ id, start, net, ...extra })
    const days = groupByDay(
      [t('a', '2026-11-16T23:40:00', 12.5), t('b', '2026-11-16T20:05:00', -5.5), t('c', '2026-11-15T21:00:00', -11, { maybe_running: true })],
      { day: (x) => x.start.slice(0, 10), net: (x) => (x.maybe_running ? 0 : x.net), all: true },
    )
    expect(days.map((d) => [d.date, d.sessions.map((x) => x.id), d.net])).toEqual([
      ['2026-11-16', ['a', 'b'], 7],
      ['2026-11-15', ['c'], 0],
    ])
  })
})

describe('monthHeadline', () => {
  // The Sessions header: one month, live only, finished only (owner, 2026-11-13).
  it('leaves out online sessions', () => {
    const h = monthHeadline([
      cash({ date: '2026-11-03', buyIns: [10000], cashOut: 15000 }),
      cash({ date: '2026-11-04', setting: 'online', buyIns: [2000], cashOut: 9000 }),
      mtt({ date: '2026-11-05', setting: 'online', buyIns: [1100], prize: 5000 }),
    ], '2026-11')
    expect(h.cash.count).toBe(1)
    expect(h.cash.net).toBe(5000)
    expect(h.mtt.count).toBe(0)
  })

  it('leaves out last month and the same month a year ago', () => {
    const h = monthHeadline([
      cash({ date: '2026-11-01', buyIns: [10000], cashOut: 12000 }),
      cash({ date: '2026-10-31', buyIns: [10000], cashOut: 30000 }),
      cash({ date: '2025-11-14', buyIns: [10000], cashOut: 30000 }),
      mtt({ date: '2025-11-20', buyIns: [6000], prize: 50000 }),
    ], '2026-11')
    expect(h.cash.count).toBe(1)
    expect(h.cash.net).toBe(2000)
    expect(h.mtt.count).toBe(0)
  })

  it('leaves out a session still in play', () => {
    const h = monthHeadline([
      mtt({ date: '2026-11-10', buyIns: [6000], prize: 0, start: '19:00', end: '21:00' }),
      mtt({ date: '2026-11-12', status: 'active', buyIns: [6000], start: '19:00' }),
      cash({ date: '2026-11-12', status: 'active', buyIns: [10000], start: '20:00' }),
    ], '2026-11')
    expect(h.mtt.count).toBe(1)
    expect(h.mtt.net).toBe(-6000)
    expect(h.cash.count).toBe(0)
    expect(h.mttMinutes).toBe(120)
  })

  it('sums MTT minutes across midnight, counting a missing time as 0', () => {
    const h = monthHeadline([
      mtt({ date: '2026-11-07', buyIns: [6000], prize: 0, start: '18:00', end: '20:30' }), // 150
      mtt({ date: '2026-11-08', buyIns: [6000], prize: 20000, start: '21:00', end: '02:30' }), // 330, crosses midnight
      mtt({ date: '2026-11-09', buyIns: [6000], prize: 0, start: '19:00', end: '' }), // no end: 0
      cash({ date: '2026-11-09', buyIns: [10000], cashOut: 10000, start: '12:00', end: '16:00' }), // cash: not MTT hours
    ], '2026-11')
    expect(h.mtt.count).toBe(3) // the untimed one still counts as an entry
    expect(h.mttMinutes).toBe(480)
    expect(h.cash.minutes).toBe(240)
  })

  it('skips a dateless record instead of crashing the Sessions header', () => {
    // A restored backup or a half-written record can lack a date; one such
    // record must not blank the whole screen.
    const h = monthHeadline([
      cash({ date: undefined, buyIns: [10000], cashOut: 50000 }),
      cash({ date: '', buyIns: [10000], cashOut: 50000 }),
      cash({ date: '2026-11-03', buyIns: [10000], cashOut: 15000 }),
    ], '2026-11')
    expect(h.cash.count).toBe(1)
    expect(h.cash.net).toBe(5000)
  })

  it('gives zeroed stats for an empty month without throwing', () => {
    for (const list of [[], [cash({ date: '2026-10-02', buyIns: [10000], cashOut: 0 })]]) {
      const h = monthHeadline(list, '2026-11')
      expect(h.mttMinutes).toBe(0)
      expect(h.cash).toMatchObject({ count: 0, net: 0, minutes: 0, hourly: null, average: null, untimed: 0 })
      expect(h.mtt).toMatchObject({ count: 0, net: 0, cashes: 0, roi: null })
    }
  })
})

describe('time', () => {
  it('handles sessions that cross midnight', () => {
    expect(durationMinutes('20:00', '23:30')).toBe(210)
    expect(durationMinutes('21:00', '02:30')).toBe(330)
    expect(durationMinutes('21:00', '')).toBeNull()
  })
})

describe('session maths', () => {
  it('cash profit counts every rebuy', () => {
    expect(profit(cash({ buyIns: [30000, 20000], cashOut: 61500 }))).toBe(11500)
  })

  it('an active session has no result yet', () => {
    expect(profit(cash({ status: 'active', buyIns: [30000], cashOut: 90000 }))).toBeNull()
  })

  it('a tournament with no prize is a loss of everything paid in', () => {
    expect(profit(mtt({ buyIns: [15000, 15000] }))).toBe(-30000)
    expect(profit(mtt({ buyIns: [15000], prize: 60000, bounties: 5000 }))).toBe(50000)
  })

  it('refuses to finish a cash session with no cash-out', () => {
    expect(validate(cash({ buyIns: [30000] }))).toMatch(/cash-out/)
    expect(validate(cash({ buyIns: [30000], cashOut: 0 }))).toBeNull()
    expect(validate(cash({ status: 'active', buyIns: [30000] }))).toBeNull()
  })
})

describe('stats', () => {
  const sessions = [
    cash({ date: '2026-09-01', start: '20:00', end: '00:00', buyIns: [30000], cashOut: 50000, venue: 'Montréal' }),
    cash({ date: '2026-09-05', start: '19:00', end: '21:00', buyIns: [30000, 30000], cashOut: 0, venue: 'Montréal' }),
    cash({ date: '2026-09-07', buyIns: [20000], cashOut: 40000, venue: 'Lac-Leamy', setting: 'online' }), // untimed
    mtt({ date: '2026-09-03', buyIns: [15000], prize: 45000, place: 3, entrants: 120 }),
    mtt({ date: '2026-09-10', buyIns: [15000, 15000], place: 60, entrants: 120 }),
    cash({ status: 'active', date: '2026-09-11', buyIns: [30000] }),
  ]

  it('cash $/hr ignores sessions without times', () => {
    const s = cashStats(sessions)
    expect(s.count).toBe(3)
    expect(s.net).toBe(20000 - 60000 + 20000)
    expect(s.minutes).toBe(360)
    // timed profit (+200 − 600 = −400) over 6h = −$66.67/h
    expect(s.hourly).toBe(Math.round((-40000 / 360) * 60))
    expect(s.untimed).toBe(1)
    expect(s.winRate).toBeCloseTo(2 / 3)
  })

  it('tournament ROI and ITM', () => {
    const t = tournamentStats(sessions)
    expect(t.count).toBe(2)
    expect(t.spent).toBe(45000)
    expect(t.won).toBe(45000)
    expect(t.roi).toBe(0)
    expect(t.itm).toBe(0.5)
    expect(t.bestFinish.place).toBe(3)
  })

  it('net profit spans both formats and skips active sessions', () => {
    expect(netProfit(sessions)).toBe(-20000 + 0)
  })

  it('filters combine', () => {
    expect(filterSessions(sessions, { format: 'cash', setting: 'online' })).toHaveLength(1)
    expect(filterSessions(sessions, { venue: 'Montréal' })).toHaveLength(2)
    expect(filterSessions(sessions, { period: 'd30' }, new Date('2026-09-20T12:00:00'))).toHaveLength(6)
    expect(filterSessions(sessions, { period: 'd30' }, new Date('2026-12-20T12:00:00'))).toHaveLength(0)
  })

  it('cumulative runs in date order', () => {
    const points = cumulative(sessions)
    expect(points.map((p) => p.session.date)).toEqual(['2026-09-01', '2026-09-03', '2026-09-05', '2026-09-07', '2026-09-10'])
    expect(points.at(-1).total).toBe(netProfit(sessions))
  })

  it('breakdown groups and sorts', () => {
    const rows = breakdown(sessions.filter((s) => s.format === 'cash'), 'venue')
    expect(rows[0].label).toBe('Lac-Leamy')
    expect(rows.find((r) => r.label === 'Montréal').net).toBe(-40000)
  })
})

describe('backup', () => {
  it('round-trips and refuses foreign files', () => {
    const list = [cash({ buyIns: [100], cashOut: 200, notes: 'said "nice hand", folded' })]
    expect(parseBackup(toBackupJSON(list))).toEqual(list)
    expect(() => parseBackup('{"sessions":[]}')).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup('Date,Format')).toThrow(/CSV/)
    expect(toCSV(list)).toContain('"said ""nice hand"", folded"')
  })
})

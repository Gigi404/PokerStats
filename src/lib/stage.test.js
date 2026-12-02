import { describe, expect, it } from 'vitest'
import { duration, ordinal, stageParts } from './stage.js'
import { STAGES } from './showdown.fixtures.js'

const texts = (stg) => stageParts(stg).map((x) => x.text)

describe('tournament stage strip', () => {
  it('a full stage, in reading order', () => {
    expect(texts(STAGES.bubble)).toEqual(['Level 14', '1h 52m', '18 bb (avg 31)', '6th of 8 in chips', '312 entrants · 45 paid', 'Bubble'])
  })

  it('what PokerEdge sends today: final table, with the ICM note labelled an estimate', () => {
    const parts = stageParts(STAGES.finalTable)
    expect(parts.map((x) => x.text)).toEqual([
      'Level 9',
      '48m',
      '7.4 bb (avg 12.2)',
      '4th of 5 in chips',
      '9 entrants',
      'Final table',
      'ICM estimate: in the money, about 5 left · pressure heavy (×1.62)',
    ])
    expect(parts.at(-1).wide).toBe(true)
  })

  it('shows only what is present, never fills a gap', () => {
    expect(texts({ lvl: 3 })).toEqual(['Level 3'])
    expect(texts({ avg: 25 })).toEqual(['avg 25 bb'])
    expect(texts({ itm: false })).toEqual(['Not in the money yet'])
    expect(texts({ itm: true, phase: 'itm' })).toEqual(['In the money']) // said once
    expect(texts({ rank: [2, 9] })).toEqual(['2nd of 9 in chips'])
    expect(texts({ phase: 'somewhere' })).toEqual([])
  })

  it('no stage, no strip', () => {
    expect(stageParts(undefined)).toEqual([])
    expect(stageParts(null)).toEqual([])
    expect(stageParts({})).toEqual([])
  })

  it('ordinals and durations', () => {
    expect([1, 2, 3, 4, 11, 12, 13, 21, 22, 112].map(ordinal)).toEqual(['1st', '2nd', '3rd', '4th', '11th', '12th', '13th', '21st', '22nd', '112th'])
    expect(duration(45)).toBe('45m')
    expect(duration(60)).toBe('1h 00m')
    expect(duration(112)).toBe('1h 52m')
  })
})

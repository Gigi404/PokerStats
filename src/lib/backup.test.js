/*
  Backup and CSV export, pinned.

  The JSON backup is the only copy of her sessions that ever leaves the phone,
  and Restore REPLACES everything on it (repo.restoreSessions → db.replaceAll).
  So these tests hold the three promises that matter:
    1. a restore gives back exactly what was saved, field for field;
    2. a wrong or damaged file is refused with a reason, never half-applied;
    3. the CSV keeps its 17 columns on every row, whatever she typed in a note.
  The short round trip in stats.test.js stays; this is the full version.
*/

import { describe, expect, it } from 'vitest'
import { parseBackup, toBackupJSON, toCSV } from './backup.js'
import { compareSessions, newSession } from './sessions.js'

const HEADER = [
  'Date', 'Format', 'Where', 'Casino / site', 'Game / tournament', 'Start', 'End', 'Hours',
  'Buy-ins', 'Total in', 'Cash-out / prize', 'Bounties', 'Profit', 'Place', 'Entrants', 'Event', 'Notes',
]

// Fixed ids and timestamps so a failure message is readable and the order is
// decided by compareSessions alone, not by when the test happened to run.
const at = '2026-11-01T12:00:00.000Z'
const base = (id, o) => newSession({ id, createdAt: at, updatedAt: at, ...o })

/** One of every shape she can save, each carrying the fields that shape uses. */
function everyKind() {
  return [
    // Live tournament at a home game: chips, event, place, bounties, rebuy, and a
    // note with a comma, a quote and a newline — the three things CSV must escape.
    base('t-home', {
      format: 'tournament', setting: 'live', date: '2026-11-10', start: '19:00', end: '23:30',
      venue: 'Home game · Marc', game: 'Sit & go', buyIns: [4550, 2000], prize: 15000,
      bounties: 2500, place: 1, entrants: 8, chips: 10000, event: 'Promo night',
      notes: 'Marc said "nice hand", then\nshoved the river',
    }),
    // Live cash that crossed midnight, cents in the cash-out.
    base('c-live', {
      format: 'cash', setting: 'live', date: '2026-11-08', start: '21:00', end: '02:30',
      venue: 'Casino de Montréal', game: '1/2 NL', buyIns: [30000], cashOut: 41275,
    }),
    // Online cash, no times (hours unknown), a bust.
    base('c-online', {
      format: 'cash', setting: 'online', date: '2026-11-08', venue: 'PokerStars', game: '0.05/0.10',
      buyIns: [1000], cashOut: 0,
    }),
    // Online tournament out of the money: prize null is a result (0), not unknown.
    base('t-online', {
      format: 'tournament', setting: 'online', date: '2026-11-05', start: '20:00', end: '21:15',
      venue: 'PokerStars', game: 'Sunday Storm', buyIns: [1100], place: 812, entrants: 4000,
    }),
    // At the table right now: no end, no cash-out, profit not known yet.
    base('c-active', {
      format: 'cash', setting: 'live', status: 'active', date: '2026-11-12', start: '20:00',
      venue: 'Playground', game: '1/2 PLO', buyIns: [20000], event: 'Bad Beat Jackpot',
    }),
  ]
}

const backupOf = (fields) => JSON.stringify({ app: 'PokerStats', version: 1, sessions: [], ...fields })

describe('backup round trip', () => {
  it('gives back every field of every kind of session, exactly', () => {
    const list = everyKind()
    // toStrictEqual, not toEqual: a field that went missing or changed type fails.
    expect(parseBackup(toBackupJSON(list))).toStrictEqual(list)
  })

  it('keeps the order she had and does not share objects with the original', () => {
    const list = everyKind()
    const back = parseBackup(toBackupJSON(list))
    expect(back.map((s) => s.id)).toEqual(list.map((s) => s.id))
    expect(back[0]).not.toBe(list[0])
  })

  it('wraps the sessions with what identifies the file later', () => {
    const data = JSON.parse(toBackupJSON(everyKind()))
    expect(data.app).toBe('PokerStats')
    expect(data.version).toBe(1)
    expect(Number.isNaN(Date.parse(data.exportedAt))).toBe(false)
  })

  it('round-trips an empty phone', () => {
    expect(parseBackup(toBackupJSON([]))).toStrictEqual([])
  })
})

describe('backup refusals', () => {
  it('refuses a file that is not JSON, pointing at the CSV', () => {
    expect(() => parseBackup(toCSV(everyKind()))).toThrow(/CSV/)
    expect(() => parseBackup('')).toThrow(/CSV/)
  })

  it('refuses JSON from anything but this app', () => {
    expect(() => parseBackup('{"sessions":[]}')).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup(backupOf({ app: 'Ritual' }))).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup('null')).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup('[]')).toThrow(/not a PokerStats backup/)
  })

  it('refuses a backup whose sessions are not a list', () => {
    expect(() => parseBackup(backupOf({ sessions: {} }))).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup(backupOf({ sessions: null }))).toThrow(/not a PokerStats backup/)
    expect(() => parseBackup(backupOf({ sessions: undefined }))).toThrow(/not a PokerStats backup/)
  })

  it('refuses a backup from a newer version of the app', () => {
    expect(() => parseBackup(backupOf({ version: 2, sessions: everyKind() }))).toThrow(/newer version/)
  })

  it('refuses a backup with a damaged session, whichever field is missing', () => {
    for (const field of ['id', 'date', 'buyIns']) {
      const list = everyKind()
      delete list[2][field]
      expect(() => parseBackup(backupOf({ sessions: list })), field).toThrow(/damaged/)
    }
    // Present but the wrong shape counts as damaged too.
    const wrongShape = [{ ...everyKind()[0], id: 7 }, { ...everyKind()[1], buyIns: '30000' }]
    for (const s of wrongShape) {
      expect(() => parseBackup(backupOf({ sessions: [s] }))).toThrow(/damaged/)
    }
    expect(() => parseBackup(backupOf({ sessions: ['a session'] }))).toThrow(/damaged/)
  })

  // FINDING (2026-11-19 night, not fixed — restore replaces her data, so
  // backup.js is left for the owner): parseBackup finds the bad session with
  // `sessions.find(s => !s || …)` and then tests `if (bad)`. When the bad entry
  // IS null (or 0, false, ''), find returns that falsy value, so the file is
  // accepted.
  // Restore then calls db.replaceAll: store.clear() is queued, and put(null)
  // throws a DataError synchronously (keyPath 'id'), which does not abort the
  // transaction — so the clear may still commit and empty the store. Not proven
  // here (no IndexedDB in the test run). Fix: test `findIndex(...) !== -1`, or
  // abort the transaction on a throw in replaceAll.
  // it.fails passes while the defect is there; it turns red once it is fixed.
  it.fails('refuses a backup with a null session', () => {
    expect(() => parseBackup(backupOf({ sessions: [everyKind()[0], null] }))).toThrow(/damaged/)
  })
  it.fails('refuses a backup with a 0 in place of a session', () => {
    expect(() => parseBackup(backupOf({ sessions: [0] }))).toThrow(/damaged/)
  })

  it('accepts a version-1 file that carries no version field', () => {
    // Pinned as today's behaviour: undefined > 1 is false, so it is read as v1.
    // Every file the app ever wrote has version 1, so nothing real lacks it; if
    // this ever becomes a refusal, change it here on purpose.
    const text = JSON.stringify({ app: 'PokerStats', sessions: everyKind() })
    expect(parseBackup(text)).toStrictEqual(everyKind())
  })
})

/**
 * Test-only CSV reader, RFC 4180 style: quoted cells may hold commas, doubled
 * quotes and line breaks; outside quotes, \n, \r\n or a lone \r ends a row, as
 * Numbers and Excel treat them. Deliberately independent of backup.js.
 */
function readCSV(text) {
  const rows = []
  let row = []
  let cell = ''
  let quoted = false
  for (let i = 0; i < text.length; i++) {
    const ch = text[i]
    if (quoted) {
      if (ch === '"' && text[i + 1] === '"') { cell += '"'; i++ }
      else if (ch === '"') quoted = false
      else cell += ch
    } else if (ch === '"') quoted = true
    else if (ch === ',') { row.push(cell); cell = '' }
    else if (ch === '\n' || ch === '\r') {
      if (ch === '\r' && text[i + 1] === '\n') i++
      row.push(cell); rows.push(row); row = []; cell = ''
    } else cell += ch
  }
  row.push(cell)
  rows.push(row)
  return rows
}

describe('CSV export', () => {
  const rows = readCSV(toCSV(everyKind()))
  const [header, ...body] = rows
  const col = (row, name) => row[HEADER.indexOf(name)]
  const byId = (id) => body[[...everyKind()].sort(compareSessions).findIndex((s) => s.id === id)]

  it('has the 17-column header', () => {
    expect(header).toEqual(HEADER)
    expect(header).toHaveLength(17)
  })

  it('has one row per session, 17 cells each, even with a newline in a note', () => {
    expect(body).toHaveLength(everyKind().length)
    for (const row of body) expect(row).toHaveLength(17)
    expect(col(byId('t-home'), 'Notes')).toBe('Marc said "nice hand", then\nshoved the river')
    expect(col(byId('t-home'), 'Casino / site')).toBe('Home game · Marc')
  })

  it('lists sessions oldest first, whatever order they came in', () => {
    expect(body.map((r) => col(r, 'Date'))).toEqual(['2026-11-05', '2026-11-08', '2026-11-08', '2026-11-10', '2026-11-12'])
    // Same day: no start time sorts first.
    expect(col(body[1], 'Casino / site')).toBe('PokerStars')
    expect(col(body[2], 'Casino / site')).toBe('Casino de Montréal')
    expect(toCSV([...everyKind()].reverse())).toBe(toCSV(everyKind()))
  })

  it("puts a tournament's prize in Cash-out / prize and its bounties apart", () => {
    const t = byId('t-home')
    expect(col(t, 'Format')).toBe('Tournament')
    expect(col(t, 'Where')).toBe('Live')
    expect(col(t, 'Buy-ins')).toBe('45.50 + 20.00')
    expect(col(t, 'Total in')).toBe('65.50')
    expect(col(t, 'Cash-out / prize')).toBe('150.00')
    expect(col(t, 'Bounties')).toBe('25.00')
    expect(col(t, 'Profit')).toBe('109.50') // 150 + 25 − 65.50
    expect(col(t, 'Place')).toBe('1')
    expect(col(t, 'Entrants')).toBe('8')
    expect(col(t, 'Event')).toBe('Promo night')
    expect(col(t, 'Hours')).toBe('4.50')
    // Out of the money: no prize entered is a 0 result, not a blank.
    expect(col(byId('t-online'), 'Cash-out / prize')).toBe('')
    expect(col(byId('t-online'), 'Profit')).toBe('-11.00')
  })

  it("leaves a cash game's Bounties, Place and Entrants empty", () => {
    const c = byId('c-live')
    expect(col(c, 'Format')).toBe('Cash')
    expect(col(c, 'Bounties')).toBe('')
    expect(col(c, 'Place')).toBe('')
    expect(col(c, 'Entrants')).toBe('')
    expect(col(c, 'Cash-out / prize')).toBe('412.75')
    expect(col(c, 'Profit')).toBe('112.75')
    expect(col(c, 'Hours')).toBe('5.50') // crossed midnight
    expect(col(byId('c-online'), 'Where')).toBe('Online')
    expect(col(byId('c-online'), 'Hours')).toBe('')
    expect(col(byId('c-online'), 'Profit')).toBe('-10.00')
  })

  it("leaves an active session's Profit and Cash-out empty", () => {
    const a = byId('c-active')
    expect(col(a, 'Profit')).toBe('')
    expect(col(a, 'Cash-out / prize')).toBe('')
    expect(col(a, 'End')).toBe('')
    expect(col(a, 'Total in')).toBe('200.00')
  })

  // FINDING (2026-11-19 night, not fixed — backup.js is left as is tonight):
  // cell() quotes on [",\n] but not \r, so a note holding a lone carriage
  // return is written bare and a spreadsheet starts a new row there, shifting
  // every column after it. Typed notes on iOS come through as \n, so this needs
  // a note pasted or restored from elsewhere. The fix is adding \r to the regex.
  // it.fails passes while the defect is there; it turns red once it is fixed.
  it.fails('keeps 17 cells when a note holds a lone carriage return', () => {
    const list = [base('cr', { buyIns: [100], cashOut: 100, date: '2026-11-01', notes: 'one\rtwo' })]
    const [, ...cr] = readCSV(toCSV(list))
    expect(cr).toHaveLength(1)
    expect(cr[0]).toHaveLength(17)
  })
})

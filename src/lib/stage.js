/*
  Where we were in the tournament, on every tournament puzzle (night
  2026-11-18, step A; owner 11-17: ICM matters, and so does how deep we are).
  PokerEdge adds `p.stg`, every key optional, each one only when it is known
  exactly (hand histories never say how many players are left):

    lvl    blind level              min    minutes since hero's first hand
    bb     hero's stack in bb       avg    table average stack in bb
    rank   [hero's stack rank at the table (1 = biggest), seats]
    field  entrants                 paid   places paid
    itm    true / false when it can be told exactly
    phase  early | middle | bubble | itm | final_table
    icm    the spot's ICM note (analysis/icm_notes.py: left, paid, factor,
           …): an estimate, so it is labelled one

  Shapes checked against PokerEdge core/puzzle_stage.py (its night branch,
  2026-11-18). That builder never sets `paid`, and sets `phase` only to
  final_table or itm; the rest is handled in case it ever arrives.

  Context for the decision, shown BEFORE answering. Never fills a gap: a
  missing key is simply not shown, and no `stg` means no strip.
*/

import { stageLine } from './payJumps.js'

const PHASE = { early: 'Early', middle: 'Middle', bubble: 'Bubble', itm: 'In the money', final_table: 'Final table' }

const num = (v) => typeof v === 'number' && Number.isFinite(v)
const oneDec = (v) => `${Math.round(v * 10) / 10}`

/** 1 → "1st", 6 → "6th", 22 → "22nd". */
export function ordinal(n) {
  const t = n % 100
  if (t >= 11 && t <= 13) return `${n}th`
  return `${n}${{ 1: 'st', 2: 'nd', 3: 'rd' }[n % 10] || 'th'}`
}

/** 112 → "1h 52m", 45 → "45m". */
export function duration(min) {
  const m = Math.round(min)
  return m >= 60 ? `${Math.floor(m / 60)}h ${String(m % 60).padStart(2, '0')}m` : `${m}m`
}

/**
 * The strip's parts, in reading order: ["Level 14", "1h 52m", "18 bb (avg 31)",
 * "6th of 8 in chips", "312 entrants", "Bubble", "ICM estimate: …"].
 * Empty when there is nothing to show.
 *
 * @param {object|undefined} stg
 * @returns {{key: string, text: string, tone?: 'accent'|'gain', wide?: boolean}[]}  wide: its own line
 */
export function stageParts(stg) {
  if (!stg || typeof stg !== 'object') return []
  const out = []
  if (num(stg.lvl)) out.push({ key: 'lvl', text: `Level ${stg.lvl}` })
  if (num(stg.min)) out.push({ key: 'min', text: duration(stg.min) })
  if (num(stg.bb)) out.push({ key: 'bb', text: `${oneDec(stg.bb)} bb${num(stg.avg) ? ` (avg ${oneDec(stg.avg)})` : ''}` })
  else if (num(stg.avg)) out.push({ key: 'avg', text: `avg ${oneDec(stg.avg)} bb` })
  const [rank, of] = Array.isArray(stg.rank) ? stg.rank : []
  if (num(rank)) out.push({ key: 'rank', text: `${ordinal(rank)}${num(of) ? ` of ${of}` : ''} in chips` })
  if (num(stg.field) || num(stg.paid)) {
    out.push({ key: 'field', text: [num(stg.field) ? `${stg.field} entrants` : null, num(stg.paid) ? `${stg.paid} paid` : null].filter(Boolean).join(' · ') })
  }
  if (PHASE[stg.phase]) out.push({ key: 'phase', text: PHASE[stg.phase], tone: stg.phase === 'bubble' || stg.phase === 'final_table' ? 'accent' : stg.phase === 'itm' ? 'gain' : undefined })
  // itm only when the phase does not already say it.
  else if (stg.itm === true) out.push({ key: 'itm', text: 'In the money', tone: 'gain' })
  else if (stg.itm === false) out.push({ key: 'itm', text: 'Not in the money yet' })
  // The ICM note is PokerEdge's analysis/icm_notes.py object ({left, paid,
  // factor, …}), worded as the Pay jumps card words it, and labelled an estimate.
  if (stg.icm && typeof stg.icm === 'object' && num(stg.icm.factor) && num(stg.icm.left)) {
    out.push({ key: 'icm', text: `ICM estimate: ${stageLine(stg.icm)}`, wide: true })
  }
  return out
}

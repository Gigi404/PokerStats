import { Card } from './PokerTable.jsx'
import { pct } from '../lib/showdown.js'

/*
  The Showdown block under a puzzle answer (night 2026-11-18): his cards
  with what calling did, the equity bar against what a call needed, the
  draw, blockers, his line, and what decides the grade. All the words come
  from lib/showdown.js; this only lays them out.

  The owner asked for "nice in the app", a visual block rather than a
  paragraph: the bar and the result chip are always visible, and every
  number is also written beside its bar, so nothing rests on colour alone.
*/

const CHIP_TONE = {
  win: 'bg-gain/15 text-gain',
  lose: 'bg-loss/15 text-loss',
  split: 'bg-white/10 text-muted',
}
const CHIP_MARK = { win: '✓', lose: '✗', split: '=' }

/** @param {{s: ReturnType<typeof import('../lib/showdown.js').showdown>}} props */
export default function Showdown({ s }) {
  return (
    <section aria-label="Showdown" className="space-y-3 rounded-2xl border border-line bg-surface-2/50 p-3">
      {s.disagree && (
        <p className="rounded-xl border border-accent/40 bg-accent/10 px-3 py-2 text-[13px] font-semibold text-accent">
          This time the result and the grade disagree
        </p>
      )}

      {/* His cards, face up, and what calling did against them. */}
      <div>
        <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">He showed</div>
        <div className="flex items-center gap-3">
          <span className="flex gap-1">
            {s.his.split(/\s+/).map((c) => (
              <Card key={c} card={c} size="md" />
            ))}
          </span>
          {s.chip && (
            <span className={`ml-auto shrink-0 rounded-full px-2.5 py-1 text-[12px] font-bold ${CHIP_TONE[s.result]}`}>
              {CHIP_MARK[s.result]} {s.chip}
            </span>
          )}
        </div>
        {s.handRest && <p className="mt-2 text-[13px] leading-snug text-muted">{s.handRest}</p>}
      </div>

      <EquityBar bars={s.bars} />

      {s.draw && <DrawRow draw={s.draw} />}
      {s.implied && <p className="text-[12.5px] leading-snug text-muted">{s.implied}</p>}

      {s.blockers.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {s.blockers.map((b) => (
            <span key={b} className="rounded-full bg-mtt/20 px-2.5 py-1 text-[12px] font-semibold text-mtt">
              {b}
            </span>
          ))}
        </div>
      )}
      {s.line.length > 0 && (
        <div>
          <div className="mb-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-faint">His line</div>
          <div className="flex flex-wrap gap-1.5">
            {s.line.map((c) => (
              <span key={c.street} className="rounded-lg bg-white/5 px-2 py-1 text-[12px]">
                <span className="text-faint">{c.street}</span> <span className="font-semibold">{c.text}</span>
              </span>
            ))}
          </div>
        </div>
      )}

      <p className="text-[12.5px] leading-snug text-faint">{s.grade}</p>
      <p className="text-[13.5px] font-semibold leading-snug">{s.verdict}</p>
    </section>
  )
}

/**
 * One 0–100% scale per equity (vs his hand, vs the range), with a gold line
 * through both at what the call needed. A fill at or past the line is green,
 * short of it red, and each row also says "above" / "below" in words.
 */
function EquityBar({ bars }) {
  const rows = [
    { key: 'hand', label: 'vs his hand', v: bars.hand },
    ...(bars.range === null ? [] : [{ key: 'range', label: 'vs the range', v: bars.range }]),
  ]
  // Keep the "need" label on screen near either end of the scale.
  const labelPos = Math.min(88, Math.max(12, bars.need))
  return (
    <div role="group" aria-label={`A call needed ${pct(bars.need)}`}>
      <div className="grid grid-cols-[5.6rem_1fr_3.2rem] items-center gap-x-2 gap-y-1.5">
        <span />
        <div className="relative h-4">
          <span
            className="num absolute top-0 -translate-x-1/2 whitespace-nowrap text-[11px] font-bold text-accent"
            style={{ left: `${labelPos}%` }}
          >
            need {pct(bars.need)}
          </span>
        </div>
        <span />
        {rows.map((r) => {
          const ok = r.v >= bars.need
          return (
            <Row key={r.key} label={r.label} v={r.v} need={bars.need} ok={ok} />
          )
        })}
      </div>
    </div>
  )
}

function Row({ label, v, need, ok }) {
  return (
    <>
      <span className="text-[12px] text-muted">{label}</span>
      <div className="relative h-3 rounded-full bg-white/10" aria-hidden="true">
        <div className={`h-full rounded-full ${ok ? 'bg-gain' : 'bg-loss'}`} style={{ width: `${Math.max(v, 1.5)}%` }} />
        {/* The price of the call, through every row. */}
        <span className="absolute -top-1 -bottom-1 w-0.5 -translate-x-1/2 rounded bg-accent" style={{ left: `${need}%` }} />
      </div>
      <span className="num text-right text-[12.5px] font-bold">
        {pct(v)}
        <span className="sr-only">{ok ? ', enough to call' : ', short of what a call needs'}</span>
        <span className={`block text-[10px] font-semibold ${ok ? 'text-gain' : 'text-loss'}`} aria-hidden="true">
          {ok ? 'above' : 'below'}
        </span>
      </span>
    </>
  )
}

/** The draw: its name, the outs as pips (dirty ones struck), and the rule of thumb beside the exact number. */
function DrawRow({ draw }) {
  return (
    <div className="space-y-1.5">
      <div className="flex flex-wrap gap-1.5">
        {draw.chips.map((c) => (
          <span key={c} className="rounded-full bg-accent/15 px-2.5 py-1 text-[12px] font-semibold text-accent">
            {c}
          </span>
        ))}
      </div>
      <div className="flex flex-wrap items-center gap-1" aria-label={`${draw.outs} outs, ${draw.clean} clean`}>
        {Array.from({ length: draw.outs }, (_, k) => {
          const clean = k < draw.clean
          return (
            <span
              key={k}
              aria-hidden="true"
              className={`relative block h-5 w-3.5 rounded-[3px] border ${
                clean ? 'border-black/15 bg-[#f7f4ea]' : 'border-white/20 bg-white/5'
              }`}
            >
              {!clean && <span className="absolute left-1/2 top-[-2px] bottom-[-2px] w-px -translate-x-1/2 rotate-[35deg] bg-loss" />}
            </span>
          )
        })}
        <span className="num ml-1.5 text-[12px] text-muted">
          {draw.clean} clean{draw.dirty ? ` · ${draw.dirty} dirty: still lose to him` : ''}
        </span>
      </div>
      <div className="num text-[12px] text-muted">{draw.rule}</div>
    </div>
  )
}

/*
  Every row of one day under a single calendar tile (owner, 2026-11-13, for
  live sessions; 2026-11-18 also for the Online history). The rows stay
  separate, each opening its own thing; a day with more than one shows its
  total under the tile. Moved here from Sessions.jsx so both lists share it.
*/

/**
 * @param {{date: string, count: number, total: React.ReactNode, children: React.ReactNode}} props
 *   date: YYYY-MM-DD; count: rows that day; total: the day's net, already
 *   formatted (CAD Profit for live, USD for online), shown when count > 1.
 */
export default function DayGroup({ date, count, total, children }) {
  const d = new Date(`${date}T12:00:00`)
  return (
    <li className="flex gap-2.5 px-2.5 py-2.5">
      {/* Calendar tile: the date is how a session gets looked up. */}
      <div className="flex w-11 shrink-0 flex-col items-center">
        <div className="flex h-11 w-11 flex-col items-center justify-center rounded-xl bg-surface-2 leading-none">
          <span className="text-[10px] font-semibold uppercase text-faint">{d.toLocaleDateString('en-CA', { weekday: 'short' })}</span>
          <span className="num mt-0.5 text-lg font-bold">{d.getDate()}</span>
        </div>
        {count > 1 && <div className="mt-1 text-[10px] font-semibold">{total}</div>}
      </div>
      <div className="min-w-0 flex-1 space-y-1.5">{children}</div>
    </li>
  )
}

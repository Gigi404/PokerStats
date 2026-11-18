import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './preview.css'
import { emptyGame } from '../src/lib/game.js'
import { explain, FILTERS } from '../src/lib/puzzles.js'
import { FIXTURES, STAGES } from '../src/lib/showdown.fixtures.js'
import { Answer, Puzzle, PuzzlesHeader } from '../src/screens/Puzzles.jsx'
import { History } from '../src/screens/Online.jsx'
import Sessions from '../src/screens/Sessions.jsx'
import { newSession } from '../src/lib/sessions.js'

/** ?view=history: a few made-up PokerStars rows, two days with several. */
const HISTORY = {
  tournaments: {
    history: [
      { id: 'h1', start: '2026-11-14T20:00:00', buy_in: 5.5, format: 'turbo', net: -5.5, source: 'assumed_bust' },
      { id: 'h2', start: '2026-11-16T19:30:00', buy_in: 3.3, format: 'bounty', net: 14.2, finish: 4, bounties: 2.5 },
      { id: 'h3', start: '2026-11-16T21:05:00', buy_in: 5.5, format: 'turbo', net: -5.5, source: 'assumed_bust' },
      { id: 'h4', start: '2026-11-16T23:40:00', buy_in: 1.1, format: 'satellite', net: -1.1, finish: 18 },
      { id: 'h5', start: '2026-11-17T20:10:00', buy_in: 11, format: 'regular', net: 0, maybe_running: true },
    ],
  },
  recent_days: [],
}
/** ?view=sessions: live sessions, one day with two, to check the shared tile. */
const SESSIONS = [
  newSession({ format: 'cash', venue: 'Playground', stakes: '1/2 NL', date: '2026-11-15', start: '19:00', end: '23:30', buyIns: [30000], cashOut: 41500 }),
  newSession({ format: 'tournament', venue: 'Playground', date: '2026-11-15', start: '12:00', end: '16:00', buyIns: [12000], prize: 0 }),
  newSession({ format: 'cash', venue: 'Casino de Montréal', stakes: '1/2 NL', date: '2026-11-11', start: '20:00', end: '23:00', buyIns: [20000], cashOut: 15000 }),
]

/*
  Developer preview (see index.html).
    ?case=<fixture key>   that puzzle's answer, as the Puzzles tab shows it
                          after you pick what you did at the table
    ?case=none            the first fixture with `sd` removed: the answer
                          exactly as it was before the Showdown block
    &view=puzzle          the puzzle before answering instead (dealt out on
                          its table), for the stage strip
    &stg=<STAGES key>     put that stage on the puzzle; &stg=off removes it
    &view=header          the Puzzles header above the puzzle, with a
                          made-up score, working buttons
    &open=drill|settings  with that sheet already open
    ?view=history         the Online history from made-up rows, by day
    ?view=sessions        the Sessions list from made-up live sessions
*/
const q = new URLSearchParams(window.location.search)
const key = q.get('case') || 'riverFoldBeaten'
// eslint-disable-next-line no-unused-vars
const { sd, ...without } = FIXTURES.riverFoldBeaten
let p = key === 'none' ? without : FIXTURES[key] || FIXTURES.riverFoldBeaten
if (q.get('stg') === 'off') {
  // eslint-disable-next-line no-unused-vars
  const { stg, ...rest } = p
  p = rest
} else if (STAGES[q.get('stg')]) p = { ...p, stg: STAGES[q.get('stg')] }
const picked = p.g.action === 'fold' ? 'fold' : p.answer === 'fold' ? 'continue' : p.answer
const quiet = { chip() {}, tick() {}, right() {}, wrong() {}, levelUp() {} }

/** The header with its own state, as the Puzzles tab holds it. */
// A one-off preview entry: hot reload does not matter here.
// eslint-disable-next-line react-refresh/only-export-components
function HeaderView() {
  const now = new Date('2026-11-18T20:00:00').getTime()
  const [game, setGame] = useState({ ...emptyGame(), xp: 2650, streak: 4, best: 9 })
  const [gameKey, setGameKey] = useState('tournament')
  const [spotKey, setSpotKey] = useState('leaks')
  const spot = FILTERS.find((f) => f.key === spotKey)
  return (
    <div className="space-y-2.5">
      <PuzzlesHeader
        game={game}
        now={now}
        result={null}
        left={12}
        hasCash
        gameKey={gameKey}
        spotChips={FILTERS}
        spot={spot}
        onGame={setGameKey}
        onSpot={setSpotKey}
        onToggle={(k) => setGame({ ...game, [k]: !game[k] })}
        initialSheet={q.get('open')}
      />
      <Puzzle p={p} t={null} picked={null} result={null} onAnswer={() => {}} onNext={() => {}} sfx={quiet} timeBank={false} />
    </div>
  )
}

createRoot(document.getElementById('root')).render(
  <div className="mx-auto max-w-[480px] px-4 py-4">
    <div className="mb-2 text-[11px] text-faint">preview · {key}</div>
    {q.get('view') === 'history' ? (
      <div className="space-y-2.5">
        <History data={HISTORY} />
      </div>
    ) : q.get('view') === 'sessions' ? (
      <Sessions sessions={SESSIONS} installed backupDue={false} onStart={() => {}} onAdd={() => {}} onOpen={() => {}} onRebuy={() => {}} onFinish={() => {}} onBackup={() => {}} />
    ) : q.get('view') === 'header' ? (
      <HeaderView />
    ) : q.get('view') === 'puzzle' ? (
      <Puzzle p={p} t={null} picked={null} result={null} onAnswer={() => {}} onNext={() => {}} sfx={quiet} timeBank={false} />
    ) : (
      <Answer p={p} e={explain(p, picked)} onNext={() => {}} />
    )}
  </div>,
)

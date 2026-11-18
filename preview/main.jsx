import { useState } from 'react'
import { createRoot } from 'react-dom/client'
import './preview.css'
import { emptyGame } from '../src/lib/game.js'
import { explain, FILTERS } from '../src/lib/puzzles.js'
import { FIXTURES, STAGES } from '../src/lib/showdown.fixtures.js'
import { Answer, Puzzle, PuzzlesHeader } from '../src/screens/Puzzles.jsx'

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
    {q.get('view') === 'header' ? (
      <HeaderView />
    ) : q.get('view') === 'puzzle' ? (
      <Puzzle p={p} t={null} picked={null} result={null} onAnswer={() => {}} onNext={() => {}} sfx={quiet} timeBank={false} />
    ) : (
      <Answer p={p} e={explain(p, picked)} onNext={() => {}} />
    )}
  </div>,
)

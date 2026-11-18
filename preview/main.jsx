import { createRoot } from 'react-dom/client'
import './preview.css'
import { explain } from '../src/lib/puzzles.js'
import { FIXTURES, STAGES } from '../src/lib/showdown.fixtures.js'
import { Answer, Puzzle } from '../src/screens/Puzzles.jsx'

/*
  Developer preview (see index.html).
    ?case=<fixture key>   that puzzle's answer, as the Puzzles tab shows it
                          after you pick what you did at the table
    ?case=none            the first fixture with `sd` removed: the answer
                          exactly as it was before the Showdown block
    &view=puzzle          the puzzle before answering instead (dealt out on
                          its table), for the stage strip
    &stg=<STAGES key>     put that stage on the puzzle; &stg=off removes it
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

createRoot(document.getElementById('root')).render(
  <div className="mx-auto max-w-[480px] px-4 py-4">
    <div className="mb-2 text-[11px] text-faint">preview · {key}</div>
    {q.get('view') === 'puzzle' ? (
      <Puzzle p={p} t={null} picked={null} result={null} onAnswer={() => {}} onNext={() => {}} sfx={quiet} timeBank={false} />
    ) : (
      <Answer p={p} e={explain(p, picked)} onNext={() => {}} />
    )}
  </div>,
)

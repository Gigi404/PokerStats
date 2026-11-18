import { createRoot } from 'react-dom/client'
import './preview.css'
import { explain } from '../src/lib/puzzles.js'
import { FIXTURES } from '../src/lib/showdown.fixtures.js'
import { Answer } from '../src/screens/Puzzles.jsx'

/*
  Developer preview (see index.html): ?case=<fixture key> renders that
  puzzle's answer as the Puzzles tab would after you pick what you did at the
  table. ?case=none is the first fixture with `sd` removed: the answer
  exactly as it was before the Showdown block.
*/
const key = new URLSearchParams(window.location.search).get('case') || 'riverFoldBeaten'
// eslint-disable-next-line no-unused-vars
const { sd, ...without } = FIXTURES.riverFoldBeaten
const p = key === 'none' ? without : FIXTURES[key] || FIXTURES.riverFoldBeaten
const picked = p.g.action === 'fold' ? 'fold' : p.answer === 'fold' ? 'continue' : p.answer

createRoot(document.getElementById('root')).render(
  <div className="mx-auto max-w-[480px] px-4 py-4">
    <div className="mb-2 text-[11px] text-faint">preview · {key}</div>
    <Answer p={p} e={explain(p, picked)} onNext={() => {}} />
  </div>,
)

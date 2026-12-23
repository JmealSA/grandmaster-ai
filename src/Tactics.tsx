import { useState, useEffect, useRef } from 'react'
import { Chess } from 'chess.js'
import { Timer, ChevronRight, Lightbulb } from 'lucide-react'
import { analyze, edit, go, toast, useApp } from './store'
import { strategy, masters, endings } from './lessons'
import { openings } from './openings'
import {
  puzzleCSV,
  puzzles,
  prating,
  pct,
  record,
  cards,
  nextCard,
  masterHist,
  styles,
  weaknesses,
  type Review,
  type Card,
} from './core'
import { Back, Board, Lines, who } from './ui'
const modes = [
  'Guess the Move',
  'Blindfold Training',
  'Visualization Training',
  'Threat Detection',
  'Blunder Prevention',
  'Opening Survival',
  'Endgame Challenge',
  'AI Tournament',
  'Flashcards',
  'Mistake Notebook',
]
export default function Tactics() {
  const { args, p } = useApp(),
    ps = puzzles(p),
    m = args.mode
  if (args.card) return <Solve card={args.card} />
  if (m) return <Special />
  const c = nextCard(p)
  return (
    <div className="stack">
      <div className="panel stack">
        <h4>Local puzzle rating · {prating(p)}</h4>
        <h2>
          {c.source ? 'From your games' : 'Next challenge'} · {c.name}
        </h2>
        <p>
          {ps.length} {ps.length === 1 ? 'attempt' : 'attempts'} ·{' '}
          {ps.length ? pct(ps.filter((s) => s.ok).length, ps.length) + '% accuracy' : 'No accuracy yet'}{' '}
          · {ps.slice(ps.findLastIndex((s) => !s.ok) + 1).length} correct in a row
        </p>
        <div className="actions">
          <button className="btn primary" onClick={() => go(5, { card: c })}>
            Train now
          </button>
          <button className="btn" onClick={() => go(5, { card: c, timed: true })}>
            <Timer />
            60-second challenge
          </button>
        </div>
      </div>
      <h2>Training modes</h2>
      <div className="gridcards">
        {modes.map((mode) => (
          <button key={mode} className="btn justify-between" onClick={() => go(5, { mode })}>
            {mode}
            <ChevronRight size={16} />
          </button>
        ))}
      </div>
      <details className="panel">
        <summary className="cursor-pointer">Import Lichess puzzles</summary>
        <p className="my-3">
          Choose a small, uncompressed CSV excerpt from the Lichess open puzzle database. The first move
          sets up each diagram. Local Stockfish checks your answers.
        </p>
        <input
          type="file"
          accept=".csv"
          onChange={async (e) => {
            const f = e.target.files?.[0]
            if (!f) return
            try {
              const list = puzzleCSV(await f.text()),
                known = new Set(p.cards.map((c) => c.key)),
                fresh = list.filter((c) => !known.has(c.key))
              edit((x) => {
                x.cards.push(...fresh)
              })
              toast('Imported ' + fresh.length + ' puzzles')
            } catch (err) {
              toast(String(err))
            }
            e.target.value = ''
          }}
        />
      </details>
      <section className="panel">
        <h2>Exercise library</h2>
        {[...p.cards, ...cards].map((x) => (
          <button key={x.key} className="listitem" onClick={() => go(5, { card: x })}>
            {x.name}
            <small>
              {x.rating} · {x.source ? 'Personal · ' : ''}
              {p.records[x.key]?.win || 0} solved
            </small>
          </button>
        ))}
      </section>
    </div>
  )
}
function Solve({ card }: { card: Card }) {
  const { p, args } = useApp(),
    [fen, F] = useState(card.fen),
    [busy, B] = useState(false),
    [answer, A] = useState<Review>(),
    [msg, M] = useState(''),
    [miss, W] = useState(false),
    [done, D] = useState(false),
    [left, L] = useState(60),
    [input, I] = useState(''),
    [last, J] = useState(''),
    active = useRef(true),
    mode = args.mode
  const b = new Chess(fen)
  useEffect(() => {
    active.current = true
    if (!args.timed)
      return () => {
        active.current = false
      }
    const start = Date.now(),
      id = setInterval(() => {
        const t = Math.max(0, 60 - Math.floor((Date.now() - start) / 1000))
        L(t)
        if (!t && active.current) {
          complete(false)
          M('Time expired. Try the position again.')
        }
      }, 300)
    return () => {
      active.current = false
      clearInterval(id)
    }
  }, [])
  function complete(ok: boolean) {
    if (!active.current) return
    active.current = false
    D(true)
    edit((x) => record(x, card.key, ok, card.rating))
  }
  async function check(m?: string) {
    B(true)
    M('')
    try {
      const r = await analyze(fen, m, undefined, 4, { depth: Math.max(11, p.settings.depth) })
      if (!active.current) return
      if (!m) {
        W(true)
        M(r.hint)
        return
      }
      const c = new Chess(fen),
        played = c.move(m)
      const best = r.lines[0]
      const valid =
        c.isCheckmate() ||
        m === best.pv[0] ||
        (best.mate != null ? best.mate === r.actual.mate : r.loss <= 25 && !r.actual.mate)
      if (!valid) {
        W(true)
        M(played.san + ' · ' + r.playedWhy + ' Look again for a stronger continuation.')
        return
      }
      const reply = r.actual.pv[1],
        mate = best.mate
      if (reply && mate != null && Math.abs(mate) <= 3 && Math.abs(mate) > 1 && !c.isGameOver()) {
        c.move(reply)
        F(c.fen())
        J(reply)
        I('')
        M('Correct. Finish the mating sequence.')
        return
      }
      A(r)
      complete(!miss)
      F(c.fen())
      J(m)
      M(
        'Solved' +
          (miss ? ' with assistance' : '') +
          ' · ' +
          played.san +
          '. ' +
          r.playedWhy +
          (args.historical ? ' In the game: ' + args.historical + '.' : ''),
      )
    } catch (e) {
      M(String(e))
    } finally {
      B(false)
    }
  }
  return (
    <>
      <Back page={5} />
      <div className="split">
        <Board
          fen={mode === 'Visualization Training' && !done ? args.base : fen}
          side={card.fen.includes(' w ') ? 'w' : 'b'}
          last={last}
          onMove={!done && !busy && mode !== 'Visualization Training' ? check : undefined}
        />
        <section className="panel stack">
          <h4>
            {args.timed ? left + ' seconds · ' : ''}Rated {card.rating}
          </h4>
          <h2>{mode || card.name}</h2>
          <p>
            {args.prompt ||
              'Find the strongest move. If there’s a short forced mate, play it to the end.'}
          </p>
          {mode === 'Visualization Training' && !done && (
            <form
              className="actions"
              onSubmit={(e) => {
                e.preventDefault()
                try {
                  check(b.move(input).lan)
                } catch {
                  toast('Enter a legal move in algebraic notation.')
                }
              }}
            >
              <input placeholder="Your move in SAN" value={input} onChange={(e) => I(e.target.value)} />
              <button className="btn" disabled={busy}>
                Check answer
              </button>
            </form>
          )}
          {msg && <p className="gold">{msg}</p>}
          {busy && <p>Checking with Stockfish…</p>}
          {answer && <Lines lines={answer.lines} />}
          {!done ? (
            <div className="actions">
              <button disabled={busy} className="btn" onClick={() => check()}>
                <Lightbulb />
                Hint
              </button>
              <button
                className="btn"
                disabled={busy}
                onClick={async () => {
                  B(true)
                  try {
                    const r = await analyze(fen)
                    if (active.current) {
                      A(r)
                      complete(false)
                      M(r.best + ' · ' + r.why)
                    }
                  } catch (e) {
                    M(String(e))
                  } finally {
                    B(false)
                  }
                }}
              >
                Reveal solution
              </button>
            </div>
          ) : (
            <div className="actions">
              <button
                className="btn primary"
                onClick={() => go(5, { card: nextCard(p, card.key), timed: args.timed })}
              >
                Next puzzle
              </button>
              <button className="btn" onClick={() => go(5, { ...args, attempt: Date.now() })}>
                Try again
              </button>
              <button className="btn" onClick={() => go(9, { fen: card.fen })}>
                Analyze
              </button>
            </div>
          )}
          <small>
            First-try accuracy counts toward your rating. Hints and retries count as assisted attempts.
          </small>
        </section>
      </div>
    </>
  )
}
function Special() {
  const {
      args: { mode: m },
      p,
    } = useApp(),
    [id, N] = useState(0),
    [hide, H] = useState(false),
    [answer, A] = useState(''),
    [msg, M] = useState('')
  const history = masterHist[id % 2],
    pos = history[6 + (id % (history.length - 7))].before,
    b = new Chess(pos),
    piece = b
      .board()
      .flat()
      .filter((x) => x)[
      id %
        b
          .board()
          .flat()
          .filter((x) => x).length
    ]!
  const flash = [
      ...openings.map((o) => ({ q: o.lines[0].join(' '), a: o.name })),
      ...strategy.map((s) => ({ q: s.plan, a: s.name })),
    ],
    f = flash[(id * 31) % flash.length],
    tour = p.tour
  function next() {
    N(id + 1)
    H(false)
    A('')
    M('')
  }
  function launch(fen: string, prompt: string, extra = {}) {
    go(5, { card: { name: m, fen, key: 'p:' + m + fen, rating: 1300 }, mode: m, prompt, ...extra })
  }
  return (
    <>
      <Back page={5} />
      <section className="panel stack">
        <h2>{m}</h2>
        {m === modes[0] &&
          masters.map((game, i) => (
            <button
              key={i}
              className="listitem"
              onClick={() => {
                const h = masterHist[i],
                  move = h.at(-3 - 2 * Math.floor(Math.random() * 5))!
                launch(
                  move.before,
                  'Predict the strongest move in ' +
                    game.name +
                    '. Compare it with the historical choice.',
                  { historical: move.san },
                )
              }}
            >
              {game.name}
            </button>
          ))}
        {m === modes[1] && (
          <div className="split">
            <Board fen={pos} hidden={hide} />
            <div className="stack">
              {!hide ? (
                <>
                  <p>Memorize the position before hiding the pieces.</p>
                  <button className="btn" onClick={() => H(true)}>
                    Hide pieces
                  </button>
                </>
              ) : (
                <>
                  <p>
                    What was on {piece.square}? Use the piece letter, uppercase for White and lowercase
                    for Black.
                  </p>
                  <input value={answer} onChange={(e) => A(e.target.value)} maxLength={1} />
                  <button
                    className="btn"
                    disabled={!!msg}
                    onClick={() => {
                      const val = piece.color === 'w' ? piece.type.toUpperCase() : piece.type
                      edit((x) => record(x, 'blind:' + id, answer === val))
                      M(answer === val ? 'Correct' : 'Answer · ' + val)
                    }}
                  >
                    Check
                  </button>
                  {msg}
                  <button className="btn" onClick={next}>
                    Next position
                  </button>
                </>
              )}
            </div>
          </div>
        )}
        {m === modes[2] &&
          masterHist.map((h, i) => (
            <button
              key={i}
              className="btn"
              onClick={() => {
                const j = h.length - 3
                launch(
                  h[j].before,
                  'Imagine ' +
                    h
                      .slice(j - 2, j)
                      .map((x) => x.san)
                      .join(' ') +
                    ' on this board. Enter the next move for White without moving the pieces.',
                  { base: h[j - 2].before },
                )
              }}
            >
              {masters[i].name}
            </button>
          ))}
        {m === modes[3] && (
          <>
            <p>Take your opponent’s side. Find the strongest threat after the previous move.</p>
            {[...p.cards.filter((c) => c.source), ...cards.slice(0, 6)].map((c) => (
              <button
                key={c.key}
                className="listitem"
                onClick={() =>
                  launch(
                    c.fen,
                    'Play the opponent’s strongest continuation. Which piece or square is vulnerable?',
                  )
                }
              >
                {c.name} · {who(c.fen.split(' ')[1])} to attack
              </button>
            ))}
          </>
        )}
        {m === modes[4] && (
          <>
            <p>Check every opponent check, capture and threat before choosing your defense.</p>
            <button
              className="btn"
              onClick={() =>
                launch(
                  (p.cards[id] || cards[4]).fen,
                  'Calculate the opponent’s strongest reply. Find the safest continuation.',
                )
              }
            >
              Test my calculation
            </button>
          </>
        )}
        {m === modes[5] && (
          <button
            className="btn"
            onClick={() => {
              const unseen = openings.map((_, i) => i).filter((i) => !p.records['o:' + i]?.win)
              go(3, {
                test: true,
                index:
                  unseen[Math.floor(Math.random() * unseen.length)] ??
                  Math.floor(Math.random() * openings.length),
                line: 1,
              })
            }}
          >
            Test an unfamiliar variation
          </button>
        )}
        {m === modes[6] && (
          <button
            className="btn"
            onClick={() => go(6, { index: Math.floor(Math.random() * endings.length) })}
          >
            Random endgame
          </button>
        )}
        {m === modes[7] && (
          <>
            <p>
              Three rounds · {tour?.points || 0} points · {tour?.round || 0} played
            </p>
            {[1, 4, 3].map((s, i) => (
              <p key={s}>
                {i + 1}. {styles[s]}
              </p>
            ))}
            {!tour || tour.round >= 3 ? (
              <button
                className="btn primary"
                onClick={() =>
                  edit((x) => {
                    x.tour = { round: 0, points: 0 }
                  })
                }
              >
                Start tournament
              </button>
            ) : (
              <button
                className="btn primary"
                onClick={() =>
                  p.live?.round
                    ? go(1)
                    : go(1, {
                        round: tour.round + 1,
                        style: [1, 4, 3][tour.round],
                        level: 4 + tour.round,
                        name: 'Round ' + (tour.round + 1),
                      })
                }
              >
                Play round {tour.round + 1}
              </button>
            )}
          </>
        )}
        {m === modes[8] && (
          <>
            <p>Identify the opening or principle</p>
            <h3>{f.q}</h3>
            {!hide ? (
              <button className="btn" onClick={() => H(true)}>
                Turn card
              </button>
            ) : (
              <>
                <h3 className="gold">{f.a}</h3>
                <div className="actions">
                  {['Review again', 'I knew it'].map((a, i) => (
                    <button
                      className="btn"
                      key={i}
                      onClick={() => {
                        edit((x) => record(x, 'flash:' + f.a, !!i))
                        next()
                      }}
                    >
                      {a}
                    </button>
                  ))}
                </div>
              </>
            )}
          </>
        )}
        {m === modes[9] && (
          <>
            {!p.cards.some((c) => c.source) && (
              <p>Stockfish will save significant mistakes from your games here.</p>
            )}
            {weaknesses(p).map(([theme, n]) => (
              <div key={theme}>
                <h3>
                  {theme} · {n} missed
                </h3>
                {p.cards
                  .filter((c) => c.source && c.name === theme)
                  .map((c) => (
                    <button key={c.key} className="listitem" onClick={() => go(5, { card: c })}>
                      Practice · {p.games.find((g) => g.id === c.source)?.name}
                    </button>
                  ))}
              </div>
            ))}
          </>
        )}
      </section>
    </>
  )
}

import { useState, useEffect, useRef } from 'react'
import { Chess } from 'chess.js'
import { AreaChart, Area, ResponsiveContainer, Tooltip, YAxis, ReferenceLine } from 'recharts'
import { ArrowRight, Download, Pause, Play } from 'lucide-react'
import { analyze, edit, api, go, toast, useApp, finish, pause, reports } from './store'
import {
  masterHist,
  mean,
  day,
  uid,
  START,
  replay,
  weaknesses,
  myRows,
  identify,
  turn,
  acc,
  score,
  lossText,
  download,
  type Game,
  type Review,
} from './core'
import { masters } from './lessons'
import { Board, Moves, Lines, Modal, who, Select } from './ui'
function exportPgn(g: Game) {
  const b = replay(g.start, g.moves)
  b.header(
    'Event',
    g.name,
    'Date',
    g.date.replaceAll('-', '.'),
    'White',
    g.side === 'w' ? 'Player' : g.name,
    'Black',
    g.side === 'b' ? 'Player' : g.name,
    'Result',
    g.result,
  )
  download(g.id + '.pgn', b.pgn())
}
function Library() {
  const { p } = useApp(),
    [source, S] = useState(''),
    [side, C] = useState('White'),
    [error, E] = useState('')
  async function load() {
    try {
      const text = source.trim()
      if (!text) throw Error('Enter a position or game first.')
      if (text.split(' ')[0].split('/').length === 8 && !text.includes('[')) {
        const { fen } = await api('validate', { fen: text })
        go(9, { fen })
        return
      }
      const b = new Chess()
      b.loadPgn(text)
      const moves = b.history({ verbose: true })
      if (!moves.length) throw Error('No moves in this game.')
      const start = moves[0].before,
        history = moves.map((m) => m.lan)
      await api('validate', { fen: start, history })
      const h = b.getHeaders()
      finish(
        {
          id: uid(),
          name: h.White && h.White !== '?' ? h.White + ' vs ' + h.Black : 'Imported game',
          start,
          moves: history,
          times: [],
          inc: 0,
          minutes: 0,
          side: side === 'White' ? 'w' : 'b',
          level: 0,
          style: 0,
          date: day(),
          reason: '',
          result: '*',
          imported: true,
          reviews: [],
        },
        h.Result || '*',
        'PGN import',
      )
    } catch (e) {
      E(String(e))
    }
  }
  return (
    <div className="stack">
      {p.live && (
        <button className="btn primary self-start" onClick={() => go(1)}>
          Resume {p.live.name}
        </button>
      )}
      <div className="twocol">
        <section className="panel stack">
          <h2>Import a game or position</h2>
          <textarea value={source} placeholder="Paste PGN or FEN" onChange={(e) => S(e.target.value)} />
          <input
            aria-label="Import file"
            type="file"
            accept=".pgn,.fen,.txt"
            onChange={async (e) => S((await e.target.files?.[0]?.text()) || '')}
          />
          <div className="actions">
            <Select name="Review as" list={['White', 'Black']} value={side} set={C} />
            <button className="btn primary" onClick={load}>
              Import
            </button>
          </div>
          {error && <p className="gold">{error}</p>}
        </section>
        <section className="panel stack">
          <h2>Grandmaster game study</h2>
          {masters.map((m, index) => (
            <button key={index} className="listitem" onClick={() => go(9, { master: index })}>
              {m.name}
              <ArrowRight size={15} />
            </button>
          ))}
          <button className="btn" onClick={() => go(5, { mode: 'Guess the Move' })}>
            Guess the Move
          </button>
          <button className="btn" onClick={() => go(9, { edit: true })}>
            Position editor
          </button>
        </section>
      </div>
      <section className="panel">
        <h2>Saved games</h2>
        {!p.games.length && <p className="mt-4">Finish a game or import PGN to build your library.</p>}
        {p.games
          .slice()
          .reverse()
          .map((g) => (
            <div key={g.id} className="row">
              <button className="listitem flex-1" onClick={() => go(9, { id: g.id })}>
                {g.name}
                <small>
                  {g.date} · {g.result} · {g.moves.length} plies
                </small>
              </button>
              <button title="Export PGN" onClick={() => exportPgn(g)}>
                <Download />
              </button>
            </div>
          ))}
      </section>
    </div>
  )
}
function Report({ g, jump }: { g: Game; jump: (i: number) => void }) {
  const { paused } = useApp(),
    rows = myRows(g),
    labels = ['Best', 'Excellent', 'Good', 'Inaccuracy', 'Mistake', 'Blunder'],
    critical = rows.filter((r) => r.loss > 40).sort((a, b) => b.loss - a.loss),
    history = replay(g.start, g.moves).history(),
    opening = identify(history),
    t = g.times.filter((_, i) => turn(g, i) === g.side)
  return (
    <section className="panel stack">
      <div className="row">
        <h2>
          {g.name} · {g.result}
        </h2>
        <span className="small">
          {g.reason} · {who(g.side)} review
        </span>
      </div>
      {g.reviews.length < g.moves.length && (
        <button className="btn" onClick={paused ? reports : pause}>
          {paused ? <Play /> : <Pause />}
          {paused ? 'Resume analysis' : 'Pause analysis'} · {g.reviews.length} / {g.moves.length}
        </button>
      )}
      {!!rows.length && (
        <>
          <h3 className="gold">
            {mean(rows.map(acc))}% estimated accuracy · {rows.length} moves analyzed
          </h3>
          <div className="actions">
            {labels.map((l) => (
              <span className="chip" key={l}>
                {l} · {rows.filter((r) => r.label === l).length}
              </span>
            ))}
          </div>
          <div className="actions">
            {['Opening', 'Middlegame', 'Endgame'].map((ph) => {
              let x = rows.filter((r) => r.phase === ph)
              return (
                <small key={ph}>
                  {ph} · {x.length ? mean(x.map(acc)) + '%' : '—'}
                </small>
              )
            })}
          </div>
          <p>
            {g.start === START && opening.n >= 3 ? opening.name + ' · ' : ''}
            {critical.length
              ? critical.length +
                ' missed opportunities. Focus on ' +
                critical[0].theme.toLowerCase() +
                '. ' +
                critical[0].why
              : 'No losses above 40 centipawns among your analyzed moves.'}
          </p>
          <p>
            {t.length
              ? 'Your thinking time · ' +
                t.reduce((a, b) => a + b, 0).toFixed(1) +
                's total · ' +
                Math.max(...t).toFixed(1) +
                's longest move'
              : 'Move timings unavailable'}
          </p>
          <h4>Turning points</h4>
          <div className="actions">
            {critical.slice(0, 6).map((r) => (
              <button className="btn" key={r.i} onClick={() => jump(r.i + 1)}>
                Ply {r.i + 1} · {r.move} → {r.best}
              </button>
            ))}
          </div>
          <details>
            <summary>How accuracy is estimated</summary>
            <p>
              Each move scores 100 × exp(−centipawn loss / 260), with loss capped at 1,000. The report
              averages your moves. An engine search at a different depth can change the score.
            </p>
          </details>
        </>
      )}
      <div className="actions">
        <button className="btn" onClick={() => exportPgn(g)}>
          Export PGN
        </button>
        {g.lesson?.startsWith('e:') && (
          <button className="btn primary" onClick={() => go(6, { index: Number(g.lesson!.slice(2)) })}>
            Practice endgame again
          </button>
        )}
        {g.round && (
          <button className="btn primary" onClick={() => go(5, { mode: 'AI Tournament' })}>
            Continue tournament
          </button>
        )}
      </div>
    </section>
  )
}
function Editor({ fen, close }: { fen: string; close: () => void }) {
  const [grid, G] = useState(
      new Chess(fen)
        .board()
        .flat()
        .map((x) => (x ? (x.color === 'w' ? x.type.toUpperCase() : x.type) : '')),
    ),
    [piece, P] = useState('K'),
    [side, S] = useState(fen.includes(' w ') ? 'White' : 'Black'),
    [err, E] = useState('')
  const letters = 'KQRBNPkqrbnp',
    symbols = '♔♕♖♗♘♙♚♛♜♝♞♟'
  async function load() {
    const fen =
      Array.from({ length: 8 }, (_, i) =>
        grid
          .slice(i * 8, i * 8 + 8)
          .map((x) => x || '1')
          .join('')
          .replace(/1+/g, (s) => String(s.length)),
      ).join('/') +
      ' ' +
      (side === 'White' ? 'w' : 'b') +
      ' - - 0 1'
    try {
      await api('validate', { fen })
      go(9, { fen })
    } catch (e) {
      E(String(e))
    }
  }
  return (
    <Modal title="Position editor" close={close}>
      <div className="actions">
        {letters.split('').map((l, i) => (
          <button className={'text-2xl ' + (piece === l ? 'active' : '')} key={l} onClick={() => P(l)}>
            {symbols[i]}
          </button>
        ))}
        <button onClick={() => P('')}>Erase</button>
      </div>
      <div className="grid grid-cols-8">
        {grid.map((s, i) => (
          <button
            key={i}
            style={{
              background: (i + Math.floor(i / 8)) % 2 ? '#b88b68' : '#efdbbc',
              color: '#161616',
              aspectRatio: '1',
              fontSize: 26,
            }}
            onClick={() => G(grid.map((x, j) => (j === i ? piece : x)))}
          >
            {s ? symbols[letters.indexOf(s)] : ''}
          </button>
        ))}
      </div>
      <div className="actions">
        <Select name="To move" list={['White', 'Black']} value={side} set={S} />
        <button className="btn" onClick={() => G(grid.map(() => ''))}>
          Clear
        </button>
        <button className="btn primary" onClick={load}>
          Use position
        </button>
      </div>
      <small>Castling and en passant rights are cleared. Import FEN to set them explicitly.</small>
      {err && <p>{err}</p>}
    </Modal>
  )
}
function Chat({ fen, previous, review }: { fen: string; previous?: string; review?: Review }) {
  const { p, system } = useApp(),
    [text, T] = useState(''),
    [busy, B] = useState(false),
    [data, A] = useState<Review>(),
    [log, L] = useState(false),
    settings = p.settings
  async function send(q: string) {
    if (!q.trim() || busy) return
    T('')
    B(true)
    try {
      const b = new Chess(fen),
        mode = settings.mode,
        weak = weaknesses(p)[0],
        advanced = mode === 'Advanced',
        simple = mode === 'Beginner'
      const r = await analyze(fen, undefined, undefined, advanced ? 4 : 2, {
        depth: Math.min(24, settings.depth + (advanced ? 3 : 0)),
      })
      const candidate = b
        .moves({ verbose: true })
        .find((m) =>
          q
            .split(/[^a-zA-Z0-9=+#-]+/)
            .some((s) => s && [m.san.replace(/[+#]/g, ''), m.lan].includes(s.replace(/[+#]/g, ''))),
        )
      const comparison = candidate ? await analyze(fen, candidate.lan) : null
      const history = p.games.flatMap((g) => {
        const h = replay(g.start, g.moves).history({ verbose: true })
        return h.filter((m) => m.color === g.side)
      })
      const style = history.length
        ? 'Across ' +
          history.length +
          ' moves you played ' +
          history.filter((m) => m.captured).length +
          ' captures and gave ' +
          history.filter((m) => /[+#]/.test(m.san)).length +
          ' checks. '
        : ''
      const hint = r.hint,
        prev =
          review && previous
            ? 'The move ' +
              previous +
              ' was rated ' +
              review.label.toLowerCase() +
              '. ' +
              review.playedWhy +
              ' Stockfish preferred ' +
              review.best +
              '. ' +
              review.why
            : ''
      let threat = ''
      if (!b.inCheck()) {
        const f = fen.split(' ')
        f[1] = f[1] === 'w' ? 'b' : 'w'
        f[3] = '-'
        const opposite = new Chess(f.join(' '))
        if (!opposite.isGameOver()) {
          const reply = await analyze(opposite.fen(), undefined, undefined, 1)
          threat =
            'If you passed, ' + who(opposite.turn()) + ' could play ' + reply.best + '. ' + reply.why
        }
      } else
        threat = 'Your king is in check. Compare capturing the attacker, blocking and moving the king.'
      const memory =
        style +
        (weak
          ? 'Your reviews show ' +
            weak[1] +
            ' missed ' +
            weak[0].toLowerCase() +
            ' opportunities. Revisit them in the mistake notebook.'
          : 'Finish a game to start tracking recurring mistakes.')
      const facts = [
        r.best + ' is Stockfish’s first choice. ' + r.why,
        r.overview,
        threat,
        hint,
        memory,
        prev,
        advanced
          ? 'At depth ' +
            r.lines[0].depth +
            ': ' +
            r.lines.map((l) => score(l) + ' ' + l.san).join(' · ')
          : simple
            ? 'Look for checks and captures before moving.'
            : 'One continuation is ' + r.lines[0].san.split(' ').slice(0, 6).join(' ') + '.',
      ]
      const lower = q.toLowerCase()
      let indices = /hint|clue/.test(lower)
        ? [3]
        : /threat|opponent|danger/.test(lower)
          ? [2, 1]
          : /my (style|weak|mistake)|improve/.test(lower)
            ? [4, 1]
            : /center|position|advantage|weak square/.test(lower)
              ? [1, 0]
              : /last|previous|played/.test(lower) && prev
                ? [5, 0]
                : [0, 6, ...(simple ? [] : [1])]
      const guide = settings.socratic && !/reveal|solution/.test(lower)
      if (settings.model && !guide && system.models.includes(settings.model)) {
        const v = await api('coach', { model: settings.model, question: q, options: facts })
        if (v.indices.some((i: number) => facts[i])) indices = v.indices
      }
      const a =
        comparison && !guide
          ? candidate!.san +
            ' · ' +
            comparison.label +
            '. ' +
            comparison.playedWhy +
            ' ' +
            (comparison.loss > 0 ? lossText(comparison) + '. ' + facts[0] : '') +
            ' Line: ' +
            comparison.actual.san
          : guide
            ? hint +
              ' Which reply would you expect? Check the opponent’s forcing moves before you decide.'
            : indices
                .map((i) => facts[i])
                .filter(Boolean)
                .join(' ')
      if (comparison && !guide) A(comparison)
      else if (!guide && indices.includes(0)) A(r)
      else A(undefined)
      edit((x) => {
        x.chats.push({ fen, q, a })
      })
    } catch (e) {
      toast(String(e))
    } finally {
      B(false)
    }
  }
  return (
    <section className="panel stack">
      <div className="row">
        <h2>Position coach</h2>
        <button className="link" onClick={() => L(!log)}>
          {log ? 'This position' : 'All chats'}
        </button>
      </div>
      <div className="actions">
        <Select
          name=""
          value={settings.mode}
          list={['Beginner', 'Intermediate', 'Advanced']}
          set={(m) =>
            edit((x) => {
              x.settings.mode = m
            })
          }
        />
        <label>
          <input
            type="checkbox"
            checked={settings.socratic}
            onChange={() =>
              edit((x) => {
                x.settings.socratic = !settings.socratic
              })
            }
          />{' '}
          Socratic
        </label>
      </div>
      <small>
        {settings.model && system.models.includes(settings.model)
          ? settings.model + ' · guided fact selection'
          : 'Stockfish · local rule-based coach'}
      </small>
      <div className="stack max-h-80 overflow-auto">
        {p.chats
          .filter((x) => log || x.fen === fen)
          .slice()
          .reverse()
          .map((x, i) => (
            <div key={i}>
              <h3>{x.q}</h3>
              <p className="mt-2">{x.a}</p>
            </div>
          ))}
      </div>
      {data && settings.mode === 'Advanced' && <Lines lines={data.lines} />}
      <div className="actions">
        {['Hint', 'Threats', 'Best move', 'My weaknesses', ...(review ? ['Last move'] : [])].map((s) => (
          <button key={s} className="btn" disabled={busy} onClick={() => send(s)}>
            {s}
          </button>
        ))}
      </div>
      <form
        className="stack"
        onSubmit={(e) => {
          e.preventDefault()
          send(text)
        }}
      >
        <input
          maxLength={500}
          placeholder="Ask about a move, e.g. Why Nf3?"
          value={text}
          onChange={(e) => T(e.target.value)}
        />
        <button className="btn primary" disabled={busy}>
          {busy ? 'Checking position…' : 'Ask coach'}
        </button>
      </form>
    </section>
  )
}
export default function ReviewPage() {
  const { page } = useApp()
  if (page === 11) return <Library />
  return <Workspace />
}
function Workspace() {
  const { p, args, page } = useApp(),
    g =
      p.games.find((x) => x.id === args.id) ||
      (!Object.keys(args).length && page === 9 ? p.games.at(-1) : undefined),
    master = masters[args.master],
    coach = page === 2
  const fallback = coach && p.live ? p.live : undefined,
    draft = p.draft
  const start = g?.start || args.fen || fallback?.start || (master ? START : draft?.fen || START)
  const base =
    g?.moves ||
    fallback?.moves ||
    (master ? masterHist[args.master].map((m) => m.lan) : args.fen ? [] : draft?.moves || [])
  const [branch, U] = useState<string[]>(),
    moves = branch || base,
    [i, J] = useState<number>(args.ply ?? (master ? 0 : moves.length)),
    [editor, E] = useState(!!args.edit),
    [data, A] = useState<Review>(),
    [busy, B] = useState(false),
    [arrows, H] = useState(true),
    ctrl = useRef<AbortController | null>(null)
  const b = replay(start, moves, i),
    fen = b.fen(),
    san = replay(start, moves).history(),
    r = (!branch && g?.reviews[i - 1]) || undefined
  useEffect(() => {
    A(undefined)
    B(false)
    return () => ctrl.current?.abort()
  }, [fen])
  function variation(m: string) {
    const list = [...moves.slice(0, i), m]
    U(list)
    J(i + 1)
    if (!g && !master && !fallback)
      edit((x) => {
        x.draft = { fen: start, moves: list }
      })
  }
  async function evaluate() {
    const request = (ctrl.current = new AbortController())
    B(true)
    try {
      const result = await analyze(fen, undefined, request.signal)
      if (!request.signal.aborted) A(result)
    } catch (e) {
      if (!request.signal.aborted) toast(String(e))
    } finally {
      if (request === ctrl.current) B(false)
    }
  }
  const material = b
    .board()
    .flat()
    .reduce(
      (s, x) =>
        x ? s + { p: 1, n: 3, b: 3, r: 5, q: 9, k: 0 }[x.type] * (x.color === 'w' ? 1 : -1) : s,
      0,
    )
  const chart =
    g?.reviews.map((r, j) => ({ ply: j + 1, White: Math.min(10, Math.max(-10, r.actual.cp / 100)) })) ||
    []
  return (
    <div className="stack">
      <div className="actions">
        {args.game && (
          <button className="btn" onClick={() => go(1)}>
            Return to game
          </button>
        )}
        <button className="btn" onClick={() => go(11)}>
          Library & import
        </button>
        <button
          className="btn"
          onClick={() => {
            edit((x) => {
              delete x.draft
            })
            go(page, { fen: START, reset: Date.now() })
          }}
        >
          New board
        </button>
        <button className="btn" onClick={() => E(true)}>
          Position editor
        </button>
        <button className="btn" onClick={() => download('position.fen', fen)}>
          Export FEN
        </button>
        <button
          className="btn"
          onClick={() => go(1, { fen, side: who(b.turn()), lesson: 'custom', name: 'Custom position' })}
          disabled={b.isGameOver()}
        >
          Play AI
        </button>
        {!coach && (
          <button className="btn" onClick={() => go(2, g && !branch ? { id: g.id, ply: i } : { fen })}>
            Ask coach
          </button>
        )}
      </div>
      {editor && <Editor fen={fen} close={() => E(false)} />}
      {master && <h2>{master.name}</h2>}
      <div className="split">
        <div className="stack">
          <Board
            fen={fen}
            onMove={!b.isGameOver() ? variation : undefined}
            last={moves[i - 1]}
            cp={data?.lines[0].cp ?? r?.actual.cp}
            arrow={
              arrows
                ? data?.lines[0].pv[0] || (!branch ? g?.reviews[i]?.lines[0].pv[0] : undefined)
                : undefined
            }
          />
          <div className="row small">
            <span>
              Material ·{' '}
              {material ? (material > 0 ? 'White' : 'Black') + ' +' + Math.abs(material) : 'Even'}
            </span>
            <button onClick={() => H(!arrows)}>{arrows ? 'Hide' : 'Show'} best-move arrows</button>
          </div>
          {chart.length > 0 && (
            <div className="panel">
              <h4>White evaluation · ±10 pawns</h4>
              <div className="h-36">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart
                    data={chart}
                    onClick={(s) => {
                      if (s.activeTooltipIndex != null) {
                        U(undefined)
                        J(+s.activeTooltipIndex + 1)
                      }
                    }}
                  >
                    <YAxis width={30} domain={[-10, 10]} />
                    <ReferenceLine y={0} stroke="#9299a4" />
                    <Tooltip labelFormatter={(l) => 'Ply ' + (Number(l) + 1)} />
                    <Area
                      dataKey="White"
                      type="linear"
                      stroke="#efbf69"
                      fill="#efbf69"
                      isAnimationActive={false}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            </div>
          )}
        </div>
        <div className="stack">
          {g && !coach && (
            <section className="panel stack">
              <div className="row">
                <h2>
                  {g.reason} · {g.result}
                </h2>
                <button
                  className="link"
                  onClick={() =>
                    document.getElementById('report')?.scrollIntoView({ behavior: 'smooth' })
                  }
                >
                  Full report
                </button>
              </div>
              {g.reviews.length < g.moves.length && (
                <small>
                  Reviewed {g.reviews.length} of {g.moves.length} half-moves
                </small>
              )}
            </section>
          )}
          {coach && b.isGameOver() && (
            <section className="panel">
              <p>Game over. Select an earlier move to discuss the position.</p>
            </section>
          )}
          {coach && !b.isGameOver() && <Chat key={fen} fen={fen} previous={san[i - 1]} review={r} />}
          <section className="panel stack">
            <h2>{branch ? 'What if' : 'Move history'}</h2>
            <Moves moves={san} i={i} jump={J} />
            {branch && (
              <button
                className="btn"
                onClick={() => {
                  U(undefined)
                  J(Math.min(i, base.length))
                }}
              >
                Return to main line
              </button>
            )}
            {!branch && <small>Play a move on the board to explore an alternative.</small>}
            {r && (
              <>
                <h3 className="gold">
                  {san[i - 1]} · {r.label} · {lossText(r)}
                </h3>
                <p>{r.playedWhy}</p>
                {r.best !== san[i - 1] && (
                  <p>
                    Preferred {r.best}. {r.why}
                  </p>
                )}
                {r.loss > 40 && (
                  <p>
                    After {san[i - 1]} · {r.actual.san}
                  </p>
                )}
                <Lines lines={r.lines} />
                <button
                  className="btn"
                  onClick={() => {
                    J(i - 1)
                    H(true)
                  }}
                >
                  View before move
                </button>
              </>
            )}
            {!coach &&
              (b.isGameOver() ? (
                <p>{b.isCheckmate() ? 'Checkmate' : 'Draw'}</p>
              ) : (
                <button className="btn primary" onClick={busy ? () => ctrl.current?.abort() : evaluate}>
                  {busy ? 'Cancel search' : 'Analyze position'}
                </button>
              ))}
            {data && (
              <>
                <p>
                  {data.best} · {data.why}
                </p>
                <p>{data.overview}</p>
                {data.table && (
                  <p>
                    Syzygy · {data.table} for {who(b.turn())}
                  </p>
                )}
                <Lines lines={data.lines} />
              </>
            )}
          </section>
        </div>
      </div>
      {g && !coach && (
        <div id="report">
          <Report
            g={g}
            jump={(n) => {
              U(undefined)
              J(n)
              window.scrollTo({ top: 0, behavior: 'smooth' })
            }}
          />
        </div>
      )}
    </div>
  )
}

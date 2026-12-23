import { useState } from 'react'
import { Chess } from 'chess.js'
import { Heart, ArrowRight, Star, Trash2 } from 'lucide-react'
import { openings } from './openings'
import { endings, strategy } from './lessons'
import { replay, START, mastery, record, recommended, type Rep } from './core'
import { edit, go, toast, useApp } from './store'
import { Board, Back, Progress, Select, who } from './ui'
export default function Learn() {
  const { page, args, p } = useApp(),
    [q, Q] = useState(''),
    [side, S] = useState('White'),
    [filter, F] = useState('All')
  const data = page === 4 ? strategy : page === 6 ? endings : openings
  if (args.index != null) return page === 4 ? <Concept /> : page === 6 ? <Ending /> : <Opening />
  if (page === 8 && args.rep != null) return <Tree />
  const rec = recommended(p),
    key = page === 3 ? 'o:' : page === 4 ? 's:' : 'e:'
  const unknown = p.games
    .filter((g) => g.start === START && g.moves.length > 3)
    .map((g) => {
      let seq = replay(g.start, g.moves).history().slice(0, 14),
        n = Math.max(
          0,
          ...p.rep
            .filter((o) => o.side === g.side)
            .flatMap((o) =>
              o.lines.map((line) => {
                let j = 0
                while (j < line.length && line[j] === seq[j]) j++
                return j
              }),
            ),
        )
      return { g, seq, n }
    })
    .filter((x) => x.n < x.seq.length)
  return (
    <div className="stack">
      {(page === 8 || page === 3) && (
        <section className="panel row">
          <div>
            <h4>Suggested opening</h4>
            <h2 className="my-2">{openings[rec].name}</h2>
            <p>{openings[rec].plan}</p>
          </div>
          <button className="btn primary" onClick={() => go(3, { index: rec })}>
            Study <ArrowRight size={16} />
          </button>
        </section>
      )}
      {page === 8 ? (
        <>
          <div className="actions">
            <Select name="Repertoire for" list={['White', 'Black']} value={side} set={S} />
            <button className="btn" onClick={() => go(3)}>
              Add from academy
            </button>
            <button className="btn" onClick={() => go(8, { rep: -1, side })}>
              New opening
            </button>
          </div>
          <section className="panel stack">
            <h2>{side} repertoire</h2>
            {!p.rep.some((r) => who(r.side) === side) && (
              <p>Save a line from the Opening Academy or enter your own moves.</p>
            )}
            {p.rep
              .map((r, i) => ({ r, i }))
              .filter((x) => who(x.r.side) === side)
              .sort((a, b) => +b.r.favorite - +a.r.favorite)
              .map(({ r, i }) => (
                <button className="listitem" key={i} onClick={() => go(8, { rep: i })}>
                  {r.favorite && <Star className="gold" />}
                  {r.name}
                  <small>
                    {r.lines.length} lines · {mastery(p, 'r:' + r.side + r.name)}% mastered
                  </small>
                </button>
              ))}
          </section>
          <section className="panel stack">
            <h2>Outside your repertoire</h2>
            {!unknown.length && <p>No unfamiliar game positions yet.</p>}
            {unknown.map(({ g, seq, n }) => (
              <button key={g.id} className="listitem" onClick={() => go(9, { id: g.id, ply: n + 1 })}>
                {g.name} · {g.date}
                <small>
                  New at ply {n + 1} · {seq[n]}
                </small>
              </button>
            ))}
          </section>
        </>
      ) : (
        <>
          <div className="row">
            <input
              className="max-w-md"
              value={q}
              placeholder="Search lessons…"
              onChange={(e) => Q(e.target.value)}
            />
            <Select
              name=""
              value={filter}
              set={F}
              list={[
                'All',
                'Due for review',
                'In progress',
                'Mastered',
                ...(page === 4 ? ['Fundamentals', 'Tactics', 'Positional chess'] : []),
              ]}
            />
          </div>
          <div className="gridcards">
            {data.map((o, i) => {
              const progress = mastery(p, key + i),
                r = p.records[key + i],
                group = page === 4 ? strategy[i].group : page === 6 ? endings[i].goal : 'Opening'
              if (
                !o.name.toLowerCase().includes(q.toLowerCase()) ||
                !(
                  filter === 'All' ||
                  filter === group ||
                  (filter === 'Due for review' && r?.due <= Date.now()) ||
                  (filter === 'In progress' && r && progress < 100) ||
                  (filter === 'Mastered' && progress === 100)
                )
              )
                return null
              return (
                <button
                  key={i}
                  className="panel stack text-left items-stretch justify-start hover:border-amber-400/50"
                  onClick={() => go(page, { index: i })}
                >
                  <h4 className="gold">
                    {group} · {i + 1}
                  </h4>
                  <h2>{o.name}</h2>
                  <p className="grow">{o.plan}</p>
                  <Progress value={progress} />
                  <small>
                    {progress}% mastery{' '}
                    {r &&
                      ' · ' +
                        (r.due <= Date.now()
                          ? 'Review due'
                          : 'Review ' + new Date(r.due).toLocaleDateString())}
                  </small>
                </button>
              )
            })}
          </div>
        </>
      )}
    </div>
  )
}
function Concept() {
  const {
      p,
      args: { index: i },
    } = useApp(),
    s = strategy[i],
    key = 's:' + i,
    [done, D] = useState(false),
    [help, H] = useState(false),
    [miss, M] = useState(false)
  const b = new Chess(s.fen),
    m = b.move(s.move)
  function move(u: string) {
    if (m.lan === u) {
      D(true)
      edit((x) => record(x, key, !miss && !help))
    } else {
      M(true)
      toast('Try again. Follow the lesson objective.')
    }
  }
  return (
    <>
      <Back page={4} />
      <div className="split">
        <Board
          fen={done ? b.fen() : s.fen}
          arrow={help && !done ? m.lan : undefined}
          last={done ? m.lan : undefined}
          onMove={done ? undefined : move}
        />
        <section className="panel stack">
          <h4>
            {s.group} · {i + 1} / {strategy.length}
          </h4>
          <h2>{s.name}</h2>
          <p>{s.plan}</p>
          <small>
            Find the illustrative move. This exercise tests a concept, not the engine’s top choice.
          </small>
          {done ? (
            <>
              <h3 className="mint">{s.move} · Objective reached</h3>
              <button
                className="btn primary"
                onClick={() => go(4, { index: (i + 1) % strategy.length })}
              >
                Next concept
              </button>
              <button
                className="btn"
                onClick={() => {
                  D(false)
                  M(false)
                  H(false)
                }}
              >
                Practice again
              </button>
            </>
          ) : (
            <button className="btn" onClick={() => H(true)}>
              Show move
            </button>
          )}
          <button className="btn" onClick={() => go(2, { fen: done ? b.fen() : s.fen })}>
            Ask coach
          </button>
          <small>{mastery(p, key)}% mastery · Four unassisted solves for mastery</small>
        </section>
      </div>
    </>
  )
}
function Ending() {
  const {
      p,
      args: { index: i },
    } = useApp(),
    e = endings[i]
  return (
    <>
      <Back page={6} />
      <div className="split">
        <Board fen={e.fen} />
        <section className="panel stack">
          <h4>Endgame challenge · {e.goal}</h4>
          <h2>{e.name}</h2>
          <p>{e.plan}</p>
          <button className="btn primary" onClick={() => go(1, { ...e, lesson: 'e:' + i, level: 8 })}>
            Practice against Stockfish
          </button>
          <button className="btn" onClick={() => go(9, { fen: e.fen })}>
            Explore position
          </button>
          <small>{mastery(p, 'e:' + i)}% mastery · Reach the goal four times in a row</small>
        </section>
      </div>
    </>
  )
}
function reason(b: Chess, move: string) {
  const m = b.move(move),
    piece = { p: 'pawn', n: 'knight', b: 'bishop', r: 'rook', q: 'queen', k: 'king' }[m.piece]
  if (m.isKingsideCastle() || m.isQueensideCastle())
    return 'Castle to improve king safety and bring a rook toward the center.'

  const center = ['e4', 'e5', 'd4', 'd5'].filter((s) => b.attackers(s as any, m.color).includes(m.to))
  return (
    who(m.color) +
    ' ' +
    (m.captured ? 'captures' : 'places a ' + piece) +
    ' on ' +
    m.to +
    '. ' +
    (b.inCheck()
      ? 'This gives check.'
      : center.length
        ? 'The ' + piece + ' now covers ' + center.join(' and ') + '.'
        : m.piece === 'p'
          ? 'Check the diagonals and squares this pawn leaves behind.'
          : 'Compare the new lines of attack with the previous square.')
  )
}
function Opening() {
  const { p, page, args } = useApp(),
    i = args.index,
    rep: Rep | undefined = p.rep[args.rep],
    o = openings[i] || openings[0],
    lines = rep?.lines || o.lines,
    name = rep?.name || o.name,
    key = rep ? 'r:' + rep.side + name : 'o:' + i
  const [line, L] = useState<number>(args.line || 0),
    [ply, J] = useState(0),
    [test, T] = useState(!!args.test),
    [side, S] = useState(rep ? who(rep.side) : 'White'),
    [hint, H] = useState(false),
    [miss, M] = useState(false)
  const seq: string[] = lines[line],
    done = ply >= seq.length,
    b = replay(START, seq, ply),
    expected = done ? null : new Chess(b.fen()).move(seq[ply]),
    last = b.history({ verbose: true }).at(-1)
  function reset(t: boolean, idx = line, color = side) {
    T(t)
    L(idx)
    J(t && color === 'Black' ? 1 : 0)
    H(false)
    M(false)
  }
  function move(u: string) {
    if (u !== expected?.lan) {
      toast('Try another move in this line.')
      M(true)
      return
    }
    const next = Math.min(seq.length, ply + (test ? 2 : 1))
    J(next)
    H(false)
    if (next === seq.length && test) edit((x) => record(x, key, !miss))
  }
  function add() {
    edit((x) => {
      const c = side === 'White' ? 'w' : 'b'
      if (!x.rep.some((r) => r.name === name && r.side === c))
        x.rep.push({ name, side: c, lines, favorite: true })
    })
    toast('Saved to your ' + side + ' repertoire')
  }
  return (
    <>
      <Back page={page} args={rep ? { rep: args.rep } : {}} />
      <div className="split">
        <Board
          fen={b.fen()}
          last={last?.lan}
          onMove={done ? undefined : move}
          arrow={!test || hint ? expected?.lan : undefined}
          side={side === 'White' ? 'w' : 'b'}
        />
        <section className="panel stack">
          <h4>
            {test ? 'Recall practice' : 'Guided lesson'} · {mastery(p, key)}% mastery
          </h4>
          <h2>{name}</h2>
          <div className="actions">
            {seq &&
              lines.map((_, j) => (
                <button
                  key={j}
                  className={'btn ' + (j === line ? 'primary' : '')}
                  onClick={() => reset(test, j)}
                >
                  {j ? 'Variation ' + j : 'Main line'}
                </button>
              ))}
          </div>
          <p>{seq.slice(0, ply).join(' ') || 'Starting position'}</p>
          {done ? (
            <h3 className="mint">
              {test && !miss
                ? 'Line recalled'
                : test
                  ? 'Line complete · Try again without hints'
                  : 'Line complete'}
            </h3>
          ) : test && !hint ? (
            <h3>Find {side}’s next move</h3>
          ) : (
            <>
              <h3 className="gold">Play {seq[ply]}</h3>
              <p>{reason(new Chess(b.fen()), seq[ply])}</p>
            </>
          )}
          {!rep && (
            <>
              <p>{o.plan}</p>
              <details>
                <summary className="gold cursor-pointer">Counterplay & pitfalls</summary>
                <p className="mt-2">{o.risk}</p>
              </details>
            </>
          )}
          <div className="actions">
            {!rep && (
              <Select
                name=""
                list={['White', 'Black']}
                value={side}
                set={(v) => {
                  S(v)
                  reset(test, line, v)
                }}
              />
            )}
            {!test && (
              <button className="btn" onClick={() => J(Math.max(0, ply - 1))}>
                Previous
              </button>
            )}
            {!test && !done && (
              <button className="btn" onClick={() => J(ply + 1)}>
                Next move
              </button>
            )}
            {test && !done && (
              <button
                className="btn"
                onClick={() => {
                  H(true)
                  M(true)
                }}
              >
                Hint
              </button>
            )}
            <button
              className="btn primary"
              onClick={() => reset(true, Math.floor(Math.random() * lines.length))}
            >
              {test ? 'New test' : done ? 'Test recall to earn mastery' : 'Test recall'}
            </button>
            {test && (
              <button className="btn" onClick={() => reset(false)}>
                Study
              </button>
            )}
          </div>
          <button
            className="btn"
            onClick={() =>
              go(1, { fen: b.fen(), side, name, lesson: 'practice:' + key, plan: rep ? '' : o.plan })
            }
          >
            Play from here
          </button>
          {!rep && (
            <button className="btn" onClick={add}>
              <Heart size={16} />
              Save for {side}
            </button>
          )}
        </section>
      </div>
    </>
  )
}
function Tree() {
  const { p, args } = useApp(),
    i = args.rep,
    r = p.rep[i],
    [line, L] = useState<string[]>([]),
    [name, N] = useState(r?.name || ''),
    b = replay(START, line)
  const branches = [
    ...new Set(
      r?.lines
        .filter((l) => line.every((m, j) => l[j] === m))
        .map((l) => l[line.length])
        .filter(Boolean),
    ),
  ]
  function save() {
    if (!name.trim() || !line.length) return toast('Name the opening and enter at least one move.')
    if ((r?.side === 'b' || args.side === 'Black') && line.length < 2)
      return toast('Add a Black response first.')
    if (!r && p.rep.some((o) => o.name === name.trim() && who(o.side) === args.side))
      return toast('That opening already exists.')
    edit((x) => {
      if (r) {
        if (!r.lines.some((l) => l.join() === line.join())) x.rep[i].lines.push(line)
      } else
        x.rep.push({
          name: name.trim(),
          lines: [line],
          side: args.side === 'Black' ? 'b' : 'w',
          favorite: false,
        })
    })
    toast('Line saved')
    if (!r) go(8, { rep: p.rep.length })
  }
  return (
    <>
      <Back page={8} />
      <div className="split">
        <Board
          fen={b.fen()}
          onMove={(m) => L([...line, b.move(m).san])}
          side={r?.side || (args.side === 'Black' ? 'b' : 'w')}
        />
        <section className="panel stack">
          {r ? (
            <div className="row">
              <h2>{r.name}</h2>
              <button
                onClick={() =>
                  edit((x) => {
                    x.rep[i].favorite = !r.favorite
                  })
                }
              >
                <Star fill={r.favorite ? 'currentColor' : 'none'} />
              </button>
            </div>
          ) : (
            <input value={name} onChange={(e) => N(e.target.value)} placeholder="Opening name" />
          )}
          <div className="actions">
            <button className="btn" onClick={() => L([])}>
              Start
            </button>
            {line.map((m, j) => (
              <button key={j} onClick={() => L(line.slice(0, j + 1))}>
                {m}
              </button>
            ))}
          </div>
          <p>Saved continuations</p>
          <div className="actions">
            {branches.map((m) => (
              <button className="btn" key={m} onClick={() => L([...line, m])}>
                {m}
              </button>
            ))}
            {!branches.length && <small>Play moves on the board to extend the tree.</small>}
          </div>
          <button className="btn primary" onClick={save}>
            Save variation
          </button>
          {r?.lines.map((l, j) => (
            <div key={j} className="row">
              <button onClick={() => L(l)}>{l.join(' ')}</button>
              <button className="link" onClick={() => go(8, { rep: i, index: -1, line: j, test: true })}>
                Recall
              </button>
              <button
                aria-label="Delete line"
                onClick={() => {
                  if (confirm('Remove this line?')) {
                    edit((x) => {
                      x.rep[i].lines.splice(j, 1)
                      if (r.lines.length === 1) x.rep.splice(i, 1)
                    })
                    go(8)
                  }
                }}
              >
                <Trash2 size={16} />
              </button>
            </div>
          ))}
        </section>
      </div>
    </>
  )
}

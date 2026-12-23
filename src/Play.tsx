import { useState, useEffect, useRef, useMemo } from 'react'
import { type Color } from 'chess.js'
import { Flag, Undo2, Lightbulb, Bot, Swords } from 'lucide-react'
import { go, edit, api, config, analyze, useApp, finish, get } from './store'
import {
  day,
  uid,
  levels,
  styles,
  ratings,
  replay,
  clock,
  turn,
  START,
  type Game,
  identify,
} from './core'
import { Board, Moves, Select, who, tone, Modal } from './ui'
function fmt(s: number) {
  return Math.floor(Math.max(0, s) / 60) + ':' + String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')
}
const names = levels.map((l, i) => i + 1 + '. ' + l + (i < 9 ? ' · ~' + ratings[i] : ''))
const controls = ['Untimed', '1 + 0', '3 + 2', '5 + 0', '10 + 0', '15 + 10', '30 + 0', '60 + 0']
export default function Play() {
  const { p, args } = useApp()
  const [level, L] = useState(args.level || 5),
    [side, S] = useState(args.side || 'White'),
    [style, Y] = useState(args.style ?? p.settings.style),
    [time, T] = useState('Untimed'),
    [confirm, C] = useState(false)
  if (p.live && !args.fen && !args.round) return <Match key={p.live.id} g={p.live} />
  const start = args.fen || START
  function begin() {
    const [minutes, inc] = time === 'Untimed' ? [0, 0] : time.split(' + ').map(Number)
    const game: Game = {
      id: uid(),
      name: args.name || levels[level - 1],
      date: day(),
      side: side === 'Random' ? (Math.random() < 0.5 ? 'w' : 'b') : side === 'White' ? 'w' : 'b',
      moves: [],
      times: [],
      start,
      minutes,
      inc,
      level,
      style,
      result: '*',
      reason: '',
      reviews: [],
      lesson: args.lesson,
      goal: args.goal,
      round: args.round,
    }
    edit((x) => {
      x.live = game
    })
    go(1)
  }
  return (
    <div className="split">
      <Board fen={start} side={side === 'Black' ? 'b' : 'w'} />
      <section className="panel stack">
        <h2>
          <Swords className="gold" />
          {args.name || 'New game'}
        </h2>
        {args.plan && <p>{args.plan}</p>}
        {args.goal && <span className="gold">Goal · {args.goal}</span>}
        <Select
          name="Play as"
          list={args.lesson ? [side] : ['White', 'Black', 'Random']}
          value={side}
          set={S}
        />
        <Select
          name="Difficulty"
          list={names}
          value={names[level - 1]}
          set={(n) => L(names.indexOf(n) + 1)}
        />
        <Select
          name="Personality"
          list={args.round ? [styles[style]] : styles}
          value={styles[style]}
          set={(n) => Y(styles.indexOf(n))}
        />
        <Select name="Time control · minutes + seconds" list={controls} value={time} set={T} />
        <button className="btn primary" onClick={() => (p.live ? C(true) : begin())}>
          Start game
        </button>
        <p className="small">
          Local training targets are approximate. Level 10 uses Stockfish at full skill with a search
          time budget.
        </p>
        {!args.round && (
          <button className="btn" onClick={() => go(5, { mode: 'AI Tournament' })}>
            AI Tournament
          </button>
        )}
        {p.live && (
          <button className="btn" onClick={() => go(1)}>
            Resume current game
          </button>
        )}
        {confirm && (
          <Modal title="Replace current game?" close={() => C(false)}>
            <p>Your unfinished game will be discarded.</p>
            <button className="btn" onClick={begin}>
              Replace and play
            </button>
          </Modal>
        )}
      </section>
    </div>
  )
}
function Match({ g }: { g: Game }) {
  const b = useMemo(() => replay(g.start, g.moves), [g.id, g.moves.join()]),
    n = g.moves.length,
    [view, V] = useState<number>(),
    [resign, R] = useState(false),
    [hint, H] = useState(''),
    [retry, B] = useState(0),
    [error, E] = useState(''),
    [elapsed, D] = useState(0),
    started = useRef(performance.now())
  const i = view ?? n,
    shown = useMemo(() => replay(g.start, g.moves, i), [g.id, i, g.moves.join()]),
    mine = b.turn() === g.side,
    other = g.side === 'w' ? 'b' : 'w',
    oppWin = g.side === 'w' ? '0-1' : '1-0',
    opening = identify(b.history())
  function end(result: string, why: string) {
    if (get().p.live?.id === g.id) finish(g, result, why)
  }
  function move(m: string) {
    if (get().p.live?.moves.length !== n || !b.moves({ verbose: true }).some((x) => x.lan === m)) return
    const t = (performance.now() - started.current) / 1000
    if (g.minutes && clock(g, b.turn()) <= t) return
    V(undefined)
    H('')
    D(0)
    edit((p) => {
      p.live!.spent = 0
      p.live!.times.push(t)
      p.live!.moves.push(m)
    })
  }
  useEffect(() => {
    started.current = performance.now() - (g.spent || 0) * 1000
    if (b.isGameOver()) {
      end(
        b.isCheckmate() ? (b.turn() === 'w' ? '0-1' : '1-0') : '1/2-1/2',
        b.isCheckmate()
          ? 'Checkmate'
          : b.isStalemate()
            ? 'Stalemate'
            : b.isThreefoldRepetition()
              ? 'Threefold repetition'
              : b.isInsufficientMaterial()
                ? 'Insufficient material'
                : 'Fifty-move rule',
      )
      return
    }
    const ctrl = new AbortController()
    if (!mine) {
      E('')
      api(
        'bot',
        {
          ...config(),
          fen: g.start,
          history: g.moves,
          level: g.level,
          style: g.style,
          seconds: g.minutes ? Math.max(0.05, Math.min(8, clock(g, other) / 15)) : 8,
        },
        ctrl.signal,
      )
        .then((v) => {
          if (!ctrl.signal.aborted) {
            move(v.move)
            tone()
          }
        })
        .catch((e) => {
          if (!ctrl.signal.aborted) E(String(e))
        })
    }
    if (!g.minutes) return () => ctrl.abort()
    const id = setInterval(() => {
      let t = (performance.now() - started.current) / 1000
      D(t)
      if (g.minutes && clock(g, b.turn()) <= t) {
        const pieces = b
          .board()
          .flat()
          .filter((x) => x && x.color !== b.turn())
        end(
          pieces.length === 1 ? '1/2-1/2' : mine ? oppWin : oppWin === '1-0' ? '0-1' : '1-0',
          'Time expired',
        )
      }
    }, 250)
    return () => {
      ctrl.abort()
      clearInterval(id)
      const live = get().p.live
      if (live?.id === g.id && live.moves.length === n)
        edit((p) => {
          p.live!.spent = (performance.now() - started.current) / 1000
        })
    }
  }, [n, retry])
  function undo() {
    let keep = n - 1
    if (turn(g, keep) !== g.side) keep--
    if (keep < 0) return
    edit((p) => {
      p.live!.spent = 0
      p.live!.moves.splice(keep)
      p.live!.times.splice(keep)
    })
    V(undefined)
    H('')
    D(0)
  }
  function player(c: Color) {
    return (
      <div className="row py-2">
        <h3>
          {c === g.side ? 'You' : levels[g.level - 1]} <small>· {who(c)}</small>
        </h3>
        <span className={c === b.turn() ? 'gold' : ''}>
          {g.minutes ? fmt(clock(g, c) - (c === b.turn() ? elapsed : 0)) : '∞'}
        </span>
      </div>
    )
  }
  return (
    <div className="split">
      <div className="playboard">
        {player(other)}
        <Board
          fen={shown.fen()}
          side={g.side}
          last={g.moves[i - 1]}
          onMove={mine && i === n ? move : undefined}
        />
        {player(g.side)}
      </div>
      <section className="panel stack">
        <h2>{g.name}</h2>
        <p>
          {styles[g.style]} · Level {g.level}
        </p>
        <h3 className="gold">
          {i !== n
            ? 'Reviewing move ' + i
            : mine
              ? b.inCheck()
                ? 'Check · Your move'
                : 'Your move'
              : error
                ? 'Engine paused'
                : 'Stockfish is thinking…'}
        </h3>
        {error && (
          <button className="btn" onClick={() => B(retry + 1)}>
            {error} · Retry
          </button>
        )}
        {opening.n >= 3 && g.start === START && (
          <small>
            {opening.name} · {opening.n} known plies
          </small>
        )}
        <Moves moves={b.history()} i={i} jump={V} />
        {i !== n && (
          <button className="btn" onClick={() => V(undefined)}>
            Return to game
          </button>
        )}
        <div className="actions">
          <button
            className="btn"
            disabled={!mine || i !== n}
            onClick={async () => {
              try {
                H('Analyzing…')
                const r = await analyze(b.fen())
                if (get().p.live?.moves.length === n) H(r.hint)
              } catch (e) {
                H(String(e))
              }
            }}
          >
            <Lightbulb size={17} />
            Hint
          </button>
          <button
            className="btn"
            disabled={!g.moves.some((_, j) => turn(g, j) === g.side)}
            onClick={undo}
          >
            <Undo2 size={17} />
            Undo
          </button>
          <button className="btn" onClick={() => R(true)}>
            <Flag size={16} />
            Resign
          </button>
        </div>
        {hint && <p>{hint}</p>}
        <button className="btn" onClick={() => go(2, { fen: shown.fen(), game: true })}>
          <Bot /> Ask coach
        </button>
        <button className="btn" onClick={() => go(11)}>
          Save & leave
        </button>
        <small>Moves save automatically. Clocks pause when you leave this page.</small>
        {resign && (
          <Modal title="Resign game?" close={() => R(false)}>
            <button className="btn primary" onClick={() => end(oppWin, 'Resignation')}>
              Confirm resignation
            </button>
          </Modal>
        )}
      </section>
    </div>
  )
}

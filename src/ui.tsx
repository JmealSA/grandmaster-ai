import { useLayoutEffect, useRef, useState, type ReactNode } from 'react'
import { Chessground } from '@lichess-org/chessground'
import type { Api } from '@lichess-org/chessground/api'
import { Chess, type Color } from 'chess.js'
import {
  ChevronLeft,
  ChevronRight,
  ChevronsLeft,
  ChevronsRight,
  X,
  ArrowLeft,
  ArrowDownUp,
} from 'lucide-react'
import { useApp, get, go } from './store'
import { score, type Line } from './core'
export function tone(good = true) {
  if (!get().p.settings.sound) return
  try {
    const c = new AudioContext(),
      o = c.createOscillator(),
      g = c.createGain()
    o.type = 'sine'
    o.frequency.value = good ? 480 : 180
    o.frequency.exponentialRampToValueAtTime(good ? 230 : 85, c.currentTime + 0.09)
    g.gain.value = 0.13
    g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.13)
    o.connect(g)
    g.connect(c.destination)
    o.start()
    o.stop(c.currentTime + 0.15)
    o.onended = () => c.close()
  } catch {}
}
export const who = (c: string) => (c === 'w' ? 'White' : 'Black')
export function Board({
  fen,
  onMove,
  side = 'w',
  last,
  arrow,
  hidden = false,
  compact = false,
  cp,
  mark,
}: {
  fen: string
  onMove?: (m: string) => void
  side?: Color
  last?: string
  arrow?: string
  hidden?: boolean
  compact?: boolean
  cp?: number
  mark?: string
}) {
  const handler = useRef(onMove)
  handler.current = onMove
  const { p } = useApp(),
    ref = useRef<HTMLDivElement>(null),
    ground = useRef<Api | null>(null),
    [promote, pick] = useState(''),
    [flip, toggle] = useState(false)
  useLayoutEffect(() => {
    const api = Chessground(ref.current!, {
      coordinates: !compact && p.settings.coords,
      animation: { enabled: true, duration: 180 },
      premovable: { enabled: false },
      autoCastle: true,
      movable: { rookCastle: false },
      drawable: { enabled: !compact },
      viewOnly: compact,
    })
    ground.current = api
    return () => {
      api.destroy()
      ground.current = null
    }
  }, [compact, p.settings.coords])
  useLayoutEffect(() => {
    const b = new Chess(fen),
      color = who(b.turn()).toLowerCase() as any,
      dests = new Map()
    if (onMove)
      for (const m of b.moves({ verbose: true })) dests.set(m.from, [...(dests.get(m.from) || []), m.to])
    const pair = (s: string) => [s.slice(0, 2), s.slice(2, 4)] as any
    const api = ground.current!
    api.set({
      fen,
      orientation: who(flip ? (side === 'w' ? 'b' : 'w') : side).toLowerCase() as any,
      turnColor: color,
      check: b.inCheck(),
      lastMove: last ? pair(last) : mark ? [mark as any] : undefined,
      movable: {
        free: false,
        dests,
        color: onMove ? color : undefined,
        events: {
          after: (a, z) => {
            const m = a + z
            if (b.moves({ verbose: true }).some((x) => x.lan.startsWith(m) && x.promotion)) {
              api.set({ fen })
              pick(m)
              return
            }
            handler.current?.(m)
            tone()
            requestAnimationFrame(() => {
              if (ground.current === api && ref.current?.dataset.fen === fen)
                api.set({
                  fen,
                  turnColor: color,
                  movable: { dests, color: handler.current ? color : undefined },
                  lastMove: last ? pair(last) : undefined,
                })
            })
          },
        },
      },
    })
    api.setAutoShapes(arrow ? [{ orig: pair(arrow)[0], dest: pair(arrow)[1], brush: 'green' }] : [])
  }, [fen, side, last, mark, arrow, flip, !!onMove, compact, p.settings.coords, promote])
  return (
    <div className="boardArea">
      <div className="flex gap-2">
        {cp != null && (
          <div className="evalbar">
            <div style={{ height: 50 + 48 * Math.tanh(cp / 450) + '%' }} />
          </div>
        )}
        <div className="min-w-0 grow">
          <div
            ref={ref}
            data-fen={fen}
            className={'board ' + p.settings.board + (hidden ? ' blind' : '')}
          />
        </div>
      </div>
      {!compact && (
        <div className="row small mt-2">
          <span>{who(fen.split(' ')[1])} to move</span>
          <button onClick={() => toggle(!flip)}>
            <ArrowDownUp size={15} /> Flip board
          </button>
        </div>
      )}
      {promote && (
        <Modal title="Promote pawn" close={() => pick('')}>
          {['Queen', 'Rook', 'Bishop', 'Knight'].map((s, i) => (
            <button
              className="btn"
              key={s}
              onClick={() => {
                onMove?.(promote + 'qrbn'[i])
                pick('')
                tone()
              }}
            >
              {s}
            </button>
          ))}
        </Modal>
      )}
    </div>
  )
}
export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  return (
    <div
      className="overlay"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) close()
      }}
    >
      <section className="panel stack" role="dialog" aria-label={title}>
        <div className="row">
          <h2>{title}</h2>
          <button onClick={close} aria-label="Close">
            <X />
          </button>
        </div>
        {children}
      </section>
    </div>
  )
}
export function Select({
  name,
  value,
  list,
  set,
}: {
  name: string
  value: any
  list: (string | number)[]
  set: (v: string) => void
}) {
  return (
    <label>
      {name}
      <select value={value} onChange={(e) => set(e.target.value)}>
        {list.map((x) => (
          <option key={x}>{x}</option>
        ))}
      </select>
    </label>
  )
}
export function Back({ page, args, text = 'Back' }: { page: number; args?: any; text?: string }) {
  return (
    <button className="small mb-4" onClick={() => go(page, args)}>
      <ArrowLeft size={16} />
      {text}
    </button>
  )
}
export function Moves({ moves, i, jump }: { moves: string[]; i: number; jump: (n: number) => void }) {
  return (
    <>
      <div className="moves">
        {moves.length === 0 && <p>Moves will appear here.</p>}
        {moves.map((m, j) => (
          <span key={j}>
            {j % 2 === 0 && <small>{j / 2 + 1}.</small>}
            <button className={i === j + 1 ? 'active' : ''} onClick={() => jump(j + 1)}>
              {m}
            </button>
          </span>
        ))}
      </div>
      <div className="row">
        {[ChevronsLeft, ChevronLeft, ChevronRight, ChevronsRight].map((Icon, x) => (
          <button
            className="btn"
            title={['Start', 'Previous', 'Next', 'End'][x]}
            key={x}
            onClick={() => jump(Math.min(moves.length, Math.max(0, [0, i - 1, i + 1, moves.length][x])))}
          >
            <Icon size={17} />
          </button>
        ))}
      </div>
    </>
  )
}
export function Lines({ lines }: { lines: Line[] }) {
  return (
    <div className="stack">
      {lines.map((l) => (
        <p className="line" key={l.pv[0]}>
          <b>{score(l)}</b> {l.san} <small>· d{l.depth}</small>
        </p>
      ))}
    </div>
  )
}
export function Progress({ value }: { value: number }) {
  return (
    <div className="bar">
      <i style={{ width: value + '%' }} />
    </div>
  )
}

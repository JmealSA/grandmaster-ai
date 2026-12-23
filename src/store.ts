import { useSyncExternalStore } from 'react'
import {
  empty,
  type Profile,
  type Review,
  type Game,
  turn,
  replay,
  uid,
  day,
  record,
  rated,
  rating,
  elo,
  ratings,
  plan,
  prating,
} from './core'
export async function api(path: string, body?: unknown, signal?: AbortSignal) {
  const res = await fetch('/api/' + path, {
    method: body ? 'POST' : 'GET',
    headers: { 'Content-Type': 'application/json' },
    body: body ? JSON.stringify(body) : undefined,
    signal,
  })
  const v = await res.json()
  if (!res.ok)
    throw Error(
      typeof v.detail === 'string' ? v.detail : 'Invalid request. Check the position and settings.',
    )
  return v
}
type UI = {
  p: Profile
  page: number
  args: any
  system: any
  notice: string
  error: string
  saving: boolean
  paused: boolean
  issue: string
  ready: boolean
}
let state: UI = {
  p: empty(),
  page: 0,
  args: {},
  system: { models: [] },
  notice: '',
  error: '',
  saving: false,
  paused: false,
  issue: '',
  ready: false,
}
const subs = new Set<() => void>()
export const get = () => state
export const useApp = () =>
  useSyncExternalStore((fn) => {
    subs.add(fn)
    return () => {
      subs.delete(fn)
    }
  }, get)
export function set(v: Partial<UI>) {
  state = { ...state, ...v }
  subs.forEach((f) => f())
}
let timer: number
export function toast(notice: string) {
  set({ notice })
  clearTimeout(timer)
  timer = window.setTimeout(() => set({ notice: '' }), 4200)
}
export function go(page: number, args: any = {}) {
  set({ page, args })
  window.scrollTo(0, 0)
}
let rev = 0,
  dirty = false
export async function init() {
  try {
    const res = await api('profile')
    rev = res.rev
    set({ p: { ...empty(), ...res.data }, ready: true })
    reports()
    set({ system: await api('system') })
  } catch (e) {
    set({ error: String(e) })
  }
}
async function save() {
  if (state.saving) return
  set({ saving: true })
  try {
    while (dirty) {
      dirty = false
      rev = (await api('profile', { rev, data: state.p })).rev
    }
    set({ error: '' })
  } catch (e) {
    dirty = true
    set({ error: String(e) })
  } finally {
    set({ saving: false })
  }
}
export function edit(fn: (p: Profile) => void) {
  const p = structuredClone(state.p)
  fn(p)
  set({ p })
  dirty = true
  void save()
}
export async function replace(p?: Profile) {
  pause()
  while (state.saving) await new Promise((r) => setTimeout(r, 50))
  await api('profile', { rev, data: p || {} })
  dirty = false
  location.reload()
}
window.addEventListener('beforeunload', (e) => {
  if (dirty || state.saving) {
    e.preventDefault()
    e.returnValue = true
  }
})
export const config = () => {
  const { depth, threads, memory } = state.p.settings
  return { depth, threads, memory }
}
export const analyze = (fen: string, move?: string, signal?: AbortSignal, lines = 3, extra = {}) =>
  api('analysis', { ...config(), fen, move, lines, ...extra }, signal) as Promise<Review>
let ctrl: AbortController | undefined
export function pause() {
  ctrl?.abort()
  set({ paused: true })
}
export async function reports() {
  if (ctrl && !ctrl.signal.aborted) return
  const job = (ctrl = new AbortController())
  set({ paused: false, issue: '' })
  try {
    while (!job.signal.aborted) {
      const g = state.p.games.find((g) => g.reviews.length < g.moves.length)
      if (!g) break
      const i = g.reviews.length,
        b = replay(g.start, g.moves, i),
        fen = b.fen(),
        m = g.moves[i]
      const r = await analyze(g.start, m, job.signal, 2, { history: g.moves.slice(0, i) })
      if (job.signal.aborted) break
      edit((p) => {
        const game = p.games.find((x) => x.id === g.id)!
        game.reviews.push(r)
        if (r.loss > 90 && turn(g, i) === g.side && !p.cards.some((c) => c.fen === fen)) {
          p.cards.push({
            key: 'p:game:' + uid(),
            name: r.theme,
            source: g.id,
            fen,
            rating: Math.max(400, prating(p) + (r.loss > 200 ? -50 : 100)),
          })
        }
      })
    }
  } catch (e) {
    if (!job.signal.aborted) set({ issue: String(e), paused: true })
  } finally {
    if (ctrl === job) ctrl = undefined
  }
}
export function finish(g: Game, result: string, reason: string) {
  const win = (result === '1-0') === (g.side === 'w'),
    points = result === '1/2-1/2' ? 0.5 : +win
  const done = { ...g, result, reason, date: day() }
  edit((p) => {
    if (!g.imported) {
      p.plans[day()] ??= plan(p).map((t) => t.type)
      if (!g.lesson && g.moves.length > 0)
        done.rating = elo(rating(p), ratings[g.level - 1], points, rated(p).length)
      if (g.round && p.tour) {
        p.tour.round++
        p.tour.points += points
      }
      if (g.lesson) record(p, g.lesson, points >= (g.goal === 'Draw' ? 0.5 : 1))
      record(p, 'g:' + g.id, true)
      delete p.live
    }
    p.games.push(done)
  })
  go(9, { id: g.id })
  reports()
}

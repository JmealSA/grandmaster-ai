import { useState } from 'react'
import { useApp, edit, replace, toast, api } from './store'
import { download, day, styles, replay, empty, type Profile, type Settings } from './core'
import { Select, Modal } from './ui'
import { Chess } from 'chess.js'
async function validate(raw: string) {
  const data = JSON.parse(raw) as Profile
  if (!data || Object.keys(empty()).some((k) => typeof (empty() as any)[k] !== typeof (data as any)[k]))
    throw Error('Invalid profile')
  for (const k of ['games', 'sessions', 'rep', 'cards', 'chats'] as const)
    if (!Array.isArray(data[k])) throw Error('Invalid list')
  for (const [k, v] of Object.entries(empty().settings))
    if (typeof (data.settings as any)[k] !== typeof v) throw Error('Invalid settings')
  const settings = data.settings
  for (const [value, lo, hi] of [
    [settings.duration, 1, 240],
    [settings.style, 0, 7],
    [settings.depth, 3, 24],
    [settings.threads, 1, 8],
    [settings.memory, 16, 512],
    [settings.goal, 1, 31],
  ]) {
    if (!Number.isInteger(value) || value < lo || value > hi) throw Error('Invalid setting range')
  }
  if (!data.records || !data.plans) throw Error('Missing training history')
  for (const [key, r] of Object.entries(data.records)) {
    const a = key.split(':')
    if (
      ['s', 'o', 'e'].includes(a[0]) &&
      (!/^\d+$/.test(a[1]) || +a[1] >= ({ s: 40, o: 52, e: 15 } as Record<string, number>)[a[0]])
    )
      throw Error('Unknown lesson')
    if (!Number.isFinite(r.due) || !Number.isFinite(r.chain)) throw Error('Invalid review schedule')
  }
  for (const list of Object.values(data.plans))
    if (
      !Array.isArray(list) ||
      list.some((t) => !['Opening', 'Tactics', 'Strategy', 'Play', 'Endgame', 'Review'].includes(t))
    )
      throw Error('Invalid plan')
  for (const s of data.sessions)
    if (typeof s.key !== 'string' || typeof s.date !== 'string') throw Error('Invalid activity')
  for (const s of data.chats)
    if (typeof s.q !== 'string' || typeof s.a !== 'string') throw Error('Invalid chat')
  for (const g of [...data.games, ...(data.live ? [data.live] : [])]) {
    if (typeof g.name !== 'string' || !Array.isArray(g.moves) || !['w', 'b'].includes(g.side))
      throw Error('Invalid game')
    replay(g.start, g.moves)
    await api('validate', { fen: g.start, history: g.moves })
    if (!Array.isArray(g.times) || !Array.isArray(g.reviews) || g.reviews.length > g.moves.length)
      throw Error('Invalid game')
    for (const r of g.reviews)
      if (!r.lines?.[0]?.pv?.length || !r.actual?.pv?.length || !Number.isFinite(r.loss))
        throw Error('Invalid analysis')
  }
  for (const c of data.cards) new Chess(c.fen)
  for (const r of data.rep) for (const l of r.lines) replay(new Chess().fen(), l)
  if (data.draft) replay(data.draft.fen, data.draft.moves)
  return data
}
export default function Preferences() {
  const { p, system } = useApp(),
    s = p.settings,
    [modal, M] = useState<Profile | 'delete'>(),
    [error, E] = useState('')
  function change(key: keyof Settings, value: any) {
    edit((x) => {
      Object.assign(x.settings, { [key]: value })
    })
  }
  function number(k: keyof Settings, name: string, min: number, max: number) {
    return (
      <label>
        {name}
        <input
          type="number"
          min={min}
          max={max}
          defaultValue={+s[k]}
          onBlur={(e) => {
            const v = Math.min(max, Math.max(min, Math.round(+e.target.value)))
            e.target.value = String(v)
            change(k, v)
          }}
        />
      </label>
    )
  }
  return (
    <div className="stack">
      <div className="twocol">
        <section className="panel stack">
          <h2>Profile & board</h2>
          <label>
            Display name
            <input
              maxLength={24}
              defaultValue={s.name}
              onBlur={(e) => change('name', e.target.value.trim() || 'Player')}
            />
          </label>
          <Select
            name="Theme"
            value={s.theme}
            list={['Dark', 'Light']}
            set={(v) => change('theme', v)}
          />
          <Select
            name="Board"
            value={s.board}
            list={['Walnut', 'Ocean', 'Sage', 'Slate']}
            set={(v) => change('board', v)}
          />
          <Select
            name="Preferred playing style"
            value={styles[s.style]}
            list={styles}
            set={(v) => change('style', styles.indexOf(v))}
          />
          <label>
            <input type="checkbox" checked={s.sound} onChange={() => change('sound', !s.sound)} /> Move
            sounds
          </label>
          <label>
            <input type="checkbox" checked={s.coords} onChange={() => change('coords', !s.coords)} />{' '}
            Board coordinates
          </label>
          {number('goal', 'Monthly goal in days', 1, 31)}
        </section>
        <section className="panel stack">
          <h2>Local engine</h2>
          <p>
            {system.engine} · {system.ram} GB RAM
          </p>
          {number('depth', 'Analysis depth · 3–24', 3, 24)}
          {number('threads', 'CPU threads per worker · 1–8', 1, 8)}
          {number('memory', 'Hash memory per worker · MB', 16, 512)}
          <p>Syzygy · {system.syzygy ? 'Path configured' : 'Set SYZYGY_PATH to use local tablebases'}</p>
          <h3>Ollama</h3>
          <p>Recommended for this computer · {system.model}</p>
          <Select
            name="Coach fact selection"
            value={s.model || 'Rule-based'}
            list={['Rule-based', ...system.models]}
            set={(v) => change('model', v === 'Rule-based' ? '' : v)}
          />
          <small>
            {system.models.length
              ? 'Detected local Qwen or Llama models.'
              : 'No compatible model detected. The built-in coach is available offline.'}
          </small>
        </section>
      </div>
      <section className="panel stack">
        <h2>Personal data</h2>
        <p>Back up your local profile before replacing or deleting it. Only restore files you trust.</p>
        <div className="actions">
          <button
            className="btn primary"
            onClick={() => download('grandmaster-' + day() + '.json', JSON.stringify(p))}
          >
            Export backup
          </button>
          <button className="btn" onClick={() => M('delete')}>
            Delete all data
          </button>
        </div>
        <label>
          Restore JSON backup
          <input
            type="file"
            accept=".json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (file)
                try {
                  M(await validate(await file.text()))
                  E('')
                } catch (err) {
                  E(String(err))
                }
              e.target.value = ''
            }}
          />
        </label>
        {error && <p>{error}</p>}
      </section>
      <section className="panel stack">
        <h2>Keyboard shortcuts</h2>
        <p>
          D Dashboard · P Play · C Coach · T Tactics · A Analysis · , Settings · ← / → Move navigation ·
          Esc Close dialog
        </p>
      </section>
      {modal && (
        <Modal
          title={modal === 'delete' ? 'Delete all personal data?' : 'Restore this backup?'}
          close={() => M(undefined)}
        >
          <p>
            This replaces your current local profile, including all games, exercises and chats. It cannot
            be undone.
          </p>
          <button
            className="btn primary"
            onClick={() =>
              replace(modal === 'delete' ? undefined : modal).catch((e) => toast(String(e)))
            }
          >
            Confirm {modal === 'delete' ? 'deletion' : 'restore'}
          </button>
        </Modal>
      )}
    </div>
  )
}

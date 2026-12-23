import {
  Play,
  Swords,
  Trophy,
  Puzzle,
  Target,
  Gamepad2,
  ChevronRight,
  ArrowRight,
  BookOpen,
  BrainCircuit,
  Clock3,
  Check,
  ScanSearch,
  Sunrise,
  Flame,
} from 'lucide-react'
import { useApp, go, edit } from './store'
import {
  plan,
  rating,
  rated,
  puzzles,
  prating,
  pct,
  daily,
  nextCard,
  day,
  recommended,
  weaknesses,
  mastery,
  streak,
} from './core'
import { openings } from './openings'
import { strategy, endings } from './lessons'
import { Board, Progress } from './ui'
export function Home() {
  const { p, page } = useApp(),
    tasks = plan(p),
    completed = tasks.filter((t) => t.done).length,
    ps = puzzles(p),
    all = completed === tasks.length,
    card = daily()
  const due = (prefix: string) =>
    Object.keys(p.records)
      .filter((k) => k.startsWith(prefix) && p.records[k].due <= Date.now())
      .sort((a, b) => p.records[a].due - p.records[b].due)[0]
  const oi = Number(
    due('o:')?.split(':')[1] ??
      [recommended(p), ...openings.map((_, i) => i)].find((i) => mastery(p, 'o:' + i) < 100) ??
      0,
  )
  const si = Number(
    due('s:')?.split(':')[1] ??
      strategy.findIndex(
        (s) => s.name === weaknesses(p)[0]?.[0] && !p.records['s:' + strategy.indexOf(s)],
      ),
  )
  const lesson =
    si >= 0
      ? si
      : Math.max(
          0,
          strategy.findIndex((_, i) => !p.records['s:' + i]),
        )
  const ei = Number(
    due('e:')?.split(':')[1] ??
      Math.max(
        0,
        endings.findIndex((_, i) => !p.records['e:' + i]?.win),
      ),
  )
  const info: any = {
    Endgame: [BrainCircuit, 'Endgame lesson', endings[ei].name, 'mint', () => go(6, { index: ei })],
    Opening: [BookOpen, 'Opening review', openings[oi].name, 'blue', () => go(3, { index: oi })],
    Tactics: [
      Puzzle,
      'Tactics training',
      'Adaptive puzzles',
      'violet',
      () => go(5, { card: nextCard(tasks.some((t) => t.type === 'Review') ? { ...p, cards: [] } : p) }),
    ],
    Strategy: [
      BrainCircuit,
      'Strategy lesson',
      strategy[lesson].name,
      'mint',
      () => go(4, { index: lesson }),
    ],
    Review: [
      ScanSearch,
      'Mistake review',
      'From your games',
      'mint',
      () =>
        go(5, {
          card:
            p.cards.find((c) => c.source && (!p.records[c.key] || p.records[c.key].due <= Date.now())) ||
            p.cards.find((c) => c.source),
        }),
    ],
    Play: [Swords, 'Practice game', 'Play against Stockfish', 'gold', () => go(1)],
  }
  function start(type: string) {
    edit((x) => {
      x.plans[day()] = tasks.map((t) => t.type)
    })
    info[type][4]()
  }
  const stats = [
    {
      i: Trophy,
      n: 'Chess rating',
      v: rating(p).toLocaleString('en-US'),
      c: 'gold',
      d: rated(p).length < 10 ? 'Provisional' : 'Local estimate',
      link: 10,
    },
    {
      i: Puzzle,
      n: 'Puzzle rating',
      v: prating(p).toLocaleString('en-US'),
      c: 'violet',
      d: ps.length < 10 ? 'Provisional' : ps.length + ' attempts',
      link: 5,
    },
    {
      i: Target,
      n: 'Puzzle accuracy',
      v: ps.length ? pct(ps.filter((s) => s.ok).length, ps.length) + '%' : '—',
      c: 'mint',
      d: ps.filter((s) => s.ok).length + ' solved',
      link: 10,
    },
    {
      i: Gamepad2,
      n: 'Games played',
      v: p.games.filter((g) => !g.imported).length,
      c: 'blue',
      d: 'All time',
      link: 11,
    },
  ]
  const monthly = new Set(
    p.sessions.filter((s) => s.date.startsWith(day().slice(0, 7))).map((s) => s.date),
  ).size
  return (
    <div className="dashboard">
      {page === 0 ? (
        <>
          <section className="hero">
            <div className="eyebrow">
              <Sunrise size={18} /> DAILY TRAINING
            </div>
            <h1>{all ? 'Session complete' : completed ? 'Keep it going' : 'Ready to train?'}</h1>
            <p>
              Your personalized {p.settings.duration}-minute training session
              {all ? ' is complete.' : ' is ready.'}
            </p>
            <div className="flex flex-wrap gap-3">
              <button
                className="btn primary"
                onClick={() => start((tasks.find((t) => !t.done) || tasks[0]).type)}
              >
                <Play size={16} fill="currentColor" />
                {all ? 'Train again' : completed ? 'Continue training' : 'Start training'}
              </button>
              <button className="btn ghost" onClick={() => go(1)}>
                <Swords size={18} />
                {p.live ? 'Resume game' : 'Play AI'}
              </button>
            </div>
          </section>
          <div className="stats">
            {stats.map(({ i: Icon, n, v, c, d, link }) => (
              <button className="panel stat" key={n} onClick={() => go(link)}>
                <span className={'tile ' + c}>
                  <Icon />
                </span>
                <div>
                  <p>{n}</p>
                  <strong>{v}</strong>
                  <small>{d}</small>
                </div>
              </button>
            ))}
          </div>
        </>
      ) : (
        <section className="panel stack">
          <h2>Daily session length</h2>
          <div className="actions">
            {[5, 15, 30, 45, 60].map((t) => (
              <button
                key={t}
                className={'btn ' + (t === p.settings.duration ? 'primary' : '')}
                onClick={() =>
                  edit((x) => {
                    x.settings.duration = t
                  })
                }
              >
                {t} min
              </button>
            ))}
            <label>
              Custom minutes
              <input
                type="number"
                min={1}
                max={240}
                defaultValue={p.settings.duration}
                key={p.settings.duration}
                onBlur={(e) =>
                  edit((x) => {
                    x.settings.duration = Math.max(1, Math.min(240, Math.round(+e.target.value || 30)))
                  })
                }
              />
            </label>
          </div>
          <p>
            Time budgets are suggestions. Complete one exercise or finish a game for each activity. Due
            reviews and mistakes take priority.
          </p>
        </section>
      )}
      <div className="homegrid">
        <section className="panel taskpanel">
          <div className="row">
            <h2>Today’s plan</h2>
            {page === 0 ? (
              <button className="link" onClick={() => go(7)}>
                View plan <ArrowRight size={15} />
              </button>
            ) : (
              <span className="small">{p.settings.duration} min</span>
            )}
          </div>
          <div className="row progressline">
            <Progress value={pct(completed, tasks.length)} />
            <span>
              {completed} of {tasks.length} complete
            </span>
          </div>
          {tasks.map(({ type, done, minutes }) => {
            const [Icon, title, sub, color] = info[type]
            return (
              <button key={type} className="task" onClick={() => start(type)}>
                <span className={'tile ' + color}>
                  <Icon />
                </span>
                <div>
                  <h3>{title}</h3>
                  <small>{sub}</small>
                </div>
                <span className="duration">
                  <Clock3 size={14} />
                  {minutes} min
                </span>
                {done ? <Check className="mint" /> : <ChevronRight size={17} />}
              </button>
            )
          })}
        </section>
        {page === 0 ? (
          <section className="panel daily">
            <div className="row">
              <h2>Daily puzzle</h2>
              <button className="link" onClick={() => go(5, { card })}>
                {p.sessions.some((s) => s.key === card.key && s.date === day() && s.ok)
                  ? 'Solve again'
                  : 'Solve puzzle'}
                <ArrowRight size={15} />
              </button>
            </div>
            <button
              aria-label="Open daily puzzle"
              className="puzzleBoard"
              onClick={() => go(5, { card })}
            >
              <Board fen={card.fen} compact />
            </button>
            <p>White to move · {card.rating} rated</p>
          </section>
        ) : (
          <section className="panel stack">
            <h2>Monthly goal</h2>
            <p>
              {monthly} of {p.settings.goal} training days
            </p>
            <Progress value={Math.min(100, pct(monthly, p.settings.goal))} />
            <h2>
              <Flame className="gold" /> {streak(p)} day streak
            </h2>
            <p>{p.sessions.filter((s) => s.date >= day(-6)).length} activities in the last seven days</p>
            <button className="btn" onClick={() => go(10)}>
              Weekly report <ArrowRight />
            </button>
          </section>
        )}
      </div>
    </div>
  )
}

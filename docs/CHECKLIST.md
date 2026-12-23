# Delivery checklist

Checked items have working implementations. Coverage limits are listed below.

- [x] 1. React, TypeScript, Tailwind, Vite, FastAPI, SQLite project and launch scripts
- [x] 2. Interactive board, special moves, clocks, local resume and PGN/FEN
- [x] 3. Independent Stockfish workers, evaluation cache, cancellation and worker restart
- [x] 4. Ten opponent levels, eight style biases, side selection and time controls
- [x] 5. Three coaching levels, questions, hints, Socratic prompts, history and optional Ollama fact selection
- [x] 6. Move classifications, principal variations, material, alternative play, phase results and turning points
- [x] 7. 52 annotated openings with 104 lines, branch editor and 40 strategy exercises
- [x] 8. Stockfish-checked personal puzzles, multi-move mates, ratings, timers and small CSV imports
- [x] 9. 15 endgame studies against Stockfish, optional local Syzygy probe
- [x] 10. Provisional Elo, 11 skill proxies, charts, milestones and personal profile
- [x] 11. Adaptive session selection, daily streaks and review scheduling
- [x] 12. Additional trainer modes, three-round tournament, two historical games, position editing and notebook
- [x] 13. Local fonts, icons, sound, board palettes, themes, keyboard controls and narrow layouts
- [x] 14. Automated JS and Python tests, headless browser scenarios, Linux build and installation check

## Scope and verification limits

- [ ] Native macOS and Windows execution. The test host is Debian Linux. The macOS Bash setup ran under Linux. Windows PowerShell, native launch behavior, Gatekeeper and OS-specific permissions remain unverified.
- [ ] Test with downloaded Ollama models, a native engine executable and real Syzygy files. None were present. The tested defaults are the packaged WASM engine and deterministic coach. Models select facts only. Unsupported natural-language requests may return a general position assessment.
- [ ] Exhaustive rule verification. Tests cover the initial 8,902 legal continuations at depth three, named special moves and common draws. They cannot cover every possible board, clock boundary or dead position. The app automatically accepts threefold repetition and 50-move draws. Its timeout rule accounts for a bare opposing king and does not formally prove all impossible mates. Untimed games and app restart preserve completed moves. In-progress thinking time may reset after a hard refresh.
- [ ] Comprehensive teaching coverage. These are concise lines, plans, risks and interactive examples. Most lessons use a single diagram or two representative branches. Flashcards are self-scored. The opening names are prefix matches, without a full ECO transposition database. The tactical and style labels are heuristics. No human calibration or expert pedagogical review has been performed.
- [ ] Large archive scaling. The personal profile is one versioned SQLite snapshot. Very large libraries and whole compressed Lichess archives are outside this implementation. PGN round-tripping preserves the main line and basic metadata only.
- [ ] Longitudinal and hardware testing. Daily budgets are suggestions. The app schedules review by dates and completed tasks. No real multi-month study, battery benchmarks, full-range CPU tests, physical mobile devices or exhaustive timing tests were available.
- [ ] No externally reachable preview. Automatic review declined network exposure and persistent restart configuration for the profile service. The working Linux instance is bound to loopback. Personal use requires only the downloaded project.

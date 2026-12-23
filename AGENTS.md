# Grandmaster AI development
- Preserve local, offline operation. Keep browser assets on disk. Never send games or prompts off-device. Ollama on loopback is optional.
- Use chess.js and python-chess for legality. Only label evaluated moves with verified Stockfish scores. Show uncertainty and distinguish local ratings from federation ratings.
- Validate lesson lines, imports, and stored data. Preserve user data across upgrades. Use an isolated GM_DB for tests.
- Run npm run build, npm test, Python tests, and the browser smoke suite before delivery. Check keyboard and narrow layouts.
- Update docs/CHECKLIST.md, docs/ARCHITECTURE.md, docs/PROGRESS.md and notices as behavior changes. Record test limitations explicitly.

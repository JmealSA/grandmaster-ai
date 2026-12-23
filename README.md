# Grandmaster AI

A personal chess training application that runs on your computer. A single FastAPI process serves both the compiled interface and the local API. Chess analysis runs on CPU with Stockfish. No account, subscription, API key, cloud service or GPU is required.

## First launch

Extract the ZIP to a writable local folder. Install **Node.js 24 LTS with npm** from https://nodejs.org/ and **Python 3.11 or later** from https://www.python.org/downloads/ first. Python 3.12 is the tested runtime. On Windows enable the Python launcher or add Python to PATH. Internet is needed to install the prerequisites and download npm and Python dependencies once. The setup scripts install the app packages, build locally, initialize the database, and test an actual engine search.

### macOS

In Terminal, change into the extracted grandmaster-ai folder and run

```sh
bash setup-macos.command
bash launch-macos.command
```

For later launches use just the second command. The launch file can also be opened in Finder when executable. If necessary use `chmod +x launch-macos.command`. Keep Terminal open while training.

### Windows

Open PowerShell in the extracted grandmaster-ai folder. Run

```powershell
.\setup-windows.ps1
.\launch-windows.ps1
```

Use just the launch script thereafter. If Windows marks your downloaded scripts as blocked, inspect them first and follow the troubleshooting guide. Neither setup nor launch requires an administrator shell.

### Linux or manual installation

```sh
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python scripts/check.py
.venv/bin/python launch.py
```

Launch opens http://127.0.0.1:3000 in the default browser. To stop, press Ctrl+C in the terminal. Use one active tab per profile. If the browser does not open, visit the address printed in the terminal. No hosted preview is needed. The launch script never installs packages or checks for updates.

## First session

1. Open Settings to choose a name, board, sound, monthly goal, preferred style and search budget. Settings are saved on change or when leaving a field.
2. On Dashboard choose **Start training**. Study the indicated moves on the board. **Test recall** alternates your moves with recorded responses. Complete an unassisted line for opening credit. Use **Back to plan** to move on.
3. In Tactics Trainer solve a puzzle by clicking or dragging. If a short forced mate is found, play the remaining moves. The notebook fills with significant misses from analyzed games. Timed mode runs for 60 seconds per position. Use **Import Lichess puzzles** for a small uncompressed excerpt of the CSV from https://database.lichess.org/#puzzles. Use the original column order. The first move sets up the diagram. The app checks answers locally. It reads the entire excerpt into memory, so do not load the multi-million-row archive.
4. In Play AI choose color, personality, level and clock. Click a piece and its destination or drag. For promotion choose a piece in the dialog. For castling move the king two squares. Arrows can be drawn with right-drag. Clocks pause outside Play AI. The app saves one active game. Resign or finish it before replacing it to keep a report.
5. On completion, leave the app running for move-by-move analysis. You can navigate elsewhere during analysis. Pausing cancels the current search. Pending analysis resumes when you next launch. Open **Full report**, select a turning point or click the evaluation graph. Use **View before move** for the recommended arrow. Move either side to enter What If mode. A main-line return leaves the saved game intact.
6. Game Library imports one PGN main line or a FEN. Choose the side to review. Imported games generate reports and puzzles but do not affect the game Elo. Export individual games as PGN, or export the displayed position as FEN. Two historical scores are available under Grandmaster game study.
7. Ask the coach about threats, the center, your mistakes, or a legal candidate such as “Why Nf3?” from the initial position. **Socratic** provides questions until you explicitly ask for the solution. Rule-based answers are limited to supported intents and board facts. The coach does not conduct unrestricted conversation.
8. In Opening Repertoire choose a side, save academy lines or build a custom tree. Click continuations to follow branches and play on the board to save a variation. Delete individual lines with the trash icon. Recall tests use the saved side. Outside your repertoire points to the first unfamiliar half-move among the opening 14 plies.
9. Find blindfold, visualization, flashcards, master move prediction, threat drills, opening survival, endgame challenges and the three-round tournament in Tactics Trainer. Endgame Academy awards credit for reaching the specified result against the selected bot. A win also meets a draw goal.

Keyboard shortcuts work outside text and selection fields. D opens Dashboard, P plays, C opens Coach, T opens Tactics Trainer, A opens Analysis, comma opens Settings, the arrow keys navigate a move list, and Escape closes dialogs.

## Your data

The default file is `grandmaster.sqlite` in the application folder. The service owns the database, so a preview running on a different computer has a separate profile. Use Settings → Export backup to transfer your games, profile and activity between installations. Restore a trusted JSON backup through Settings and confirm the replacement. **Delete all data** resets the local profile after confirmation. Backups already exported are separate files. A direct database backup is also possible when the server is stopped. Keep backups private. The database is not encrypted. Never expose the local app to the public internet.

Environment variables are optional. Set them in your shell before launching.

| Variable | Effect |
|---|---|
| GM_PORT | Changes the local launch port |
| GM_DB | Alternative SQLite file path in a writable directory |
| STOCKFISH_PATH | Absolute path to a trusted native UCI Stockfish executable |
| SYZYGY_PATH | Directory containing locally acquired Syzygy WDL files and dependencies |

Stockfish.js 17.1 multithreaded WASM is installed by npm. A configured native binary takes precedence, followed by a native stockfish on PATH. To use native Stockfish, obtain the correct build from https://stockfishchess.org/download/ and point STOCKFISH_PATH at the extracted executable. No engine is embedded in the source ZIP. Search depth is an upper target. Move and analysis time budgets also apply. The UI reports actual completed depth. Syzygy analysis displays exact win/draw/loss classes from the side to move when a matching table is available. Table files are optional and are not included.

### Optional Ollama

Install from https://ollama.com/download and run Ollama locally. Settings recommends a model from detected RAM. On a machine with 6–15 GB, for example, run `ollama pull qwen2.5:1.5b` once, then reload and select it in Settings. Other recommendations are qwen2.5:0.5b below 6 GB and qwen2.5:7b from 16 GB. Choose a smaller model if needed. Only local Qwen and Llama tags from the loopback API are listed. Review the model's license before installation. Turn off Ollama cloud features for a strict local setup. No model weights ship with this app.

To avoid invented moves the model selects relevant verified statements by number. The app does not display unconstrained generated chess advice. It falls back to deterministic coaching on timeout, missing models or invalid responses. A rule-based hint or legal candidate comparison works without the model.

## Scoring and training policy

- Game Elo starts at 1200 and puzzle Elo at 1000. Expected score is 1 / (1 + 10^((opponent − player)/400)). Add K × (result − expected), round to the nearest integer and floor at 100. K is 48 for the first ten results, then 24. A draw scores 0.5. This is a provisional personal estimate with high uncertainty and no federation or online standing. Bot targets are uncalibrated. Engine Maximum uses a 3300 reference only for rating math. Games with assistance can affect the estimate. Custom, academy, imported and zero-ply games are excluded from game Elo.
- Reviews compare engine best and played lines for the moving side. Moves outside the initial candidate set are searched separately from the same position. Negative measured losses are clamped to zero. Best is the first engine choice. Excellent, good, inaccuracy and mistake use upper loss thresholds of 15, 40, 90 and 200 centipawns. Higher loss is a blunder. A mate is ordered internally as ±(100000 − distance) and displayed as M with sign from White's perspective. Short forced mates dominate ordinary differences. Evaluations are finite searches, not proofs.
- Estimated accuracy is the mean of 100 × exp(−min(loss, 1000)/260) across reviewed player moves. The graph clips at ±10 pawns. Up to move 10 is opening, except that positions with at most five non-pawn, non-king pieces are considered endgames. Other moves are middlegame.
- Misses above 90 centipawns produce position cards, deduplicated by FEN. At solve time Stockfish searches again. The top move, an immediate mate, equivalent mate distance or a non-mate within 25 centipawns is accepted. Mate combinations up to three are continued against the engine line. Other exercises test a single decision. Puzzle difficulty is seeded from curated estimates, imported ratings or your current local puzzle level. Using a hint or making an error removes first-try credit.
- Consecutive successful recalls earn 25 percentage points each. Successful exercises come due in 1, 2, 4, 8, 16 then 30 days. A miss resets the chain and schedules review in ten minutes. Daily durations are suggested time allocations. Credit is based on completed activities, without a mandatory session countdown. Streaks use local calendar dates with recorded activity.
- Skills are proxies. Phase accuracy is combined with relevant academy results. Tactical and positional categories use board motifs. Calculation uses positions with a principal variation of at least five plies. Attack and defense use advantages or deficits above half a pawn. Time scores penalize moves beyond increment plus one thirtieth of the starting clock, reaching zero after an additional tenth of the clock. Only observed categories are ranked. Achievements, streaks and weekly totals are derived from saved history.

## Development

See docs/ARCHITECTURE.md, docs/CHECKLIST.md, docs/PROGRESS.md, docs/TROUBLESHOOTING.md and docs/NOTICES.md. The source is provided under GPL-3.0. Third-party components retain their own licenses.

```sh
npm run build
npm test
.venv/bin/python -m pip install pytest playwright
.venv/bin/python -m pytest -q
.venv/bin/python -m playwright install chromium
.venv/bin/python tests/run_browser.py
```

Use .venv/Scripts/python.exe on Windows. Browser tests launch an isolated server on loopback port 3152 with a temporary database. Use the wrapper, never point the destructive backup test at a personal instance. For frontend development run the backend on 3000 and `npm run dev` in a second terminal.

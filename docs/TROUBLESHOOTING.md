# Troubleshooting

**Nothing opens.** Launch from Terminal or PowerShell so you can see errors. Run setup in an extracted folder first. Keep the terminal open. Visit the address printed at startup if the browser did not appear. Opening index.html directly cannot start the API.

**PowerShell cannot execute a script.** Check the script contents and organization policy. If a trusted download has the Windows internet mark, use the file Properties dialog to unblock just the reviewed file, where permitted. You can also run the individual commands from setup-windows.ps1 in PowerShell and launch with `.\.venv\Scripts\python.exe launch.py`. No permanent policy change is required.

**Wrong runtime.** Check `node --version`, `npm --version` and `python3 --version` or `py --version`. Install Node 24 LTS and Python 3.11+ and open a new shell. macOS system Python may be too old. Windows Store aliases may select a different Python. A project folder copied across computers needs a new setup. Preserve the database or JSON backup.

**Setup download errors.** Initial setup requires access to PyPI and the npm registry. Check disk space, write permissions and connectivity. Correct the error and rerun setup. For ordinary offline use, launch without running setup again.

**Port occupied.** Close the other instance if appropriate. Alternatively, set `export GM_PORT=3100` in the macOS shell or `$env:GM_PORT = "3100"` in PowerShell, then launch from there.

**Stockfish is slow or unavailable.** Start with one thread, 32 MB hash per worker and depth 8–10. Two workers can be active. Cold startup of the WASM module takes time. Run scripts/check.py with the virtual environment Python. Verify Node is on PATH and node_modules/stockfish/src exists. A broken native installation on PATH takes priority. Set STOCKFISH_PATH to a compatible trusted build or remove that incompatible PATH entry. An interrupted report can be resumed on the saved game’s analysis page.

**No model or tablebase.** The coach works without a model. For Ollama, check `ollama list`, ensure the service listens on 127.0.0.1:11434, and reload the app. Only local Qwen or Llama tags are used. For Syzygy, check the path, side to move, castling rights and smaller dependency tables. Analysis only reports a table class when a probe succeeds.

**Progress missing or save conflict.** Verify you launched from the expected folder with the intended GM_DB. Do not use a read-only or synchronized directory. If two tabs changed the profile, export the unsaved version before reloading. Restoring replaces the profile and does not merge histories. Do not edit the database while the service is running. JSON backup files contain personal data.

**PGN or FEN rejected.** Use a single conventional main line or one legal FEN including side to move, castling, en passant and counters. The editor requires two kings and a valid position. PGN comments, timestamps, headers and variations are not round-tripped. Export retains moves, result, starting position and basic metadata.

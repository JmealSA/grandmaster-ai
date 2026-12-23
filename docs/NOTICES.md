# Licensing and sources

Grandmaster AI application source is supplied under GNU GPL version 3. See ../LICENSE. The ZIP is a source distribution. Package managers install the dependencies from their upstream registries during setup. Preserve license notices and comply with corresponding-source obligations if redistributing binaries. Package notices collected from the tested installation are in THIRD_PARTY.txt. Installed packages contain their original notices.

| Component | Credit and terms |
|---|---|
| Stockfish | The Stockfish developers, GPL v3, https://stockfishchess.org/ and https://github.com/official-stockfish/Stockfish |
| Stockfish.js 17.1.0 | Nathan Rugg and Chess.com, LLC, GPL v3. Source and build information at https://github.com/nmrugg/stockfish.js and https://www.npmjs.com/package/stockfish/v/17.1.0 |
| Chessground | Lichess contributors, GPL-3.0-or-later, https://github.com/lichess-org/chessground |
| Chess pieces | Colin M.L. Burnett (Cburnett), SVG chess set distributed with Chessground. Used under the GPL option. https://commons.wikimedia.org/wiki/Category:SVG_chess_pieces |
| python-chess | Niklas Fiekas and contributors, GPL-3.0-or-later, https://github.com/niklasf/python-chess |
| chess.js | Jeff Hlywa and contributors, BSD-2-Clause |
| React, React DOM, Vite, Tailwind CSS, Recharts, FastAPI | MIT. See installed packages for their contributors and notices |
| Uvicorn, HTTPX, psutil, TypeScript | BSD family for the Python components, Apache-2.0 for TypeScript |
| Lucide | ISC with MIT notices for Feather-derived icons |
| Inter and Manrope | SIL Open Font License 1.1, distributed by Fontsource |
| SQLite | Public domain |

The 52 opening entries, alternate lines and teaching notes in src/openings.ts are original transcriptions and annotations dedicated to the public domain under CC0 1.0. No proprietary opening database is bundled. https://creativecommons.org/publicdomain/zero/1.0/

Historical move scores are public-domain game facts. The two transcriptions are the Opera Game (Paul Morphy vs Duke Karl and Count Isouard, Paris 1858) and the Immortal Game (Adolf Anderssen vs Lionel Kieseritzky, London 1851). No third-party commentary is included. Other positions are original diagrams or standard chess examples. The optional Lichess puzzle import uses the published CC0 CSV format at https://database.lichess.org/. Users supply their own local files.

The background knight artwork was generated for this project. The brand mark is an original SVG. Sound effects are synthesized locally. No Chess.com or Lichess brand graphics are bundled.

Optional Ollama, language models and Syzygy files are separately obtained and subject to their respective terms. Recommended Qwen2.5 0.5B, 1.5B and 7B instruction models use Apache 2.0. Verify the exact local tag used. Llama models have version-specific community licenses. No language model or tablebase files are redistributed.

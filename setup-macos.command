#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")"
export PATH="/opt/homebrew/bin:/usr/local/bin:$PATH"
if ! command -v node >/dev/null || ! command -v npm >/dev/null || ! node -e 'process.exit(+process.versions.node.split(".")[0] < 24 ? 1 : 0)'; then
  echo "Install Node.js 24 LTS (with npm) from https://nodejs.org/ and run setup again."
  exit 1
fi
if ! python3 -c 'import sys; assert sys.version_info >= (3,11)' 2>/dev/null; then
  echo "Install Python 3.11 or newer from https://python.org/ and run setup again."
  exit 1
fi
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
npm ci
npm run build
.venv/bin/python scripts/check.py
echo "Setup complete. Open launch-macos.command to train."

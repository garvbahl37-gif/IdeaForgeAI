#!/usr/bin/env bash
# Start the IdeaForge ML service on :8000 (builds artifacts on first run).
set -euo pipefail
cd "$(dirname "$0")"
if [ ! -x .venv/bin/python ]; then
  uv venv --python 3.12 .venv && uv pip install --python .venv/bin/python -r requirements.txt
fi
# Load API keys (GROQ_API_KEY / ANTHROPIC_API_KEY) from ml/.env if present.
if [ -f .env ]; then set -a; . ./.env; set +a; fi
exec .venv/bin/uvicorn app.main:app --host 127.0.0.1 --port "${ML_PORT:-8000}"
